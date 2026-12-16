import { describe, expect, it } from "vitest";
// The phone app is a plain HTML page, not part of the Next build. These are the rules
// build-phone.mjs inlines into it: same file, so the page and these tests cannot drift.
import { fromMarkdown, hasNotes, isNewer, pickRelease } from "../../phone/update-rules.js";

const apk = { name: "grit-0.6.0.apk", browser_download_url: "https://github.com/mail6heatler/GRIT/releases/download/v0.6.0/grit.apk", size: 7_300_000 };
const release = (over: Record<string, unknown> = {}) => ({ tag_name: "v0.6.0", body: "### New\n- A thing", assets: [apk], ...over });

describe("which version is newer", () => {
  it("compares by number, not by text", () => {
    expect(isNewer("0.10.0", "0.9.3")).toBe(true);
    expect(isNewer("1.0.0", "0.5.1")).toBe(true);
    expect(isNewer("0.5.2", "0.5.1")).toBe(true);
  });
  it("is false for the same version, so a release cannot be offered twice", () => {
    expect(isNewer("0.5.1", "0.5.1")).toBe(false);
  });
  it("is false for an older one, because Android would refuse it anyway", () => {
    expect(isNewer("0.5.0", "0.5.1")).toBe(false);
  });
  it("ignores a leading v", () => {
    expect(isNewer("v0.6.0", "0.5.1")).toBe(true);
  });
  it("treats nonsense as 0.0.0 rather than throwing", () => {
    expect(isNewer("", "0.5.1")).toBe(false);
    expect(isNewer("latest", "0.5.1")).toBe(false);
    expect(isNewer("0.5.1", "not a version")).toBe(true);
  });
});

describe("offering a release", () => {
  it("offers a newer one with an APK on github.com", () => {
    const got = pickRelease(release(), "0.5.1");
    expect(got).toMatchObject({ version: "0.6.0", url: apk.browser_download_url, size: 7_300_000 });
    expect(got?.notes).toEqual({ new: ["A thing"] });
  });

  it("offers nothing for the version already installed", () => {
    expect(pickRelease(release({ tag_name: "v0.5.1" }), "0.5.1")).toBeNull();
  });

  it("offers nothing older", () => {
    expect(pickRelease(release({ tag_name: "v0.5.0" }), "0.5.1")).toBeNull();
  });

  it("offers nothing for a draft — 0.3.5 shipped one by accident", () => {
    expect(pickRelease(release({ draft: true }), "0.5.1")).toBeNull();
  });

  it("offers nothing for a pre-release", () => {
    expect(pickRelease(release({ prerelease: true }), "0.5.1")).toBeNull();
  });

  it("offers nothing when the release has no APK", () => {
    expect(pickRelease(release({ assets: [] }), "0.5.1")).toBeNull();
    expect(pickRelease(release({ assets: [{ name: "notes.txt", browser_download_url: "https://github.com/x/y/notes.txt" }] }), "0.5.1")).toBeNull();
  });

  it("refuses an APK hosted anywhere but github.com", () => {
    const evil = { ...apk, browser_download_url: "https://example.com/grit.apk" };
    expect(pickRelease(release({ assets: [evil] }), "0.5.1")).toBeNull();
  });

  it("refuses rubbish instead of throwing at the user", () => {
    expect(pickRelease(null, "0.5.1")).toBeNull();
    expect(pickRelease(undefined, "0.5.1")).toBeNull();
    expect(pickRelease({}, "0.5.1")).toBeNull();
  });
});

describe("reading the notes CI writes", () => {
  it("reads each section into its own list", () => {
    const n = fromMarkdown("### New\n- One\n- Two\n\n### Fixed\n- Three");
    expect(n).toEqual({ new: ["One", "Two"], fixed: ["Three"] });
  });
  it("ignores headings it does not know, and loose text", () => {
    expect(fromMarkdown("## Notes\n- ignored\n\n### New\n- kept\n\nplain line")).toEqual({ new: ["kept"] });
  });
  it("takes * as a bullet too", () => {
    expect(fromMarkdown("### Changed\n* starred")).toEqual({ changed: ["starred"] });
  });
  it("comes back empty for an empty body rather than undefined", () => {
    expect(fromMarkdown("")).toEqual({});
    expect(hasNotes(fromMarkdown(""))).toBe(false);
    expect(hasNotes(fromMarkdown("### New\n- x"))).toBe(true);
  });
});
