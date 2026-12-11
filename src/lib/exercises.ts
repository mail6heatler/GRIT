import type { ExerciseKind, Gear, Muscle, RepRange } from "./engine";

/**
 * The bundled exercise library: data, not formulas, so it lives outside the engine.
 *
 * It ships inside the app, which is the point — the gym basement has no signal, and a
 * library you cannot open is worse than no library. Cardio MET values are quoted from the
 * 2024 Adult Compendium of Physical Activities with their activity codes (EVIDENCE §3.1),
 * so every calorie this app shows can be traced to a published number.
 */

export interface Effort {
  /** What the lifter picks: "Brisk, 6.4 km/h", "Hard". */
  label: string;
  met: number;
  /** Steps a minute, where the activity is walking or running (EVIDENCE §3.5, §7.7). */
  cadenceSpm?: number;
  /** Compendium activity code, or the EVIDENCE row it came from. */
  cite: string;
}

export interface Movement {
  id: string;
  name: string;
  kind: ExerciseKind;
  primary: Muscle[];
  secondary?: Muscle[];
  /** Everything this needs. An empty list is bodyweight, so it is always available. */
  gear: Gear[];
  /** Multi-joint work: longer rest (EVIDENCE §7.3) and lower rep ranges. */
  compound?: boolean;
  /** Loaded on a bar: the plate calculator applies and the load steps by 2.5 kg. */
  barbell?: boolean;
  /** Your own weight is the load, so there is no kg to type. */
  bodyweight?: boolean;
  /** Held, not repeated: the set is counted in seconds. */
  seconds?: boolean;
  range?: RepRange;
  /** Cardio only. The first is the default. */
  efforts?: Effort[];
  /** Searchable extras: common other names. */
  also?: string[];
}

const COMPOUND: RepRange = { lo: 6, hi: 10 };
const ISOLATION: RepRange = { lo: 8, hi: 12 };
const CORE: RepRange = { lo: 10, hi: 20 };

/** Resistance work. Ordered roughly as a gym floor is walked. */
const RESISTANCE: Movement[] = [
  // ---- chest
  { id: "bench-press", name: "Barbell bench press", kind: "resistance", primary: ["chest"], secondary: ["triceps", "shoulders"], gear: ["barbell", "bench"], compound: true, barbell: true, range: COMPOUND },
  { id: "db-bench-press", name: "Dumbbell bench press", kind: "resistance", primary: ["chest"], secondary: ["triceps", "shoulders"], gear: ["dumbbells", "bench"], compound: true, range: COMPOUND },
  { id: "incline-db-press", name: "Incline dumbbell press", kind: "resistance", primary: ["chest"], secondary: ["shoulders", "triceps"], gear: ["dumbbells", "bench"], compound: true, range: COMPOUND },
  { id: "machine-chest-press", name: "Machine chest press", kind: "resistance", primary: ["chest"], secondary: ["triceps", "shoulders"], gear: ["machines"], compound: true, range: COMPOUND },
  { id: "cable-fly", name: "Cable fly", kind: "resistance", primary: ["chest"], gear: ["cables"], range: ISOLATION },
  { id: "pec-deck", name: "Pec deck", kind: "resistance", primary: ["chest"], gear: ["machines"], range: ISOLATION, also: ["machine fly"] },
  { id: "push-up", name: "Push-up", kind: "resistance", primary: ["chest"], secondary: ["triceps", "core"], gear: [], compound: true, bodyweight: true, range: { lo: 8, hi: 20 } },
  // ---- back
  { id: "lat-pulldown", name: "Lat pulldown", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: ["cables"], compound: true, range: COMPOUND },
  { id: "pull-up", name: "Pull-up", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: [], compound: true, bodyweight: true, range: { lo: 4, hi: 10 }, also: ["chin-up"] },
  { id: "barbell-row", name: "Barbell row", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: ["barbell"], compound: true, barbell: true, range: COMPOUND },
  { id: "db-row", name: "Dumbbell row", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: ["dumbbells"], compound: true, range: COMPOUND, also: ["one-arm row"] },
  { id: "seated-cable-row", name: "Seated cable row", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: ["cables"], compound: true, range: COMPOUND },
  { id: "machine-row", name: "Machine row", kind: "resistance", primary: ["back"], secondary: ["biceps"], gear: ["machines"], compound: true, range: COMPOUND },
  { id: "deadlift", name: "Deadlift", kind: "resistance", primary: ["back", "hamstrings", "glutes"], secondary: ["quads", "core"], gear: ["barbell"], compound: true, barbell: true, range: { lo: 4, hi: 8 } },
  { id: "face-pull", name: "Face pull", kind: "resistance", primary: ["shoulders"], secondary: ["back"], gear: ["cables"], range: ISOLATION },
  // ---- shoulders
  { id: "overhead-press", name: "Overhead press", kind: "resistance", primary: ["shoulders"], secondary: ["triceps"], gear: ["barbell"], compound: true, barbell: true, range: COMPOUND, also: ["military press"] },
  { id: "db-shoulder-press", name: "Dumbbell shoulder press", kind: "resistance", primary: ["shoulders"], secondary: ["triceps"], gear: ["dumbbells"], compound: true, range: COMPOUND },
  { id: "machine-shoulder-press", name: "Machine shoulder press", kind: "resistance", primary: ["shoulders"], secondary: ["triceps"], gear: ["machines"], compound: true, range: COMPOUND },
  { id: "lateral-raise", name: "Lateral raise", kind: "resistance", primary: ["shoulders"], gear: ["dumbbells"], range: { lo: 10, hi: 15 }, also: ["side raise"] },
  { id: "rear-delt-fly", name: "Rear delt fly", kind: "resistance", primary: ["shoulders"], secondary: ["back"], gear: ["dumbbells"], range: { lo: 10, hi: 15 } },
  // ---- arms
  { id: "db-curl", name: "Dumbbell curl", kind: "resistance", primary: ["biceps"], gear: ["dumbbells"], range: ISOLATION },
  { id: "barbell-curl", name: "Barbell curl", kind: "resistance", primary: ["biceps"], gear: ["barbell"], barbell: true, range: ISOLATION },
  { id: "hammer-curl", name: "Hammer curl", kind: "resistance", primary: ["biceps"], gear: ["dumbbells"], range: ISOLATION },
  { id: "cable-curl", name: "Cable curl", kind: "resistance", primary: ["biceps"], gear: ["cables"], range: ISOLATION },
  { id: "triceps-pushdown", name: "Triceps pushdown", kind: "resistance", primary: ["triceps"], gear: ["cables"], range: ISOLATION },
  { id: "overhead-triceps-ext", name: "Overhead triceps extension", kind: "resistance", primary: ["triceps"], gear: ["dumbbells"], range: ISOLATION },
  { id: "skull-crusher", name: "Skull crusher", kind: "resistance", primary: ["triceps"], gear: ["barbell", "bench"], barbell: true, range: ISOLATION },
  { id: "dip", name: "Dip", kind: "resistance", primary: ["triceps"], secondary: ["chest", "shoulders"], gear: [], compound: true, bodyweight: true, range: { lo: 5, hi: 12 } },
  // ---- legs
  { id: "back-squat", name: "Back squat", kind: "resistance", primary: ["quads"], secondary: ["glutes", "hamstrings", "core"], gear: ["barbell"], compound: true, barbell: true, range: COMPOUND },
  { id: "goblet-squat", name: "Goblet squat", kind: "resistance", primary: ["quads"], secondary: ["glutes", "core"], gear: ["dumbbells"], compound: true, range: { lo: 8, hi: 15 } },
  { id: "leg-press", name: "Leg press", kind: "resistance", primary: ["quads"], secondary: ["glutes"], gear: ["machines"], compound: true, range: { lo: 8, hi: 15 } },
  { id: "leg-extension", name: "Leg extension", kind: "resistance", primary: ["quads"], gear: ["machines"], range: { lo: 10, hi: 15 } },
  { id: "lunge", name: "Lunge", kind: "resistance", primary: ["quads"], secondary: ["glutes", "hamstrings"], gear: [], compound: true, bodyweight: true, range: { lo: 8, hi: 15 } },
  { id: "split-squat", name: "Bulgarian split squat", kind: "resistance", primary: ["quads"], secondary: ["glutes"], gear: ["dumbbells", "bench"], compound: true, range: { lo: 8, hi: 12 } },
  { id: "romanian-deadlift", name: "Romanian deadlift", kind: "resistance", primary: ["hamstrings"], secondary: ["glutes", "back"], gear: ["barbell"], compound: true, barbell: true, range: COMPOUND, also: ["RDL"] },
  { id: "db-romanian-deadlift", name: "Dumbbell Romanian deadlift", kind: "resistance", primary: ["hamstrings"], secondary: ["glutes", "back"], gear: ["dumbbells"], compound: true, range: { lo: 8, hi: 12 } },
  { id: "leg-curl", name: "Leg curl", kind: "resistance", primary: ["hamstrings"], gear: ["machines"], range: { lo: 10, hi: 15 } },
  { id: "hip-thrust", name: "Hip thrust", kind: "resistance", primary: ["glutes"], secondary: ["hamstrings"], gear: ["barbell", "bench"], compound: true, barbell: true, range: { lo: 8, hi: 12 } },
  { id: "glute-bridge", name: "Glute bridge", kind: "resistance", primary: ["glutes"], secondary: ["hamstrings"], gear: [], bodyweight: true, range: { lo: 12, hi: 20 } },
  { id: "calf-raise", name: "Standing calf raise", kind: "resistance", primary: ["calves"], gear: [], bodyweight: true, range: { lo: 12, hi: 20 } },
  { id: "machine-calf-raise", name: "Machine calf raise", kind: "resistance", primary: ["calves"], gear: ["machines"], range: { lo: 12, hi: 20 } },
  // ---- core
  { id: "plank", name: "Plank", kind: "resistance", primary: ["core"], gear: [], bodyweight: true, seconds: true, range: { lo: 30, hi: 90 } },
  { id: "crunch", name: "Crunch", kind: "resistance", primary: ["core"], gear: [], bodyweight: true, range: CORE },
  { id: "hanging-leg-raise", name: "Hanging leg raise", kind: "resistance", primary: ["core"], gear: [], bodyweight: true, range: { lo: 8, hi: 15 } },
  { id: "cable-crunch", name: "Cable crunch", kind: "resistance", primary: ["core"], gear: ["cables"], range: CORE },
];

/**
 * Other sports and cardio. Every MET is a quoted compendium value — GRIT does not invent
 * energy costs, and an activity with no published cost is left out rather than guessed at.
 * Walking and running cadences are GRIT's assumptions, recorded in EVIDENCE §7.7.
 */
const CARDIO: Movement[] = [
  {
    id: "walk", name: "Walking", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "5.6 km/h", met: 3.5, cadenceSpm: 100, cite: "EVIDENCE §3.1" },
      { label: "Brisk, 6.4 km/h", met: 5.0, cadenceSpm: 120, cite: "EVIDENCE §3.1" },
    ],
  },
  {
    id: "run", name: "Running", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "8 km/h", met: 8.3, cadenceSpm: 160, cite: "EVIDENCE §3.1" },
      { label: "Fast, 11.3 km/h", met: 11.0, cadenceSpm: 175, cite: "EVIDENCE §3.1" },
    ],
    also: ["jog"],
  },
  {
    id: "cycle-outdoor", name: "Cycling", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Easy, 16–19 km/h", met: 6.8, cite: "Compendium 01020" },
      { label: "Moderate, 19–22 km/h", met: 8.0, cite: "Compendium 01030" },
      { label: "Fast, 22–26 km/h", met: 10.0, cite: "Compendium 01040" },
    ],
    also: ["bike", "bicycle"],
  },
  {
    id: "cycle-static", name: "Exercise bike", kind: "cardio", primary: [], gear: ["machines"],
    efforts: [{ label: "Moderate, ~100 W", met: 6.8, cite: "EVIDENCE §3.1" }],
    also: ["stationary bike", "spin"],
  },
  {
    id: "treadmill-walk", name: "Treadmill walk", kind: "cardio", primary: [], gear: ["machines"],
    efforts: [
      { label: "5.6 km/h", met: 3.5, cadenceSpm: 100, cite: "EVIDENCE §3.1" },
      { label: "Brisk, 6.4 km/h", met: 5.0, cadenceSpm: 120, cite: "EVIDENCE §3.1" },
    ],
  },
  {
    id: "elliptical", name: "Elliptical", kind: "cardio", primary: [], gear: ["machines"],
    efforts: [
      { label: "Moderate", met: 5.0, cite: "Compendium 02048" },
      { label: "Hard", met: 9.0, cite: "Compendium 02049" },
    ],
    also: ["cross trainer"],
  },
  {
    id: "rowing-machine", name: "Rowing machine", kind: "cardio", primary: [], gear: ["machines"],
    efforts: [
      { label: "Moderate, under 100 W", met: 5.0, cite: "Compendium 02071" },
      { label: "Hard, 100–149 W", met: 7.5, cite: "Compendium 02072" },
    ],
    also: ["erg"],
  },
  {
    id: "stair-climber", name: "Stair climber", kind: "cardio", primary: [], gear: ["machines"],
    efforts: [{ label: "General", met: 9.3, cite: "Compendium 02065" }],
    also: ["stairmaster"],
  },
  {
    id: "skipping", name: "Skipping rope", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "General", met: 11.0, cite: "Compendium 02068" }],
    also: ["jump rope"],
  },
  {
    id: "boxing", name: "Boxing", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Punching bag", met: 5.8, cite: "Compendium 15110" },
      { label: "Sparring", met: 7.8, cite: "Compendium 15120" },
    ],
  },
  {
    id: "circuit", name: "Circuit training", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Moderate", met: 5.0, cite: "Compendium 02035" },
      { label: "Vigorous", met: 7.5, cite: "Compendium 02040" },
    ],
  },
  {
    id: "calisthenics", name: "Calisthenics", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Moderate", met: 3.8, cite: "Compendium 02022" },
      { label: "Vigorous", met: 7.5, cite: "Compendium 02020" },
    ],
    also: ["burpees", "jumping jacks"],
  },
  {
    id: "football", name: "Football", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Casual", met: 7.0, cite: "Compendium 15610" },
      { label: "Competitive", met: 9.5, cite: "Compendium 15605" },
    ],
    also: ["soccer"],
  },
  {
    id: "cricket", name: "Cricket", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "Batting, bowling, fielding", met: 4.8, cite: "Compendium 15150" }],
  },
  {
    id: "badminton", name: "Badminton", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Social", met: 5.5, cite: "Compendium 15030" },
      { label: "Competitive", met: 7.0, cite: "Compendium 15020" },
    ],
  },
  {
    id: "basketball", name: "Basketball", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "General", met: 7.5, cite: "Compendium 15055" },
      { label: "Game", met: 8.0, cite: "Compendium 15040" },
    ],
  },
  {
    id: "table-tennis", name: "Table tennis", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "General", met: 4.0, cite: "Compendium 15660" }],
    also: ["ping pong"],
  },
  {
    id: "volleyball", name: "Volleyball", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "Casual", met: 3.0, cite: "Compendium 15720" }],
  },
  {
    id: "swimming", name: "Swimming", kind: "cardio", primary: [], gear: [],
    efforts: [
      { label: "Leisurely", met: 6.0, cite: "Compendium 18310" },
      { label: "Laps, steady", met: 5.8, cite: "Compendium 18240" },
      { label: "Laps, fast", met: 9.8, cite: "Compendium 18230" },
    ],
  },
  {
    id: "yoga", name: "Yoga", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "General", met: 2.3, cite: "Compendium 02175" }],
  },
  {
    id: "stretching", name: "Stretching", kind: "cardio", primary: [], gear: [],
    efforts: [{ label: "Mild", met: 2.3, cite: "Compendium 02101" }],
  },
];

export const LIBRARY: Movement[] = [...RESISTANCE, ...CARDIO];

const BY_ID = new Map(LIBRARY.map((m) => [m.id, m]));

export function findMovement(id: string): Movement | undefined {
  return BY_ID.get(id);
}

/** The default effort for a cardio movement. */
export function defaultEffort(m: Movement): Effort | undefined {
  return m.efforts?.[0];
}

/** True when the gym the user described can do this movement. Bodyweight always can. */
export function canDo(m: Movement, have: readonly Gear[]): boolean {
  return m.gear.every((g) => have.includes(g));
}

/** Free-text search over names and the other names people use. */
export function searchLibrary(query: string, list: Movement[] = LIBRARY): Movement[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const hit = (m: Movement) =>
    m.name.toLowerCase().includes(q) || (m.also ?? []).some((a) => a.toLowerCase().includes(q));
  return list.filter(hit);
}
