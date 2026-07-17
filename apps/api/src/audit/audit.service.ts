import {
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { computeAuditHash, GENESIS_HASH } from "@bunabiz/domain";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async append(
    tenantId: string,
    eventType: string,
    payload: unknown,
  ) {
    const last = await this.prisma.client.auditEvent.findFirst({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });

    const prevHash = last?.hash ?? GENESIS_HASH;
    const createdAt = new Date();
    const hash = computeAuditHash({
      prevHash,
      tenantId,
      eventType,
      payload,
      createdAt: createdAt.toISOString(),
    });

    return this.prisma.client.auditEvent.create({
      data: {
        tenantId,
        eventType,
        payload: payload as object,
        prevHash,
        hash,
        createdAt,
      },
    });
  }

  async verify(tenantId: string) {
    const events = await this.prisma.client.auditEvent.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: {
        hash: true,
        prevHash: true,
        eventType: true,
        createdAt: true,
      },
    });

    let expectedPrev = GENESIS_HASH;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.prevHash !== expectedPrev) {
        return {
          valid: false,
          eventCount: events.length,
          brokenAt: i,
          message: `Chain broken at index ${i}`,
        };
      }
      expectedPrev = e.hash;
    }

    return {
      valid: true,
      eventCount: events.length,
      message: `Chain verified (${events.length} events)`,
    };
  }
}
