import { parseISO } from "date-fns";
import { shiftDate } from "./dates";

/**
 * When the day's five meals fall: an eating window (a fast outside it), and on training
 * days a pre- and post-workout meal placed around the session. Ported from the user's own
 * meal-plan page. Scheduling, not physiology, so it lives here and not in the engine.
 *
 * Minutes count from the start of the day and may run past 1440 when the window crosses
 * midnight: a window of 1 PM to 12 AM is 780 → 1440.
 */

export type Slot = "b" | "pre" | "post" | "d" | "n";
export const SLOTS: Slot[] = ["b", "pre", "post", "d", "n"];

export interface MealTimes {
  /** "13:00": the fast ends. */
  eatFrom: string;
  /** "00:00": the last bite, and the fast begins. Earlier than eatFrom means after midnight. */
  eatUntil: string;
  /** "18:00": when training starts on a training day. */
  gymAt: string;
  gymMinutes: number;
  /** 0 = Saturday … 6 = Friday, the Bangladesh week. */
  trainingDays: number[];
}

/** The Bangladesh week runs Saturday to Friday. */
export const WEEKDAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] as const;
export const WEEKDAYS_BN = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র"] as const;

/** 0 for Saturday through 6 for Friday. */
export function bdWeekday(date: string): number {
  return (parseISO(date).getDay() + 1) % 7;
}

/** The Saturday that starts the week a date is in. */
export function weekStart(date: string): string {
  return shiftDate(date, -bdWeekday(date));
}

/** The seven dates of the week, Saturday first. */
export function weekDates(date: string): string[] {
  const sat = weekStart(date);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => shiftDate(sat, i));
}

/**
 * Training days from "how many a week", spread out so no two hard days need to sit together
 * when they do not have to. Friday is the last to be used.
 */
const SPREAD: Record<number, number[]> = {
  0: [],
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export function defaultTrainingDays(perWeek: number): number[] {
  return SPREAD[Math.max(0, Math.min(7, Math.round(perWeek)))] ?? [];
}

/** The meal-plan page's own defaults: eat 1 PM to midnight, train at 6 PM for 75 minutes. */
export function defaultMealTimes(gymDaysPerWeek: number): MealTimes {
  return { eatFrom: "13:00", eatUntil: "00:00", gymAt: "18:00", gymMinutes: 75, trainingDays: defaultTrainingDays(gymDaysPerWeek) };
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** "1:00 PM". Wraps past midnight, so 1440 is "12:00 AM". */
export function clockLabel(minute: number): string {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "11 h", "13 h 30 min". */
export function hoursLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? (h ? `${h} h ${r} min` : `${r} min`) : `${h} h`;
}

export interface Window {
  from: number;
  /** Always after `from`; past 1440 when the window crosses midnight. */
  until: number;
  fastMinutes: number;
}

export function eatingWindow(t: MealTimes): Window {
  const from = toMinutes(t.eatFrom);
  let until = toMinutes(t.eatUntil);
  if (until <= from) until += 1440;
  return { from, until, fastMinutes: 1440 - (until - from) };
}

export interface ScheduledMeal {
  slot: Slot;
  minute: number;
  label: string;
}

export interface DaySchedule {
  meals: ScheduledMeal[];
  /** Training start, on a training day. */
  gymAt: number | null;
  gymMinutes: number;
  window: Window;
  /** One plain sentence when the layout had to bend, else empty. */
  note: string;
}

const r15 = (x: number) => Math.round(x / 15) * 15;

/**
 * Place the five meals. A rest day spreads them evenly; a training day puts a meal about
 * 90 minutes before the session and one 15 minutes after it, then fits dinner in the
 * biggest gap. The closing meal is 45 minutes before the fast begins.
 */
export function scheduleDay(t: MealTimes, training: boolean): DaySchedule {
  const w = eatingWindow(t);
  const { from: ws, until: we } = w;
  const last = we - 45;
  const D = t.gymMinutes > 0 ? t.gymMinutes : 75;
  const L: Record<Slot, string> = { b: "Break-fast", pre: "Afternoon snack", post: "Evening snack", d: "Dinner", n: "Closing meal" };
  const even = (a: number, z: number): Record<Slot, number> => {
    const s = (z - a) / 4;
    return { b: a, pre: r15(a + s), post: r15(a + 2 * s), d: r15(a + 3 * s), n: z };
  };

  let T: Record<Slot, number>;
  let note = "";
  let W: number | null = null;

  if (!training) {
    T = even(ws, last);
  } else {
    W = toMinutes(t.gymAt);
    if (W < ws && W + 1440 < we) W += 1440;
    if (W < ws) {
      const s = (last - ws - 60) / 3;
      T = { post: ws, b: ws + 60, pre: r15(ws + 60 + s), d: r15(ws + 60 + 2 * s), n: last };
      L.post = "Post-workout break-fast";
      L.b = "Lunch";
      note = "You train while fasting, so the post-workout shake is what breaks your fast.";
    } else if (W + D > last - 30) {
      T = even(ws, last);
      note = "Your session ends close to the last bite. Have the closing meal right after training, or train a little earlier.";
    } else {
      L.pre = "Pre-workout";
      L.post = "Post-workout";
      const partial: Partial<Record<Slot, number>> = { b: ws, n: last, post: r15(W + D + 15) };
      const pre = W - 90;
      if (pre < ws + 90) {
        L.pre = "Afternoon snack";
        note = "Break-fast is close to training, so it doubles as your pre-workout meal.";
      } else {
        partial.pre = r15(pre);
      }
      const gap = () => {
        const a = (Object.values(partial) as number[]).sort((x, y) => x - y);
        let g: [number, number] = [a[0]!, a[1]!];
        for (let k = 1; k < a.length - 1; k++) if (a[k + 1]! - a[k]! > g[1] - g[0]) g = [a[k]!, a[k + 1]!];
        return r15((g[0] + g[1]) / 2);
      };
      partial.d = last - partial.post! >= 120 ? r15((partial.post! + last) / 2) : gap();
      if (partial.pre === undefined) partial.pre = gap();
      T = partial as Record<Slot, number>;
    }
  }

  const meals = SLOTS.map((slot) => ({ slot, minute: T[slot], label: L[slot] })).sort((a, b) => a.minute - b.minute);
  return { meals, gymAt: W, gymMinutes: D, window: w, note };
}

/**
 * Which day the food you eat now belongs to. A window that runs past midnight keeps its
 * late meals on the day they started (rule 7 is about local days, and the closing meal at
 * 12:30 AM is part of yesterday's eating).
 */
export function foodDay(today: string, minuteNow: number, t: MealTimes): string {
  const { until } = eatingWindow(t);
  return until > 1440 && minuteNow < until - 1440 ? shiftDate(today, -1) : today;
}

/**
 * The meal to offer on Today: the latest one whose time has come and is not logged yet,
 * else the next one coming. Null when every meal is in.
 */
export function mealToOffer(s: DaySchedule, minuteNow: number, logged: ReadonlySet<Slot>): ScheduledMeal | null {
  let now = minuteNow;
  if (now < s.window.from && now + 1440 <= s.window.until) now += 1440;
  const pending = s.meals.filter((m) => !logged.has(m.slot));
  if (pending.length === 0) return null;
  const due = pending.filter((m) => m.minute <= now);
  return due.length ? due[due.length - 1]! : pending[0]!;
}
