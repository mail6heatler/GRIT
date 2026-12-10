import { afterEach, describe, expect, it, vi } from "vitest";
import { findUpdate } from "./appUpdate";

const APK = {
  name: "grit-0.3.2.apk",
  browser_download_url: "https://github.com/mail6heatler/GRIT/releases/download/v0.3.2/grit-0.3.2.apk",
  size: 1_600_000,
};

function answer(body: unknown, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("findUpdate offers nothing once you are on the newest build", () => {
  it("says no when the release is the version you are running", async () => {
    answer({ tag_name: "v0.3.2", body: "### Fixed\n- a thing", assets: [APK] });
    expect(await findUpdate("0.3.2")).toBeNull();
  });

  it("says no when the release is older than what you are running", async () => {
    answer({ tag_name: "v0.3.1", body: "### Fixed\n- a thing", assets: [APK] });
    expect(await findUpdate("0.3.2")).toBeNull();
  });

  it("is not fooled by text order: 0.10.0 beats 0.9.9", async () => {
    answer({ tag_name: "v0.9.9", assets: [APK] });
    expect(await findUpdate("0.10.0")).toBeNull();
  });

  it("offers the update when the release really is newer", async () => {
    answer({ tag_name: "v0.3.2", body: "### Fixed\n- a thing", assets: [APK] });
    const u = await findUpdate("0.3.1");
    expect(u).not.toBeNull();
    expect(u!.version).toBe("0.3.2");
    expect(u!.apkUrl).toBe(APK.browser_download_url);
    expect(u!.notes).toEqual({ fixed: ["a thing"] });
  });

  it("ignores drafts and pre-releases", async () => {
    answer({ tag_name: "v0.4.0", draft: true, assets: [APK] });
    expect(await findUpdate("0.3.1")).toBeNull();
    answer({ tag_name: "v0.4.0", prerelease: true, assets: [APK] });
    expect(await findUpdate("0.3.1")).toBeNull();
  });

  it("ignores a release with no APK on it", async () => {
    answer({ tag_name: "v0.4.0", assets: [{ ...APK, name: "notes.txt" }] });
    expect(await findUpdate("0.3.1")).toBeNull();
  });

  it("refuses an APK hosted anywhere but GitHub", async () => {
    answer({ tag_name: "v0.4.0", assets: [{ ...APK, browser_download_url: "https://example.com/grit.apk" }] });
    expect(await findUpdate("0.3.1")).toBeNull();
  });

  it("treats no releases at all as up to date", async () => {
    answer({}, 404);
    expect(await findUpdate("0.3.1")).toBeNull();
  });

  it("throws when GitHub refuses, so the app can say so instead of claiming it is newest", async () => {
    answer({}, 403);
    await expect(findUpdate("0.3.1")).rejects.toThrow("403");
  });
});
