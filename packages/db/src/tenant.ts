import { Prisma, PrismaClient } from "@prisma/client";

/**
 * Run `fn` inside a transaction that sets the Postgres RLS tenant context
 * (`app.current_tenant`) for the duration of the transaction.
 *
 * Mirrors {@link PrismaService.withTenant} for code that lives outside the Nest
 * request scope (seed scripts, migrations, CLI tooling) so the same
 * defense-in-depth tenant isolation applies everywhere.
 */
export async function runAsTenant<T>(
  prisma: PrismaClient,
  tenantId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.current_tenant', $1, true)`,
      tenantId,
    );
    return fn(tx);
  });
}
