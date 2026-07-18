import { Injectable } from "@nestjs/common";
import {
  FiscalAdapter,
  FiscalReceipt,
  FiscalSaleInput,
  FiscalTenantInput,
  StubFiscalAdapter,
} from "@bunabiz/fiscal";

/**
 * Issues ETR-style fiscal receipts through a swappable {@link FiscalAdapter}.
 *
 * The adapter is intentionally behind an interface so the ERCA-certified
 * provider can be dropped in later (see blueprint §5.5) without touching the
 * sales path. v1 ships the {@link StubFiscalAdapter} (demo / not certified).
 */
@Injectable()
export class FiscalService {
  private readonly adapter: FiscalAdapter = new StubFiscalAdapter();

  issueReceipt(
    sale: FiscalSaleInput,
    tenant: FiscalTenantInput,
  ): Promise<FiscalReceipt> {
    return this.adapter.issueReceipt(sale, tenant);
  }
}
