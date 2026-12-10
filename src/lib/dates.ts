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
