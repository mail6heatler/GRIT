import { describe, expect, it } from "vitest";
import { MUSCLES, netMetKcal, type Gear, type Muscle } from "./engine";
import { canDo, defaultEffort, findMovement, LIBRARY, searchLibrary } from "./exercises";

const GEAR: Gear[] = ["bodyweight", "dumbbells", "barbell", "machines", "cables", "bench"];

describe("the bundled exercise library", () => {
  it("has no duplicate ids", () => {
    const ids = LIBRARY.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names every movement", () => {
    for (const m of LIBRARY) expect(m.name.length).toBeGreaterThan(2);
  });

  it("asks only for equipment the setup screen offers", () => {
    for (const m of LIBRARY) {
      for (const g of m.gear) expect(GEAR).toContain(g);
    }
  });

  it("gives every resistance movement a muscle and a rep range", () => {
    for (const m of LIBRARY.filter((x) => x.kind === "resistance")) {
      expect(m.primary.length, m.name).toBeGreaterThan(0);
      for (const p of m.primary) expect(MUSCLES).toContain(p);
      for (const p of m.secondary ?? []) expect(MUSCLES).toContain(p);
      expect(m.range, m.name).toBeDefined();
      expect(m.range!.lo).toBeGreaterThan(0);
      expect(m.range!.hi).toBeGreaterThanOrEqual(m.range!.lo);
    }
  });

  it("never lists a muscle as both the target and a helper", () => {
    for (const m of LIBRARY) {
      for (const p of m.primary) expect(m.secondary ?? [], m.name).not.toContain(p);
    }
  });

  it("covers every muscle GRIT counts volume for", () => {
    const covered = new Set<Muscle>();
    for (const m of LIBRARY) for (const p of m.primary) covered.add(p);
    for (const muscle of MUSCLES) expect([...covered], muscle).toContain(muscle);
  });

  it("can train every muscle with no equipment at all", () => {
    // A gym day missed is not a week lost: the library must work in a bedroom too.
    const bodyweight = LIBRARY.filter((m) => m.gear.length === 0 && m.kind === "resistance");
    const covered = new Set<Muscle>();
    for (const m of bodyweight) for (const p of m.primary) covered.add(p);
    for (const muscle of ["chest", "back", "quads", "glutes", "core", "calves"] as Muscle[]) {
      expect([...covered], muscle).toContain(muscle);
    }
  });

  it("prices every cardio activity from a cited MET above resting", () => {
    for (const m of LIBRARY.filter((x) => x.kind === "cardio")) {
      expect(m.efforts, m.name).toBeDefined();
      expect(m.efforts!.length).toBeGreaterThan(0);
      for (const e of m.efforts!) {
        // Below 1 MET the net formula pays nothing, so the entry would be a lie.
        expect(e.met, `${m.name} / ${e.label}`).toBeGreaterThan(1);
        expect(e.cite, `${m.name} / ${e.label}`).toMatch(/^(Compendium \d{5}|EVIDENCE §[\d.]+)$/);
        expect(e.label.length).toBeGreaterThan(0);
      }
    }
  });

  it("gives a cadence only to walking and running, which is what steps measure", () => {
    for (const m of LIBRARY) {
      for (const e of m.efforts ?? []) {
        if (e.cadenceSpm === undefined) continue;
        expect(["walk", "run", "treadmill-walk"], m.id).toContain(m.id);
        expect(e.cadenceSpm).toBeGreaterThan(50);
        expect(e.cadenceSpm).toBeLessThan(220);
      }
    }
  });

  it("gives no resistance movement a MET of its own: the session is priced as a whole", () => {
    for (const m of LIBRARY.filter((x) => x.kind === "resistance")) {
      expect(m.efforts, m.name).toBeUndefined();
    }
  });

  it("prices a 30-minute run at a believable net cost", () => {
    const run = findMovement("run")!;
    const kcal = netMetKcal(defaultEffort(run)!.met, 78, 30).value;
    // (8.3 − 1) × 3.5 × 78 / 200 × 30 = 298.9
    expect(kcal).toBeCloseTo(298.935, 2);
  });

  it("finds a movement by id, and nothing for a made-up one", () => {
    expect(findMovement("bench-press")?.name).toBe("Barbell bench press");
    expect(findMovement("nope")).toBeUndefined();
  });

  it("only offers what the gym has, and bodyweight always", () => {
    const bench = findMovement("bench-press")!;
    expect(canDo(bench, ["barbell", "bench"])).toBe(true);
    expect(canDo(bench, ["barbell"])).toBe(false);
    expect(canDo(findMovement("push-up")!, [])).toBe(true);
  });

  it("searches the other names people use", () => {
    expect(searchLibrary("rdl").map((m) => m.id)).toContain("romanian-deadlift");
    expect(searchLibrary("soccer").map((m) => m.id)).toContain("football");
    expect(searchLibrary("ping pong").map((m) => m.id)).toContain("table-tennis");
    expect(searchLibrary("chin").map((m) => m.id)).toContain("pull-up");
    expect(searchLibrary("")).toHaveLength(LIBRARY.length);
    expect(searchLibrary("xyzzy")).toHaveLength(0);
  });

  it("is big enough to be useful and small enough to bundle", () => {
    expect(LIBRARY.filter((m) => m.kind === "resistance").length).toBeGreaterThanOrEqual(40);
    expect(LIBRARY.filter((m) => m.kind === "cardio").length).toBeGreaterThanOrEqual(15);
    expect(JSON.stringify(LIBRARY).length).toBeLessThan(40_000);
  });
});
