/**
 * Pure money / VAT helpers shared by the Sales and Sync modules.
 *
 * Kept side-effect free and framework-agnostic so they can be unit-tested
 * without a database and reused identically on the offline client. All values
 * are ETB amounts; rounding is Banker-free half-up to 2 decimals.
 */

export const VAT_RATE_DEFAULT = 0.15;

/** Round to 2 decimal places (cents), half-up, avoiding float drift. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface SaleLineInput {
  qty: number;
  unitPrice: number;
  /** Optional per-line VAT rate; falls back to the sale-level rate. */
  vatRate?: number;
}

/** Line total = qty * unitPrice, rounded to cents. */
export function lineTotal(line: SaleLineInput): number {
  return round2(line.qty * line.unitPrice);
}

/** VAT on a subtotal at the given rate, rounded to cents. */
export function computeVat(subtotal: number, rate = VAT_RATE_DEFAULT): number {
  return round2(subtotal * rate);
}

export interface SaleTotals {
  subtotal: number;
  vatAmount: number;
  total: number;
}

/**
 * Compute subtotal / VAT / total for a set of lines at a single sale-level VAT
 * rate. Order of operations is fixed (round line → sum → round subtotal →
 * round vat → round total) so the server and any offline client agree exactly.
 */
export function computeTotals(
  lines: SaleLineInput[],
  rate = VAT_RATE_DEFAULT,
): SaleTotals {
  const subtotal = round2(
    lines.reduce((sum, l) => sum + lineTotal(l), 0),
  );
  const vatAmount = computeVat(subtotal, rate);
  const total = round2(subtotal + vatAmount);
  return { subtotal, vatAmount, total };
}
