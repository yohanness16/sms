import { createHash } from "crypto";

export const GENESIS_HASH = "0".repeat(64);

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, Object.keys(value as object).sort());
}

export function computeAuditHash(params: {
  prevHash: string;
  tenantId: string;
  eventType: string;
  payload: unknown;
  createdAt: string;
}): string {
  const input = [
    params.prevHash,
    params.tenantId,
    params.eventType,
    canonicalJson(params.payload),
    params.createdAt,
  ].join("|");

  return createHash("sha256").update(input).digest("hex");
}

export interface AuditChainEntry {
  hash: string;
  prevHash: string;
  eventType: string;
  createdAt: string;
}

export function verifyAuditChain(entries: AuditChainEntry[]): {
  valid: boolean;
  brokenAt?: number;
  message: string;
} {
  if (entries.length === 0) {
    return { valid: true, message: "Empty chain is valid" };
  }

  let expectedPrev = GENESIS_HASH;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        brokenAt: i,
        message: `Hash chain broken at index ${i}: expected prevHash ${expectedPrev}, got ${entry.prevHash}`,
      };
    }
    expectedPrev = entry.hash;
  }

  return { valid: true, message: `Chain verified (${entries.length} events)` };
}
