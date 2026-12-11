/**
 * A short buzz under the thumb when something is pressed.
 *
 * `navigator.vibrate` is all this needs — it works in Android's WebView (with the VIBRATE
 * permission in AndroidManifest.xml) and in Chrome on Android — so GRIT gets the feel of a
 * native app without a native plugin. Anywhere else it is simply not there and nothing
 * happens. Off by one switch in Settings, because a buzz you did not ask for is annoying.
 */
export const HAPTICS_KEY = "grit:haptics";

/** What a stored value means. Unset means on: it is part of how the app feels. */
export function hapticsFrom(stored: string | null | undefined): boolean {
  return stored !== "0";
}

let cached: boolean | null = null;

export function hapticsOn(): boolean {
  if (cached !== null) return cached;
  try {
    cached = hapticsFrom(localStorage.getItem(HAPTICS_KEY));
  } catch {
    cached = true;
  }
  return cached;
}

export function setHaptics(on: boolean): void {
  cached = on;
  try {
    if (on) localStorage.removeItem(HAPTICS_KEY);
    else localStorage.setItem(HAPTICS_KEY, "0");
  } catch {
    /* private mode: it just will not be remembered */
  }
  if (on) tap();
}

/** 10 ms: felt, not heard. Called from the press handlers in ui.tsx and the tab bar. */
export function tap(ms = 10): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (!hapticsOn()) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* a phone that refuses is no reason to drop the tap */
  }
}
