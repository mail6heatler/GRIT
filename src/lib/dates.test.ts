import { describe, expect, it } from "vitest";
import { firstName, greeting } from "./dates";

const at = (h: number) => new Date(2026, 11, 10, h, 30);

describe("the Today greeting", () => {
  it("runs morning, afternoon, evening through the day", () => {
    expect(greeting(at(7))).toBe("Good morning");
    expect(greeting(at(13))).toBe("Good afternoon");
    expect(greeting(at(19))).toBe("Good evening");
  });

  it("does not say good morning in the middle of the night", () => {
    expect(greeting(at(2))).toBe("Good evening");
    expect(greeting(at(4))).toBe("Good evening");
    expect(greeting(at(5))).toBe("Good morning");
  });

  it("changes exactly on the hour boundaries", () => {
    expect(greeting(new Date(2026, 11, 10, 11, 59))).toBe("Good morning");
    expect(greeting(new Date(2026, 11, 10, 12, 0))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 10, 16, 59))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 10, 17, 0))).toBe("Good evening");
  });

  it("covers every hour with one of the three", () => {
    for (let h = 0; h < 24; h++) expect(greeting(at(h))).toMatch(/^Good (morning|afternoon|evening)$/);
  });
});

describe("the name in the greeting", () => {
  it("takes the first name only", () => {
    expect(firstName("Rafi Ahmed")).toBe("Rafi");
    expect(firstName("Rafi")).toBe("Rafi");
  });

  it("copes with spacing and with no name at all", () => {
    expect(firstName("  Rafi   Ahmed ")).toBe("Rafi");
    expect(firstName("")).toBe("");
    expect(firstName(undefined)).toBe("");
    expect(firstName(null)).toBe("");
  });
});
