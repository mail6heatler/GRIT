import { registerPlugin } from "@capacitor/core";
import { isNativeApp } from "./api";

/**
 * The thin native shell around the app: at the moment, the colour of the phone's own
 * status and navigation bar icons.
 *
 * GRIT draws edge to edge, so those bars sit over GRIT's own colours and Android does not
 * know what is behind them. While the launch screen is up that is brand teal, and the
 * icons must be light; afterwards it is the page, so they follow light or dark. Getting it
 * wrong leaves the clock invisible, which is the kind of detail that makes an app feel
 * borrowed. The native half is ShellPlugin.java (no new dependency: three lines of
 * androidx).
 */
interface GritShellPlugin {
  setStatusBar(o: { icons: "light" | "dark" }): Promise<void>;
}

export const GritShell = registerPlugin<GritShellPlugin>("GritShell");

/** What is behind the phone's bars: GRIT's teal launch screen, or an ordinary page. */
export type Behind = "brand" | "page";

/** Pure rule: which icon colour belongs over what. Teal is dark, so light icons. */
export function iconsFor(behind: Behind, theme: "light" | "dark"): "light" | "dark" {
  if (behind === "brand") return "light";
  return theme === "dark" ? "light" : "dark";
}

/** Light or dark as the screen actually is: the pinned choice, else the phone's. */
export function effectiveTheme(): "light" | "dark" {
  const pinned = document.documentElement.dataset.theme;
  if (pinned === "light" || pinned === "dark") return pinned;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function syncStatusBar(behind: Behind): void {
  if (!isNativeApp()) return;
  void GritShell.setStatusBar({ icons: iconsFor(behind, effectiveTheme()) }).catch(() => undefined);
}
