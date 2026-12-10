/**
 * Light or dark, the user's choice.
 *
 * The palette in globals.css gives every colour a light and a dark value through CSS
 * `light-dark()`, which reads `color-scheme`. So picking a theme is only a matter of
 * setting `data-theme` on <html>, which pins `color-scheme`; "system" removes it and the
 * phone decides. No colour is duplicated in TypeScript.
 *
 * The choice is applied by a small script in the document head before the first paint
 * (see src/app/layout.tsx), because applying it in React would flash the wrong theme.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "grit:theme";
export const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: "system", label: "Phone" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** Page background per theme, for the browser's own chrome. Mirrors --bg in globals.css. */
export const THEME_BG: Record<"light" | "dark", string> = { light: "#f3f6f5", dark: "#0e1715" };

export function isThemeChoice(v: unknown): v is ThemeChoice {
  return v === "system" || v === "light" || v === "dark";
}

/** What a stored value means. Anything unrecognised means "follow the phone". */
export function choiceFrom(stored: string | null | undefined): ThemeChoice {
  return isThemeChoice(stored) ? stored : "system";
}

/** What to keep in storage for a choice: nothing at all for "follow the phone". */
export function storedFor(choice: ThemeChoice): string | null {
  return choice === "system" ? null : choice;
}

export function readTheme(): ThemeChoice {
  try {
    return choiceFrom(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

/** Pins <html data-theme>, or clears it so the phone decides. Also moves the theme colour. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;

  // Only one <meta name="theme-color"> can win, so a pinned theme needs its own.
  const pinned = document.getElementById("theme-color-pinned");
  if (choice === "system") {
    pinned?.remove();
    return;
  }
  const meta = (pinned as HTMLMetaElement | null) ?? document.createElement("meta");
  meta.id = "theme-color-pinned";
  meta.setAttribute("name", "theme-color");
  meta.setAttribute("content", THEME_BG[choice]);
  if (!pinned) document.head.append(meta);
}

export function setTheme(choice: ThemeChoice): void {
  try {
    const stored = storedFor(choice);
    if (stored === null) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, stored);
  } catch {
    /* private mode: it just will not be remembered */
  }
  applyTheme(choice);
}
