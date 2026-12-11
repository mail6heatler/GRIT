import { describe, expect, it } from "vitest";
import { iconsFor } from "./shell";

describe("the phone's status bar icons", () => {
  it("is light over the teal launch screen, whatever the theme", () => {
    expect(iconsFor("brand", "light")).toBe("light");
    expect(iconsFor("brand", "dark")).toBe("light");
  });

  it("follows the page once the app is up", () => {
    expect(iconsFor("page", "light")).toBe("dark");
    expect(iconsFor("page", "dark")).toBe("light");
  });
});
