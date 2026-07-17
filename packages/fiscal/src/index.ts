export interface FiscalSaleLine {
  productName: string;
  productNameAm: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  vatRate: number;
}

export interface FiscalSaleInput {
  id: string;
  total: number;
  vatAmount: number;
  paymentMethod: string;
  createdAt: Date;
  lines: FiscalSaleLine[];
}

export interface FiscalTenantInput {
  name: string;
  tin: string;
}

export interface FiscalReceipt {
  receiptNumber: string;
  tin: string;
  shopName: string;
  saleId: string;
  issuedAt: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  paymentMethod: string;
  lines: FiscalSaleLine[];
  qrData: string;
  status: "STUB_NOT_ERTIFIED" | "CERTIFIED";
  disclaimerEn: string;
  disclaimerAm: string;
}

export interface FiscalAdapter {
  issueReceipt(sale: FiscalSaleInput, tenant: FiscalTenantInput): Promise<FiscalReceipt>;
}

export * from "./stub.adapter.js";
