import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GENESIS_HASH,
  computeAuditHash,
  verifyAuditChain,
} from "./audit.js";

describe("audit hash chain", () => {
  it("produces deterministic hashes", () => {
    const params = {
      prevHash: GENESIS_HASH,
      tenantId: "tenant-1",
      eventType: "SALE_CREATED",
      payload: { total: 100 },
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    const h1 = computeAuditHash(params);
    const h2 = computeAuditHash(params);
    assert.equal(h1, h2);
    assert.equal(h1.length, 64);
  });

  it("verifies a valid chain", () => {
    const createdAt = "2026-01-01T00:00:00.000Z";
    const hash1 = computeAuditHash({
      prevHash: GENESIS_HASH,
      tenantId: "t1",
      eventType: "SALE_CREATED",
      payload: { id: "1" },
      createdAt,
    });
    const hash2 = computeAuditHash({
      prevHash: hash1,
      tenantId: "t1",
      eventType: "PRODUCT_UPDATED",
      payload: { id: "p1" },
      createdAt: "2026-01-01T00:01:00.000Z",
    });

    const result = verifyAuditChain([
      { hash: hash1, prevHash: GENESIS_HASH, eventType: "SALE_CREATED", createdAt },
      { hash: hash2, prevHash: hash1, eventType: "PRODUCT_UPDATED", createdAt: "2026-01-01T00:01:00.000Z" },
    ]);

    assert.equal(result.valid, true);
  });

  it("detects broken chain", () => {
    const result = verifyAuditChain([
      { hash: "abc", prevHash: GENESIS_HASH, eventType: "A", createdAt: "2026-01-01T00:00:00.000Z" },
      { hash: "def", prevHash: "wrong", eventType: "B", createdAt: "2026-01-01T00:01:00.000Z" },
    ]);

    assert.equal(result.valid, false);
    assert.equal(result.brokenAt, 1);
  });
});
