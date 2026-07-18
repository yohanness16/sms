import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import {
  AuditEventType,
  PaymentMethod,
  SaleStatus,
} from "@bunabiz/domain";
import { renderReceiptHtml } from "@bunabiz/fiscal";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { FiscalService } from "../fiscal/fiscal.service";
import { CreateSaleDto } from "./dto/create-sale.dto";

interface SaleWithLines {
  id: string;
  total: unknown;
  vatAmount: unknown;
  paymentMethod: PaymentMethod;
  createdAt: Date;
  status: SaleStatus;
  lines: Array<{
    productId: string;
    qty: number;
    unitPrice: unknown;
    lineTotal: unknown;
  }>;
}

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly fiscal: FiscalService,
  ) {}

  /** Re-issue (stub) the fiscal receipt for an existing sale. */
  private async issueReceipt(tenantId: string, sale: SaleWithLines) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
      const products = await tx.product.findMany({
        where: { id: { in: sale.lines.map((l) => l.productId) } },
      });
      const byId = new Map(products.map((p) => [p.id, p]));
      const lines = sale.lines.map((l) => {
        const p = byId.get(l.productId);
        return {
          productName: p?.name ?? "Unknown",
          productNameAm: p?.nameAm ?? "",
          qty: l.qty,
          unitPrice: Number(l.unitPrice),
          lineTotal: Number(l.lineTotal),
          vatRate: p ? Number(p.vatRate) : 0,
        };
      });
      return this.fiscal.issueReceipt(
        {
          id: sale.id,
          total: Number(sale.total),
          vatAmount: Number(sale.vatAmount),
          paymentMethod: sale.paymentMethod,
          createdAt: sale.createdAt,
          lines,
        },
        { name: tenant?.name ?? "", tin: tenant?.tin ?? "" },
      );
    });
  }

  async create(tenantId: string, outletId: string, dto: CreateSaleDto) {
    // Idempotency: an offline client that retries after a network drop must
    // not create a second sale for the same clientOpId.
    if (dto.clientOpId) {
      const dup = await this.prisma.withTenant(tenantId, (tx) =>
        tx.sale.findUnique({
          where: { tenantId_clientOpId: { tenantId, clientOpId: dto.clientOpId } },
          include: { lines: true },
        }),
      );
      if (dup) {
        const receipt = await this.issueReceipt(tenantId, dup as SaleWithLines);
        return { sale: dup, receipt, idempotent: true };
      }
    }

    const sale = await this.prisma.withTenant(tenantId, async (tx) => {
      const productIds = dto.lines.map((l) => l.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, tenantId },
      });
      const byId = new Map(products.map((p) => [p.id, p]));

      const saleLines: Array<{
        productId: string;
        qty: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];
      let subtotal = 0;
      let vatAmount = 0;

      for (const line of dto.lines) {
        const p = byId.get(line.productId);
        if (!p) {
          throw new NotFoundException(`Product ${line.productId} not found`);
        }
        if (p.stockQty < line.qty) {
          throw new ConflictException(`Insufficient stock for ${p.sku}`);
        }
        const lineTotal = Math.round(line.qty * Number(p.price) * 100) / 100;
        const lineVat = Math.round(lineTotal * Number(p.vatRate) * 100) / 100;
        subtotal += lineTotal;
        vatAmount += lineVat;
        saleLines.push({
          productId: p.id,
          qty: line.qty,
          unitPrice: Number(p.price),
          lineTotal,
        });
      }

      const total = Math.round((subtotal + vatAmount) * 100) / 100;

      const created = await tx.sale.create({
        data: {
          tenantId,
          outletId,
          clientOpId: dto.clientOpId ?? null,
          total,
          vatAmount,
          paymentMethod: dto.paymentMethod,
          lines: {
            create: saleLines.map((l) => ({
              productId: l.productId,
              qty: l.qty,
              unitPrice: l.unitPrice,
              lineTotal: l.lineTotal,
            })),
          },
        },
        include: { lines: true },
      });

      for (const l of saleLines) {
        await tx.product.update({
          where: { id: l.productId },
          data: { stockQty: { decrement: l.qty } },
        });
      }

      await this.audit.append(tenantId, AuditEventType.SALE_CREATED, {
        saleId: created.id,
        total,
      });

      return created;
    });

    const receipt = await this.issueReceipt(tenantId, sale as SaleWithLines);
    return { sale, receipt, idempotent: false };
  }

  async void(tenantId: string, id: string) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: { lines: true },
      });
      if (!sale || sale.tenantId !== tenantId) {
        throw new NotFoundException("Sale not found");
      }
      if (sale.status === SaleStatus.VOID) {
        throw new BadRequestException("Sale already voided");
      }
      for (const l of sale.lines) {
        await tx.product.update({
          where: { id: l.productId },
          data: { stockQty: { increment: l.qty } },
        });
      }
      const updated = await tx.sale.update({
        where: { id },
        data: { status: SaleStatus.VOID },
      });
      await this.audit.append(tenantId, AuditEventType.SALE_VOIDED, {
        saleId: sale.id,
        total: Number(sale.total),
      });
      return updated;
    });
  }

  async findAll(
    tenantId: string,
    opts: { outletId?: string; from?: string; to?: string } = {},
  ) {
    return this.prisma.withTenant(tenantId, (tx) =>
      tx.sale.findMany({
        where: {
          tenantId,
          ...(opts.outletId ? { outletId: opts.outletId } : {}),
          ...(opts.from || opts.to
            ? {
                createdAt: {
                  ...(opts.from ? { gte: new Date(opts.from) } : {}),
                  ...(opts.to ? { lte: new Date(opts.to) } : {}),
                },
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        include: { lines: true },
      }),
    );
  }

  async findOne(tenantId: string, id: string) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: { lines: true },
      });
      if (!sale || sale.tenantId !== tenantId) {
        throw new NotFoundException("Sale not found");
      }
      return sale;
    });
  }

  async receipt(tenantId: string, id: string) {
    const sale = await this.findOne(tenantId, id);
    return this.issueReceipt(tenantId, sale as SaleWithLines);
  }

  async receiptHtml(tenantId: string, id: string) {
    const receipt = await this.receipt(tenantId, id);
    return renderReceiptHtml(receipt);
  }
}
