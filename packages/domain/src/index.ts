export enum UserRole {
  OWNER = "OWNER",
  CASHIER = "CASHIER",
  MANAGER = "MANAGER",
}

export enum PaymentMethod {
  CASH = "CASH",
  TELEBIRR_STUB = "TELEBIRR_STUB",
}

export enum SaleStatus {
  COMPLETED = "COMPLETED",
  VOID = "VOID",
}

export enum SyncOpType {
  CREATE_SALE = "CREATE_SALE",
  UPDATE_PRODUCT = "UPDATE_PRODUCT",
  ADJUST_STOCK = "ADJUST_STOCK",
}

export enum AuditEventType {
  SALE_CREATED = "SALE_CREATED",
  SALE_VOIDED = "SALE_VOIDED",
  PRODUCT_CREATED = "PRODUCT_CREATED",
  PRODUCT_UPDATED = "PRODUCT_UPDATED",
  STOCK_ADJUSTED = "STOCK_ADJUSTED",
  USER_REGISTERED = "USER_REGISTERED",
}

export interface SyncOpPayload {
  CREATE_SALE: {
    saleId: string;
    lines: Array<{
      productId: string;
      qty: number;
      unitPrice: number;
      lineTotal: number;
    }>;
    total: number;
    vatAmount: number;
    paymentMethod: PaymentMethod;
    outletId: string;
  };
  UPDATE_PRODUCT: {
    productId: string;
    name?: string;
    nameAm?: string;
    price?: number;
    vatRate?: number;
    stockQty?: number;
    clientUpdatedAt: string;
  };
  ADJUST_STOCK: {
    productId: string;
    delta: number;
    reason?: string;
  };
}

export interface SyncOperation<T extends SyncOpType = SyncOpType> {
  clientOpId: string;
  opType: T;
  clientTimestamp: string;
  payload: SyncOpPayload[T];
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tenantId: string;
  outletId?: string;
}

export interface DailySummary {
  date: string;
  soldTotal: number;
  cashTotal: number;
  vatTotal: number;
  saleCount: number;
}

export * from "./audit.js";
export * from "./money.js";
