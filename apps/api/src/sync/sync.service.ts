import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";
import {
  AuditEventType,
  PaymentMethod,
  SyncOpStatus,
  SyncOpType,
} from "@bunabiz/domain";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { SalesService } from "../sales/sales.service";
import { ProductsService } from "../products/products.service";
import { SyncOpDto } from "./dto/sync-op.dto";

export interface SyncResult {
  clientOpId: string;
  status: SyncOpStatus;
  resultId?: string;
  result?: unknown;
  error?: string;
}

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sales: SalesService,
    private readonly products: ProductsService,
  ) {}

  async sync(tenantId: string, ops: SyncOpDto[]): Promise<SyncResult[]> {
    const results: SyncResult[] = [];
    for (const op of ops) {
      results.push(await this.applyOp(tenantId, op));
    }
    return results;
  }

  async listOps(tenantId: string, limit = 100) {
    return this.prisma.withTenant(tenantId, (tx) =>
      tx.syncOperation.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
    );
  }

  private async applyOp(tenantId: string, op: SyncOpDto): Promise<SyncResult> {
    // Idempotency: a retried op must not be applied twice.
    const existing = await this.prisma.withTenant(tenantId, (tx) =>
      tx.syncOperation.findUnique({
        where: { tenantId_clientOpId: { tenantId, clientOpId: op.clientOpId } },
      }),
    );
    if (existing) {
      return {
        clientOpId: op.clientOpId,
        status: SyncOpStatus.DUPLICATE,
        resultId: existing.resultId ?? undefined,
      };
    }

    try {
      const applied = await this.dispatch(tenantId, op);
      await this.prisma.withTenant(tenantId, (tx) =>
        tx.syncOperation.create({
          data: {
            tenantId,
            clientOpId: op.clientOpId,
            opType: op.opType,
            clientTimestamp: new Date(op.clientTimestamp),
            payload: op.payload as object,
            status: SyncOpStatus.APPLIED,
            resultId: applied.resultId,
          },
        }),
      );
      return {
        clientOpId: op.clientOpId,
        status: SyncOpStatus.APPLIED,
        resultId: applied.resultId,
        result: applied.result,
      };
    } catch (e) {
      await this.prisma
        .withTenant(tenantId, (tx) =>
          tx.syncOperation.create({
            data: {
              tenantId,
              clientOpId: op.clientOpId,
              opType: op.opType,
              clientTimestamp: new Date(op.clientTimestamp),
              payload: op.payload as object,
              status: SyncOpStatus.REJECTED,
              resultId: null,
            },
          }),
        )
        .catch(() => undefined);
      return {
        clientOpId: op.clientOpId,
        status: SyncOpStatus.REJECTED,
        error: e instanceof Error ? e.message : "apply failed",
      };
    }
  }

  private async dispatch(
    tenantId: string,
    op: SyncOpDto,
  ): Promise<{ resultId: string; result: unknown }> {
    switch (op.opType) {
      case SyncOpType.CREATE_SALE:
        return this.applyCreateSale(tenantId, op);
      case SyncOpType.UPDATE_PRODUCT:
        return this.applyUpdateProduct(tenantId, op);
      case SyncOpType.ADJUST_STOCK:
        return this.applyAdjustStock(tenantId, op);
      default:
        throw new BadRequestException(`Unknown opType: ${op.opType}`);
    }
  }

  private async applyCreateSale(
    tenantId: string,
    op: SyncOpDto,
  ): Promise<{ resultId: string; result: unknown }> {
    const p = op.payload as {
      outletId: string;
      paymentMethod: PaymentMethod;
      lines: Array<{ productId: string; qty: number }>;
    };
    const res = await this.sales.create(tenantId, p.outletId, {
      outletId: p.outletId,
      paymentMethod: p.paymentMethod,
      clientOpId: op.clientOpId,
      lines: p.lines.map((l) => ({ productId: l.productId, qty: l.qty })),
    });
    const sale = (res as { sale: { id: string } }).sale;
    return {
      resultId: sale.id,
      result: { saleId: sale.id, idempotent: (res as { idempotent?: boolean }).idempotent },
    };
  }

  private async applyUpdateProduct(
    tenantId: string,
    op: SyncOpDto,
  ): Promise<{ resultId: string; result: unknown }> {
    const p = op.payload as {
      productId: string;
      name?: string;
      nameAm?: string;
      price?: number;
      vatRate?: number;
      stockQty?: number;
      clientUpdatedAt: string;
    };
    return this.prisma.withTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id: p.productId } });
      if (!product || product.tenantId !== tenantId) {
        throw new BadRequestException(`Product ${p.productId} not found`);
      }
      // Last-Write-Wins on master data: ignore stale client edits.
      if (new Date(p.clientUpdatedAt) <= product.updatedAt) {
        return { resultId: product.id, result: { applied: false, reason: "stale" } };
      }
      const updated = await tx.product.update({
        where: { id: product.id },
        data: {
          ...(p.name !== undefined ? { name: p.name } : {}),
          ...(p.nameAm !== undefined ? { nameAm: p.nameAm } : {}),
          ...(p.price !== undefined ? { price: p.price } : {}),
          ...(p.vatRate !== undefined ? { vatRate: p.vatRate } : {}),
          ...(p.stockQty !== undefined ? { stockQty: p.stockQty } : {}),
        },
      });
      await this.audit.append(tenantId, AuditEventType.PRODUCT_UPDATED, {
        productId: updated.id,
        sku: updated.sku,
        via: "sync",
      });
      return { resultId: updated.id, result: { applied: true } };
    });
  }

  private async applyAdjustStock(
    tenantId: string,
    op: SyncOpDto,
  ): Promise<{ resultId: string; result: unknown }> {
    const p = op.payload as { productId: string; delta: number; reason?: string };
    return this.prisma.withTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id: p.productId } });
      if (!product || product.tenantId !== tenantId) {
        throw new BadRequestException(`Product ${p.productId} not found`);
      }
      const newQty = product.stockQty + p.delta;
      if (newQty < 0) {
        throw new BadRequestException("Stock cannot go negative");
      }
      const updated = await tx.product.update({
        where: { id: product.id },
        data: { stockQty: newQty },
      });
      await this.audit.append(tenantId, AuditEventType.STOCK_ADJUSTED, {
        productId: updated.id,
        sku: updated.sku,
        delta: p.delta,
        reason: p.reason ?? "sync",
      });
      return { resultId: updated.id, result: { stockQty: updated.stockQty } };
    });
  }
}
