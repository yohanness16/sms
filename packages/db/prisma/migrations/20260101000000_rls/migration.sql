-- Row-Level Security policies for defense-in-depth multi-tenancy
-- Application must SET app.current_tenant before queries

ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Outlet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Sale" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SaleLine" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncOperation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_outlet ON "Outlet"
  USING ("tenantId" = current_setting('app.current_tenant', true));

CREATE POLICY tenant_isolation_user ON "User"
  USING ("tenantId" = current_setting('app.current_tenant', true));

CREATE POLICY tenant_isolation_product ON "Product"
  USING ("tenantId" = current_setting('app.current_tenant', true));

CREATE POLICY tenant_isolation_sale ON "Sale"
  USING ("tenantId" = current_setting('app.current_tenant', true));

CREATE POLICY tenant_isolation_sync ON "SyncOperation"
  USING ("tenantId" = current_setting('app.current_tenant', true));

CREATE POLICY tenant_isolation_audit ON "AuditEvent"
  USING ("tenantId" = current_setting('app.current_tenant', true));
