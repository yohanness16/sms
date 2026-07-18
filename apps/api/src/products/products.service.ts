import { Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import { AuditEventType } from "@bunabiz/domain";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { AdjustStockDto } from "./dto/adjust-stock.dto";

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(tenantId: string, dto: CreateProductDto) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.product.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
      });
      if (existing) {
        throw new ConflictException("SKU already exists for this tenant");
      }
      const product = await tx.product.create({
        data: {
          tenantId,
          outletId: dto.outletId,
          sku: dto.sku,
          name: dto.name,
          nameAm: dto.nameAm,
          price: dto.price,
          vatRate: dto.vatRate ?? 0.15,
          stockQty: dto.stockQty,
          active: dto.active ?? true,
        },
      });
      await this.audit.append(tenantId, AuditEventType.PRODUCT_CREATED, {
        productId: product.id,
        sku: product.sku,
      });
      return product;
    });
  }

  async findAll(tenantId: string, outletId?: string, includeInactive = false) {
    return this.prisma.withTenant(tenantId, (tx) =>
      tx.product.findMany({
        where: {
          tenantId,
          ...(outletId ? { outletId } : {}),
          ...(includeInactive ? {} : { active: true }),
        },
        orderBy: { sku: "asc" },
      }),
    );
  }

  async findOne(tenantId: string, id: string) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product || product.tenantId !== tenantId) {
        throw new NotFoundException("Product not found");
      }
      return product;
    });
  }

  async update(tenantId: string, id: string, dto: UpdateProductDto) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product || product.tenantId !== tenantId) {
        throw new NotFoundException("Product not found");
      }
      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.nameAm !== undefined ? { nameAm: dto.nameAm } : {}),
          ...(dto.price !== undefined ? { price: dto.price } : {}),
          ...(dto.vatRate !== undefined ? { vatRate: dto.vatRate } : {}),
          ...(dto.stockQty !== undefined ? { stockQty: dto.stockQty } : {}),
          ...(dto.active !== undefined ? { active: dto.active } : {}),
        },
      });
      await this.audit.append(tenantId, AuditEventType.PRODUCT_UPDATED, {
        productId: updated.id,
        sku: updated.sku,
      });
      return updated;
    });
  }

  async adjustStock(tenantId: string, id: string, dto: AdjustStockDto) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product || product.tenantId !== tenantId) {
        throw new NotFoundException("Product not found");
      }
      const newQty = product.stockQty + dto.delta;
      if (newQty < 0) {
        throw new ConflictException("Stock cannot go negative");
      }
      const updated = await tx.product.update({
        where: { id },
        data: { stockQty: newQty },
      });
      await this.audit.append(tenantId, AuditEventType.STOCK_ADJUSTED, {
        productId: updated.id,
        sku: updated.sku,
        delta: dto.delta,
        reason: dto.reason,
      });
      return updated;
    });
  }
}
