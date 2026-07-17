import type {
  FiscalAdapter,
  FiscalReceipt,
  FiscalSaleInput,
  FiscalTenantInput,
} from "./index.js";

let receiptCounter = 1000;

export class StubFiscalAdapter implements FiscalAdapter {
  async issueReceipt(
    sale: FiscalSaleInput,
    tenant: FiscalTenantInput,
  ): Promise<FiscalReceipt> {
    receiptCounter += 1;
    const receiptNumber = `STUB-${tenant.tin.slice(-4)}-${receiptCounter}`;
    const subtotal = sale.total - sale.vatAmount;

    return {
      receiptNumber,
      tin: tenant.tin,
      shopName: tenant.name,
      saleId: sale.id,
      issuedAt: new Date().toISOString(),
      subtotal,
      vatAmount: sale.vatAmount,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      lines: sale.lines,
      qrData: `BUNABIZ:STUB:${sale.id}:${receiptNumber}`,
      status: "STUB_NOT_ERTIFIED",
      disclaimerEn:
        "This is a STUB receipt for demo purposes only. Not ERCA-certified.",
      disclaimerAm: "ይህ ለማሳያ ብቻ የተሰራ መረጃ ነው። ERCA የተረጋገጠ አይደለም።",
    };
  }
}

export function renderReceiptHtml(receipt: FiscalReceipt): string {
  const linesHtml = receipt.lines
    .map(
      (l) =>
        `<tr><td>${l.productNameAm}<br><small>${l.productName}</small></td><td>${l.qty}</td><td>${l.unitPrice.toFixed(2)}</td><td>${l.lineTotal.toFixed(2)}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="am">
<head>
  <meta charset="UTF-8">
  <title>Receipt ${receipt.receiptNumber}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 320px; margin: 0 auto; padding: 16px; color: #1f2937; }
    h1 { color: #0f766e; font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 11px; color: #6b7280; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e5e7eb; padding: 4px 2px; text-align: left; }
    .totals { margin-top: 12px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; margin: 2px 0; }
    .warn { margin-top: 12px; padding: 8px; background: #fffbeb; border-left: 4px solid #ca8a04; font-size: 10px; }
    .qr { text-align: center; margin-top: 12px; font-family: monospace; font-size: 10px; word-break: break-all; }
    @media print { body { max-width: none; } }
  </style>
</head>
<body>
  <h1>${receipt.shopName}</h1>
  <div class="meta">TIN: ${receipt.tin} · ${receipt.receiptNumber}<br>${receipt.issuedAt}</div>
  <table>
    <thead><tr><th>Item / ዕቃ</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
    <tbody>${linesHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${receipt.subtotal.toFixed(2)} ETB</span></div>
    <div><span>VAT (15%)</span><span>${receipt.vatAmount.toFixed(2)} ETB</span></div>
    <div><strong>Total / ጠቅላላ</strong><strong>${receipt.total.toFixed(2)} ETB</strong></div>
    <div><span>Payment</span><span>${receipt.paymentMethod}</span></div>
  </div>
  <div class="qr">${receipt.qrData}</div>
  <div class="warn">${receipt.disclaimerAm}<br>${receipt.disclaimerEn}</div>
  <script>window.onload = () => window.print()</script>
</body>
</html>`;
}
