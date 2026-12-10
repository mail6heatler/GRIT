import { describe, expect, it } from "vitest";
import { toMarkdown } from "../../scripts/release-notes.mjs";
import pkg from "../../package.json";
import { CHANGELOG } from "./changelog";
import { fromMarkdown, hasNotes, isNewer } from "./releaseNotes";

describe("release notes", () => {
  it("survive the trip through the GitHub Release text", () => {
    const notes = { new: ["Rest timer"], changed: ["Bigger Save button"], removed: ["Old guess"], fixed: ["Wrong day"] };
    expect(fromMarkdown(toMarkdown(notes))).toEqual(notes);
  });
  it("ignore extra text and unknown sections", () => {
    const body = "Intro line\n\n## Fixed\n* one\n\n### Thanks\n- not a note\n";
    expect(fromMarkdown(body)).toEqual({ fixed: ["one"] });
  });
  it("the current version has an entry with notes (CI releases need it)", () => {
    const entry = CHANGELOG.find((r) => r.version === pkg.version);
    expect(entry).toBeDefined();
    expect(hasNotes(entry!)).toBe(true);
    expect(CHANGELOG[0].version).toBe(pkg.version);
  });
});

describe("version compare", () => {
  it("compares numbers, not text", () => {
    expect(isNewer("0.10.0", "0.9.3")).toBe(true);
    expect(isNewer("v1.0.0", "0.99.99")).toBe(true);
    expect(isNewer("0.2.0", "0.2.0")).toBe(false);
    expect(isNewer("0.1.9", "0.2.0")).toBe(false);
    expect(isNewer("junk", "0.0.1")).toBe(false);
  });
});
