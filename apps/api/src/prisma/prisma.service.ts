import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { prisma, Prisma, PrismaClient } from "@bunabiz/db";

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient = prisma;

  async onModuleInit() {
    await this.client.$connect();
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }

  /**
   * Run `fn` inside a single transaction that sets the Postgres Row-Level
   * Security tenant context (`app.current_tenant`) for the whole transaction.
   *
   * Because the setting is applied with `set_config(..., true)` (local /
   * transaction scope) and every query issued by `fn` runs on the *same*
   * connection inside that transaction, RLS transparently scopes all reads and
   * writes to `tenantId`. This is defense-in-depth on top of the explicit
   * `tenantId` filters every repository query already applies.
   */
  async withTenant<T>(
    tenantId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.client.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.current_tenant', $1, true)`,
        tenantId,
      );
      return fn(tx);
    });
  }
}
