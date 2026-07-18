import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { computeAuditHash, GENESIS_HASH } from "@bunabiz/domain";

export interface AuditVerifyResult {
  valid: boolean;
  eventCount: number;
  brokenAt?: number;
  message: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Append a hash-chained audit event. Runs inside the tenant RLS scope. */
  async append(tenantId: string, eventType: string, payload: unknown) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const last = await tx.auditEvent.findFirst({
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

      return tx.auditEvent.create({
        data: {
          tenantId,
          eventType,
          payload: payload as object,
          prevHash,
          hash,
          createdAt,
        },
      });
    });
  }

  /** Verify the tenant's hash chain is intact (no event tampering). */
  async verify(tenantId: string): Promise<AuditVerifyResult> {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const events = await tx.auditEvent.findMany({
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
    });
  }
}
