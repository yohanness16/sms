-- Row-Level Security for defense-in-depth multi-tenancy.
--
-- The application sets `app.current_tenant` at the start of every tenant-scoped
-- transaction (see PrismaService.withTenant / db runAsTenant). Tables without a
-- tenantId column are intentionally excluded:
--   * "Tenant"   is the root directory (accessed only by trusted bootstrap code)
--   * "SaleLine" has no tenantId; it is reached only through its parent "Sale",
--     which IS tenant-scoped.
--
-- When `app.current_tenant` is unset the policies evaluate to NULL and match
-- nothing, so an un-scoped connection can never read or write tenant data.

ALTER TABLE "Outlet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Sale" ENABLE ROW LEVEL SECURITY;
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
