import bcrypt from "bcryptjs";
import { Prisma, PaymentMethod, UserRole } from "@prisma/client";
import { prisma, runAsTenant } from "../src/index.js";
import { computeAuditHash, GENESIS_HASH, AuditEventType } from "@bunabiz/domain";

const products = [
  { sku: "COF-001", name: "Espresso", nameAm: "ኤስፕሬሶ", price: 35, stockQty: 100 },
  { sku: "COF-002", name: "Macchiato", nameAm: "ማኪያቶ", price: 45, stockQty: 100 },
  { sku: "COF-003", name: "Latte", nameAm: "ላቴ", price: 55, stockQty: 80 },
  { sku: "COF-004", name: "Cappuccino", nameAm: "ካፑቺኖ", price: 50, stockQty: 80 },
  { sku: "TEA-001", name: "Spiced Tea", nameAm: "ሻይ", price: 25, stockQty: 120 },
  { sku: "TEA-002", name: "Chai", nameAm: "ቻይ", price: 30, stockQty: 100 },
  { sku: "FOOD-001", name: "Injera Combo", nameAm: "የእንጀራ ጥምር", price: 120, stockQty: 50 },
  { sku: "FOOD-002", name: "Firfir", nameAm: "ፍርፍር", price: 90, stockQty: 40 },
  { sku: "FOOD-003", name: "Shiro", nameAm: "ሽሮ", price: 80, stockQty: 45 },
  { sku: "SNK-001", name: "Samosa", nameAm: "ሳሙሳ", price: 20, stockQty: 60 },
  { sku: "SNK-002", name: "Dabo Kolo", nameAm: "ዳቦ ኮሎ", price: 15, stockQty: 80 },
  { sku: "SNK-003", name: "Popcorn", nameAm: "ፖፕኮርን", price: 25, stockQty: 50 },
  { sku: "DRK-001", name: "Bottled Water", nameAm: "ውሃ", price: 20, stockQty: 100 },
  { sku: "DRK-002", name: "Soft Drink", nameAm: "soft drink", price: 35, stockQty: 70 },
  { sku: "DRK-003", name: "Fresh Juice", nameAm: "fresh juice", price: 60, stockQty: 30 },
  { sku: "BRK-001", name: "Full Breakfast", nameAm: "breakfast", price: 150, stockQty: 25 },
  { sku: "BRK-002", name: "Eggs & Bread", nameAm: "እንቁላል እና bread", price: 70, stockQty: 40 },
  { sku: "DES-001", name: "Cake Slice", nameAm: "cake", price: 45, stockQty: 35 },
  { sku: "DES-002", name: "Pastry", nameAm: "pastry", price: 40, stockQty: 40 },
  { sku: "SPE-001", name: "Buna Special", nameAm: "special buna", price: 65, stockQty: 60 },
];

async function appendAudit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  eventType: string,
  payload: unknown,
) {
  const last = await tx.auditEvent.findFirst({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
  });
  const prevHash = last?.hash ?? GENESIS_HASH;
  const createdAt = new Date();
  const hash = computeAuditHash({
    prevHash,
    tenantId,
    eventType,
    payload,
    createdAt: createdAt.toISOString(),
  });

  return tx.auditEvent.create({
    data: {
      tenantId,
      eventType,
      payload: payload as object,
      prevHash,
      hash,
      createdAt,
    },
  });
}

async function main() {
  // RLS is enabled on the data tables, so clearing must happen inside each
  // tenant's scope (Tenant itself has no RLS and is cleared afterwards).
  const existing = await prisma.tenant.findMany({ select: { id: true } });
  for (const t of existing) {
    await runAsTenant(prisma, t.id, async (tx) => {
      await tx.auditEvent.deleteMany();
      await tx.syncOperation.deleteMany();
      await tx.saleLine.deleteMany();
      await tx.sale.deleteMany();
      await tx.product.deleteMany();
      await tx.user.deleteMany();
      await tx.outlet.deleteMany();
    });
    await prisma.tenant.delete({ where: { id: t.id } });
  }

  const tenant = await prisma.tenant.create({
    data: { name: "Buna Café", tin: "0000123456", locale: "am" },
  });

  await runAsTenant(prisma, tenant.id, async (tx) => {
    const outlet = await tx.outlet.create({
      data: {
        tenantId: tenant.id,
        name: "Bole Branch",
        address: "Addis Ababa, Bole",
      },
    });

    const passwordHash = await bcrypt.hash("password123", 10);

    const owner = await tx.user.create({
      data: {
        tenantId: tenant.id,
        outletId: outlet.id,
        email: "owner@bunacafe.et",
        passwordHash,
        name: "Abebe Kebede",
        role: UserRole.OWNER,
      },
    });

    await tx.user.create({
      data: {
        tenantId: tenant.id,
        outletId: outlet.id,
        email: "cashier@bunacafe.et",
        passwordHash,
        name: "Sara Tadesse",
        role: UserRole.CASHIER,
      },
    });

    const createdProducts = await Promise.all(
      products.map((p) =>
        tx.product.create({
          data: {
            tenantId: tenant.id,
            outletId: outlet.id,
            sku: p.sku,
            name: p.name,
            nameAm: p.nameAm,
            price: p.price,
            stockQty: p.stockQty,
          },
        }),
      ),
    );

    await appendAudit(tx, tenant.id, AuditEventType.USER_REGISTERED, {
      userId: owner.id,
      email: owner.email,
    });

    for (const p of createdProducts.slice(0, 3)) {
      await appendAudit(tx, tenant.id, AuditEventType.PRODUCT_CREATED, {
        productId: p.id,
        sku: p.sku,
      });
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const sale1Lines = [
      { product: createdProducts[0], qty: 2 },
      { product: createdProducts[4], qty: 1 },
    ];
    const subtotal1 = sale1Lines.reduce(
      (s, l) => s + Number(l.product.price) * l.qty,
      0,
    );
    const vat1 = subtotal1 * 0.15;
    const total1 = subtotal1 + vat1;

    const sale1 = await tx.sale.create({
      data: {
        tenantId: tenant.id,
        outletId: outlet.id,
        total: total1,
        vatAmount: vat1,
        paymentMethod: PaymentMethod.CASH,
        createdAt: yesterday,
        lines: {
          create: sale1Lines.map((l) => ({
            productId: l.product.id,
            qty: l.qty,
            unitPrice: l.product.price,
            lineTotal: Number(l.product.price) * l.qty,
          })),
        },
      },
    });

    await appendAudit(tx, tenant.id, AuditEventType.SALE_CREATED, {
      saleId: sale1.id,
      total: total1,
    });

    console.log("Seed complete:");
    console.log("  Tenant:", tenant.name, tenant.id);
    console.log("  Owner: owner@bunacafe.et / password123");
    console.log("  Cashier: cashier@bunacafe.et / password123");
    console.log("  Products:", createdProducts.length);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
