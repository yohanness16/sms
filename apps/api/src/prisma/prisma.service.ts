import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { prisma, PrismaClient } from "@bunabiz/db";

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient = prisma;

  async onModuleInit() {
    await this.client.$connect();
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }

  async withTenant<T>(
    tenantId: string,
    fn: (tx: PrismaClient) => Promise<T>,
  ): Promise<T> {
    await this.client.$executeRawUnsafe(
      `SELECT set_config('app.current_tenant', $1, true)`,
      tenantId,
    );
    return fn(this.client);
  }
}
