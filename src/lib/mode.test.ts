import { describe, expect, it } from "vitest";
import { sandboxFor } from "./mode";

const REAL = "grit-pink.vercel.app";

describe("sandbox or real", () => {
  it("only the production address is real on a production build", () => {
    expect(sandboxFor(REAL, "", "production", REAL)).toBe(false);
    expect(sandboxFor("grit-emmzyv6zs-muzan-vercel.vercel.app", "", "production", REAL)).toBe(true);
    expect(sandboxFor("grit-git-main-muzan-vercel.vercel.app", "", "production", REAL)).toBe(true);
  });
  it("?sandbox=1 is always a test copy, even on the real address", () => {
    expect(sandboxFor(REAL, "?sandbox=1", "production", REAL)).toBe(true);
  });
  it("preview builds are always a test copy", () => {
    expect(sandboxFor("anything.vercel.app", "", "preview", REAL)).toBe(true);
  });
  it("a local build on this PC is real unless asked", () => {
    expect(sandboxFor("localhost:3123", "", "development", "")).toBe(false);
    expect(sandboxFor("localhost:3123", "?sandbox=1", "development", "")).toBe(true);
  });
});
