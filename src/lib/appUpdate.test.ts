import { afterEach, describe, expect, it, vi } from "vitest";
import { findUpdate } from "./appUpdate";

const APK = {
  name: "grit-0.3.2.apk",
  browser_download_url: "https://github.com/mail6heatler/GRIT/releases/download/v0.3.2/grit-0.3.2.apk",
  size: 1_600_000,
};

type Reply = { status: number; body?: unknown } | "offline";

/** Answers the website mirror and api.github.com separately, the way the phone sees them. */
function serve(routes: { mirror: Reply; github: Reply }) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const r = url.includes("api.github.com") ? routes.github : routes.mirror;
      if (r === "offline") throw new TypeError("Failed to fetch");
      return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body } as unknown as Response;
    }),
  );
  return calls;
}

/** Both sources healthy and agreeing, which is the normal case. */
function answer(rel: unknown) {
  return serve({ mirror: { status: 200, body: { release: rel } }, github: { status: 200, body: rel } });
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
    serve({ mirror: { status: 200, body: { release: null } }, github: { status: 404, body: {} } });
    expect(await findUpdate("0.3.1")).toBeNull();
  });
});

describe("findUpdate survives GitHub's rate limit, which is shared by IP address", () => {
  const NEWER = { tag_name: "v0.3.2", body: "### Fixed\n- a thing", assets: [APK] };

  it("finds the update through the website even when GitHub refuses the phone", async () => {
    const calls = serve({ mirror: { status: 200, body: { release: NEWER } }, github: { status: 403, body: {} } });
    const u = await findUpdate("0.3.1");
    expect(u!.version).toBe("0.3.2");
    // The mirror answered, so GitHub was never asked and its cap was never touched.
    expect(calls.some((c) => c.includes("api.github.com"))).toBe(false);
  });

  it("falls back to GitHub when the website is down", async () => {
    const calls = serve({ mirror: { status: 502, body: {} }, github: { status: 200, body: NEWER } });
    expect((await findUpdate("0.3.1"))!.version).toBe("0.3.2");
    expect(calls.some((c) => c.includes("api.github.com"))).toBe(true);
  });

  it("falls back to GitHub when the website cannot be reached at all", async () => {
    serve({ mirror: "offline", github: { status: 200, body: NEWER } });
    expect((await findUpdate("0.3.1"))!.version).toBe("0.3.2");
  });

  it("throws when both ways fail, so the app can say so instead of claiming it is newest", async () => {
    serve({ mirror: { status: 502, body: {} }, github: { status: 403, body: {} } });
    await expect(findUpdate("0.3.1")).rejects.toThrow("403");
  });

  it("throws when there is no internet, rather than reporting up to date", async () => {
    serve({ mirror: "offline", github: "offline" });
    await expect(findUpdate("0.3.1")).rejects.toThrow(/fetch/i);
  });
});
