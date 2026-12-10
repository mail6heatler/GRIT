import { describe, expect, it } from "vitest";
import { dedupeOutbox, shouldApply } from "./syncMerge";

describe("last write wins", () => {
  it("applies when there is no local row", () => {
    expect(shouldApply(undefined, { updatedAt: 1 })).toBe(true);
  });
  it("applies only strictly newer rows", () => {
    expect(shouldApply({ updatedAt: 5 }, { updatedAt: 6 })).toBe(true);
    expect(shouldApply({ updatedAt: 5 }, { updatedAt: 5 })).toBe(false);
    expect(shouldApply({ updatedAt: 5 }, { updatedAt: 4 })).toBe(false);
  });
});

describe("outbox dedupe", () => {
  it("keeps one entry per row with its highest seq", () => {
    const out = dedupeOutbox([
      { seq: 1, tbl: "bodyLog", key: "2026-12-10" },
      { seq: 2, tbl: "dailyLog", key: "2026-12-10" },
      { seq: 3, tbl: "bodyLog", key: "2026-12-10" },
    ]);
    expect(out).toHaveLength(2);
    expect(out.find((o) => o.tbl === "bodyLog")!.maxSeq).toBe(3);
  });
});
