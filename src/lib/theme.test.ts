import { describe, expect, it } from "vitest";
import { choiceFrom, isThemeChoice, storedFor, THEME_BG, THEMES } from "./theme";

describe("what a stored theme means", () => {
  it("follows the phone when nothing has been picked", () => {
    expect(choiceFrom(null)).toBe("system");
    expect(choiceFrom(undefined)).toBe("system");
  });

  it("keeps a real choice", () => {
    expect(choiceFrom("light")).toBe("light");
    expect(choiceFrom("dark")).toBe("dark");
    expect(choiceFrom("system")).toBe("system");
  });

  it("ignores junk rather than pinning nonsense", () => {
    expect(choiceFrom("neon")).toBe("system");
    expect(choiceFrom("")).toBe("system");
    expect(isThemeChoice("neon")).toBe(false);
  });

  it("stores nothing for following the phone, so an old choice cannot linger", () => {
    expect(storedFor("system")).toBeNull();
    expect(storedFor("light")).toBe("light");
    expect(storedFor("dark")).toBe("dark");
  });

  it("round-trips every offered choice", () => {
    for (const t of THEMES) expect(choiceFrom(storedFor(t.id))).toBe(t.id);
  });

  it("knows a page colour for each pinned theme", () => {
    expect(THEME_BG.light).toMatch(/^#[0-9a-f]{6}$/);
    expect(THEME_BG.dark).toMatch(/^#[0-9a-f]{6}$/);
    expect(THEME_BG.light).not.toBe(THEME_BG.dark);
  });
});
