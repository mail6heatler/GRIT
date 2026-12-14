"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { format, parseISO } from "date-fns";
import { addMacros, dayVerdict, intakeFigure, type DayVerdict, type Macros } from "@/lib/engine";
import { shiftDate, todayLocal } from "@/lib/dates";
import type { FoodEntry, Profile, Target } from "@/lib/db";
import { amountLabel, shortName } from "@/lib/foods";
import { planFor, type PlannedMeal } from "@/lib/mealPlan";
import {
  bdWeekday,
  clockLabel,
  foodDay,
  hoursLabel,
  scheduleDay,
  weekDates,
  WEEKDAYS,
  WEEKDAYS_BN,
  type ScheduledMeal,
} from "@/lib/meals";
import {
  clearMeal,
  copyFoodDay,
  logPlannedMeal,
  mealTimesOf,
  readFoodBetween,
  readFoodDay,
  readTargets,
  targetOn,
} from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconBack, IconCheck, IconPlus, IconRepeat, IconWorkout } from "./icons";
import { OfflineChip } from "./Today";
import { Bar, Button, Card, CountUp, n0, Ring, useMinuteNow } from "./ui";

export default function Food({ profile }: { profile: Profile }) {
  const minute = useMinuteNow();
  const times = mealTimesOf(profile);
  const eatDay = foodDay(todayLocal(), minute, times);
  const { foodDate, setFoodDate, setSheet, setNote } = useUi();
  const date = foodDate ?? eatDay;
  const week = weekDates(date);
  const weekday = bdWeekday(date);

  const targets = useLiveQuery(readTargets, [], undefined);
  const entries = useLiveQuery(() => readFoodDay(date), [date], undefined);
  const weekEntries = useLiveQuery(() => readFoodBetween(week[0]!, week[6]!), [week[0]], undefined);
  const yesterdayHas = useLiveQuery(async () => (await readFoodDay(shiftDate(date, -1))).length > 0, [date], false);

  const target = targets ? targetOn(targets, date) : null;
  const plan = planFor(weekday, target);
  const training = times.trainingDays.includes(weekday);
  const sched = scheduleDay(times, training);
  const future = date > eatDay;
  const isEatDay = date === eatDay;
  const eaten = addMacros((entries ?? []).map((e) => e.macrosSnapshot));
  const bySlot = new Map<string, FoodEntry[]>();
  for (const e of entries ?? []) bySlot.set(e.slot, [...(bySlot.get(e.slot) ?? []), e]);
  const allLogged = sched.meals.every((m) => bySlot.has(m.slot));

  // Where the gym sits among the meals, and where the fast begins.
  const rows: ({ kind: "meal"; meal: ScheduledMeal } | { kind: "gym"; at: number })[] = sched.meals.map((meal) => ({ kind: "meal", meal }));
  if (sched.gymAt !== null) {
    const i = rows.findIndex((r) => r.kind === "meal" && r.meal.minute > sched.gymAt!);
    rows.splice(i < 0 ? rows.length : i, 0, { kind: "gym", at: sched.gymAt });
  }

  return (
    <div className="stagger flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <h1 className="display text-[clamp(22px,6.6vw,28px)] leading-tight font-extrabold">Food</h1>
        {!isEatDay && (
          <Button kind="ghost" onClick={() => setFoodDate(null)} className="min-h-9 px-3 text-[14px]">
            Back to today
          </Button>
        )}
      </header>
      <OfflineChip />

      <WeekStrip
        week={week}
        selected={date}
        today={eatDay}
        targets={targets ?? []}
        entries={weekEntries ?? []}
        onPick={(d) => setFoodDate(d === eatDay ? null : d)}
      />

      <Summary eaten={eaten} target={target} date={date} today={eatDay} plannedKcal={plan.total.kcal} />

      <div className="px-1">
        <h2 className="display text-[19px] leading-tight font-extrabold">
          {format(parseISO(date), "EEEE")} · {plan.title}
        </h2>
        <p className="mt-0.5 text-[14px] leading-snug text-mute">{plan.note}</p>
        <p className="mt-1.5 flex flex-wrap gap-1.5 text-[13px] font-semibold">
          <span className="rounded-full bg-card px-2.5 py-1">
            Eat {clockLabel(sched.window.from)} – {clockLabel(sched.window.until)}
          </span>
          <span className="rounded-full bg-card px-2.5 py-1">Fast {hoursLabel(sched.window.fastMinutes)}</span>
          <span className={`rounded-full px-2.5 py-1 ${training ? "bg-brand-soft text-brand-ink" : "bg-card"}`}>
            {training ? "Training day" : "Rest day"}
          </span>
        </p>
      </div>

      {sched.note && <p className="rounded-xl bg-tur-soft px-3 py-2 text-[14px] text-tur-ink">{sched.note}</p>}

      <ol className="flex flex-col gap-2.5">
        {rows.map((r) =>
          r.kind === "gym" ? (
            <li key="gym" className="flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-[14px] text-brand-ink">
              <IconWorkout className="size-4 shrink-0" />
              <span className="num shrink-0 font-bold whitespace-nowrap">{clockLabel(r.at)}</span>
              <span>Workout · {sched.gymMinutes} min · sip 500–750 ml water</span>
            </li>
          ) : (
            <MealCard
              key={r.meal.slot}
              meal={r.meal}
              planned={plan.meals[r.meal.slot]}
              logged={bySlot.get(r.meal.slot) ?? []}
              future={future}
              onAte={() => void logPlannedMeal(date, r.meal.slot, plan.meals[r.meal.slot].items)}
              onElse={() => setSheet({ kind: "add-food", date, slot: r.meal.slot })}
              onUntick={() => void clearMeal(date, r.meal.slot)}
              onEdit={(id) => setSheet({ kind: "edit-food", entryId: id })}
            />
          ),
        )}
        <li className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-[14px] text-mute">
          <span className="num shrink-0 font-bold whitespace-nowrap text-ink">{clockLabel(sched.window.until)}</span>
          <span>Fast begins: water, black coffee or plain tea until {clockLabel(sched.window.from)}.</span>
        </li>
      </ol>

      {!future && !allLogged && yesterdayHas && (
        <Button
          kind="ghost"
          onClick={async () => {
            const n = await copyFoodDay(shiftDate(date, -1), date);
            setNote(n ? `Copied ${n} ${n === 1 ? "food" : "foods"} from ${isEatDay ? "yesterday" : "the day before"}.` : "Nothing to copy: those meals are already in.");
          }}
          className="flex items-center justify-center gap-2"
        >
          <IconRepeat className="size-5" /> Copy {isEatDay ? "yesterday's" : `${WEEKDAYS[(weekday + 6) % 7]}'s`} food
        </Button>
      )}

      <WeekList week={week} today={eatDay} targets={targets ?? []} entries={weekEntries ?? []} onPick={(d) => setFoodDate(d === eatDay ? null : d)} />

      <p className="px-1 text-[13px] leading-snug text-mute">
        Food numbers are estimates, about ±20%: portions by eye and oil by the pot are never exact. The plan is sized to your daily goal,
        moving only the rice, ruti, meat, whey and oil. No fish.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- the week strip

function dayDot(v: DayVerdict | null): string {
  if (!v || v === "empty") return "bg-transparent";
  return v === "on" ? "bg-brand" : "bg-tur";
}

function verdictFor(date: string, targets: Target[], entries: FoodEntry[]): DayVerdict | null {
  const t = targetOn(targets, date);
  if (!t) return null;
  const eaten = addMacros(entries.filter((e) => e.date === date).map((e) => e.macrosSnapshot));
  return dayVerdict(eaten, t);
}

function WeekStrip({
  week,
  selected,
  today,
  targets,
  entries,
  onPick,
}: {
  week: string[];
  selected: string;
  today: string;
  targets: Target[];
  entries: FoodEntry[];
  onPick: (d: string) => void;
}) {
  const first = parseISO(week[0]!);
  const last = parseISO(week[6]!);
  const label = `${format(first, "d MMM")} – ${format(last, "d MMM")}`;
  return (
    <Card className="px-2 py-2.5">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <button type="button" onClick={() => onPick(shiftDate(week[0]!, -7))} aria-label="Week before" className="grid size-9 place-items-center rounded-full text-mute">
          <IconBack className="size-5" />
        </button>
        <p className="num text-[14px] font-bold">{label}</p>
        <button
          type="button"
          onClick={() => onPick(shiftDate(week[0]!, 7))}
          aria-label="Week after"
          className="grid size-9 place-items-center rounded-full text-mute"
        >
          <IconBack className="size-5 rotate-180" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {week.map((d, i) => {
          const on = d === selected;
          const v = d <= today ? verdictFor(d, targets, entries) : null;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              aria-pressed={on}
              aria-label={`${format(parseISO(d), "EEEE d MMMM")}${d === today ? ", today" : ""}`}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
                on ? "bg-brand text-white" : d === today ? "bg-brand-soft text-brand-ink" : "text-ink"
              }`}
            >
              <span className="text-[12px] leading-none font-bold">{WEEKDAYS[i]}</span>
              <span className={`text-[11px] leading-none ${on ? "text-white/85" : "text-mute"}`} lang="bn">
                {WEEKDAYS_BN[i]}
              </span>
              <span className="num text-[15px] leading-none font-extrabold">{format(parseISO(d), "d")}</span>
              <span className={`mt-0.5 size-1.5 rounded-full ${on && v && v !== "empty" ? "bg-white" : dayDot(v)}`} />
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- the day's numbers

function Summary({ eaten, target, date, today, plannedKcal }: { eaten: Macros; target: Target | null; date: string; today: string; plannedKcal: number }) {
  const goal = target?.kcal ?? 0;
  const left = goal - eaten.kcal;
  const fig = intakeFigure(eaten.kcal);
  const v = target ? dayVerdict(eaten, target) : null;
  const inProgress = date === today;
  const line =
    date > today
      ? `Planned: about ${n0(plannedKcal)} kcal.`
      : v === "empty"
        ? inProgress
          ? "Nothing in yet. Tick a meal when you eat it."
          : "Nothing logged for this day."
        : v === "on"
          ? "On target."
          : v === "over"
            ? `About ${n0(-left)} kcal over your goal.`
            : v === "protein-low"
              ? `Calories are in. Protein is short by ${n0(target!.proteinG - eaten.proteinG)} g.`
              : inProgress
                ? `${n0(left)} kcal to go.`
                : `About ${n0(left)} kcal under your goal.`;

  return (
    <Card>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <Ring value={eaten.kcal} max={goal || 1} size={112} stroke={10}>
          <span className="display num block text-[24px] leading-none font-extrabold tracking-tight">
            <CountUp value={Math.abs(Math.round(left))} />
          </span>
          <span className="mt-1 block text-[12px] leading-none text-mute">{left < 0 ? "kcal over" : "kcal left"}</span>
        </Ring>
        <div className="grid gap-2">
          <MacroRow name="Protein" value={eaten.proteinG} max={target?.proteinG} />
          <MacroRow name="Carbs" value={eaten.carbG} max={target?.carbG} />
          <MacroRow name="Fat" value={eaten.fatG} max={target?.fatG} />
        </div>
      </div>
      <p className="mt-2 text-[14px] font-semibold">
        {line}{" "}
        {eaten.kcal > 0 && (
          <span className="font-normal text-mute">
            Eaten about {n0(fig.value)} of {n0(goal)} kcal.
          </span>
        )}
      </p>
    </Card>
  );
}

function MacroRow({ name, value, max }: { name: string; value: number; max?: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[14px]">
        <span className="text-mute">{name}</span>
        <span className="num font-bold">
          {n0(value)} / {max ? n0(max) : "…"} g
        </span>
      </div>
      <Bar value={value} max={max ?? 1} />
    </div>
  );
}

// ---------------------------------------------------------------- one meal

function MealCard({
  meal,
  planned,
  logged,
  future,
  onAte,
  onElse,
  onUntick,
  onEdit,
}: {
  meal: ScheduledMeal;
  planned: PlannedMeal;
  logged: FoodEntry[];
  future: boolean;
  onAte: () => void;
  onElse: () => void;
  onUntick: () => void;
  onEdit: (id: string) => void;
}) {
  const done = logged.length > 0;
  const kcal = done ? logged.reduce((s, e) => s + e.macrosSnapshot.kcal, 0) : planned.macros.kcal;
  const protein = done ? logged.reduce((s, e) => s + e.macrosSnapshot.proteinG, 0) : planned.macros.proteinG;

  return (
    <li className={`rounded-2xl p-3.5 ${done ? "bg-card ring-2 ring-brand/60" : "bg-card"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 text-[14px]">
          <span className="num font-bold">{clockLabel(meal.minute)}</span> <span className="text-mute">· {meal.label}</span>
        </p>
        <p className="num shrink-0 text-[13px] text-mute">
          {done ? "" : "plan · "}
          {n0(kcal)} kcal · P {n0(protein)}
        </p>
      </div>

      {done ? (
        <>
          <p className="mt-1 flex items-center gap-1.5 font-bold text-brand-ink">
            <IconCheck className="size-4" /> Eaten
          </p>
          <ul className="mt-1.5">
            {logged.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onEdit(e.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 border-t border-line text-left active:opacity-70"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold">{shortName(e.name)}</span>
                    {e.nameBn && (
                      <span className="block truncate text-[12.5px] text-mute" lang="bn">
                        {e.nameBn}
                      </span>
                    )}
                  </span>
                  <span className="num shrink-0 text-[14px] text-mute">
                    {amountLabel(e.amount, e.unit)} · {n0(e.macrosSnapshot.kcal)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex gap-1">
            <Button kind="quiet" onClick={onElse} className="flex items-center gap-1.5 px-2">
              <IconPlus className="size-4" /> Add food
            </Button>
            <Button kind="quiet" onClick={onUntick} className="px-2 text-mute">
              Untick
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 font-bold leading-snug">{planned.dish}</p>
          <p className="mt-0.5 text-[13.5px] leading-snug text-mute">
            {planned.items.map((it) => `${shortName(it.food.name)} ${amountLabel(it.amount, it.food.unit)}`).join(" · ")}
          </p>
          {!future && (
            <div className="mt-2.5 flex gap-2">
              <Button onClick={onAte} className="flex flex-1 items-center justify-center gap-1.5">
                <IconCheck className="size-5" /> Ate this
              </Button>
              <Button kind="ghost" onClick={onElse}>
                Something else
              </Button>
            </div>
          )}
        </>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- the week list

const VERDICT_WORD: Record<DayVerdict, string> = {
  empty: "—",
  on: "On target",
  under: "Under",
  over: "Over",
  "protein-low": "Low protein",
};

function WeekList({
  week,
  today,
  targets,
  entries,
  onPick,
}: {
  week: string[];
  today: string;
  targets: Target[];
  entries: FoodEntry[];
  onPick: (d: string) => void;
}) {
  return (
    <Card>
      <p className="font-bold">This week</p>
      <ul className="mt-1">
        {week.map((d, i) => {
          const eaten = addMacros(entries.filter((e) => e.date === d).map((e) => e.macrosSnapshot));
          const t = targetOn(targets, d);
          const v = d > today ? null : t ? dayVerdict(eaten, t) : null;
          const word = d === today && v !== "on" && v !== "over" ? (eaten.kcal > 0 ? "So far" : "Today") : v ? VERDICT_WORD[v] : "";
          return (
            <li key={d}>
              <button
                type="button"
                onClick={() => onPick(d)}
                className="grid min-h-11 w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 border-t border-line text-left text-[14px] active:opacity-70"
              >
                <span className="font-bold">{WEEKDAYS[i]}</span>
                <span className="num text-mute">
                  {eaten.kcal > 0 ? `${n0(eaten.kcal)} kcal · P ${n0(eaten.proteinG)} g` : d > today ? "planned" : "nothing logged"}
                </span>
                <span className={`font-semibold ${v === "on" ? "text-brand-ink" : v && v !== "empty" ? "text-tur-ink" : "text-mute"}`}>{word}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
