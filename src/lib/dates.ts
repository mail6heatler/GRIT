import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

/** Day-keyed data uses local YYYY-MM-DD strings, never UTC instants (CLAUDE.md rule 7). */
export function localDate(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd");
}

export function todayLocal(): string {
  return localDate(new Date());
}

export function shiftDate(day: string, days: number): string {
  return localDate(addDays(parseISO(day), days));
}

/** "Thursday 10 December" */
export function longDate(day: string): string {
  return format(parseISO(day), "EEEE d MMMM");
}

/** "10 Dec" */
export function shortDate(day: string): string {
  return format(parseISO(day), "d MMM");
}

/** "today", "yesterday", "3 days ago", or a short date. */
export function relativeDay(day: string, today: string = todayLocal()): string {
  const n = differenceInCalendarDays(parseISO(today), parseISO(day));
  if (n === 0) return "today";
  if (n === 1) return "yesterday";
  if (n > 1 && n < 7) return `${n} days ago`;
  return shortDate(day);
}

/**
 * How Today greets you. Morning starts at 5 so a 2am weigh-in is not told "good morning",
 * and evening runs to 5am rather than becoming "good night", which reads as a goodbye.
 */
export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  return "Good evening";
}

/** Just the first name, for the greeting. Empty when there is nothing to use. */
export function firstName(name: string | undefined | null): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Which day of GRIT a date is, counting the day you set it up as day 1. */
export function dayNumber(createdAt: number, today: string = todayLocal()): number {
  const from = localDate(new Date(createdAt));
  return Math.max(1, differenceInCalendarDays(parseISO(today), parseISO(from)) + 1);
}

/**
 * Days logged in a row, counting back from today.
 *
 * Nothing written for today yet does **not** break the run: the day is not over, so the
 * count runs back from yesterday instead. A streak that broke two days ago is 0.
 */
export function streakOf(days: Iterable<string>, today: string = todayLocal()): number {
  const has = new Set(days);
  let day = has.has(today) ? today : shiftDate(today, -1);
  let n = 0;
  while (has.has(day)) {
    n++;
    day = shiftDate(day, -1);
  }
  return n;
}

/**
 * The quiet line under the greeting: how long you have had GRIT, and whether you are
 * keeping it fed. Never scolds — an empty day says what is missing, not that you failed.
 */
export function dayLine({ day, streak, loggedToday }: { day: number; streak: number; loggedToday: boolean }): string {
  const d = `Day ${day}`;
  if (streak >= 2) return `${d} · ${streak} days in a row`;
  if (streak === 1) return `${d} · logged ${loggedToday ? "today" : "yesterday"}`;
  if (day === 1) return `${d} · your first numbers go in today`;
  return `${d} · nothing logged yet`;
}

/**
 * A duration as "1:30" or "12:05", for the rest timer and a session's length.
 * Seconds only; nothing in GRIT runs long enough to need hours.
 */
export function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "45 min", or "1 h 20 min" once it is long enough for that to read better. */
export function minutesLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}
