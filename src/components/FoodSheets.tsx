"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { macrosFor, rescaleMacros, roundToStep, type Macros } from "@/lib/engine";
import { shiftDate, todayLocal } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { amountLabel, findFood, FOODS, GROUP_LABEL, searchFoods, shortName, type Food, type FoodGroup } from "@/lib/foods";
import { clockLabel, scheduleDay, toMinutes, WEEKDAYS, type MealTimes } from "@/lib/meals";
import { addFoodEntry, deleteFoodEntry, mealTimesOf, readFoodBetween, readProfile, saveMealTimes, setEntryAmount } from "@/lib/repo";
import { useUi } from "@/lib/store";
import type { Slot } from "@/lib/meals";
import { IconBack, IconSearch, IconTrash } from "./icons";
import { Button, Chip, n0, Sheet } from "./ui";

/** Foods logged in the last two weeks, most-used first: after a fortnight, these are most of what you eat. */
async function readRecentFoodIds(): Promise<string[]> {
  const today = todayLocal();
  const rows = await readFoodBetween(shiftDate(today, -14), today);
  const count = new Map<string, number>();
  for (const r of rows) count.set(r.foodId, (count.get(r.foodId) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

function MacroLine({ m }: { m: Macros }) {
  return (
    <p className="num text-[14px] text-mute">
      about {n0(m.kcal)} kcal · protein {n0(m.proteinG)} g · carbs {n0(m.carbG)} g · fat {n0(m.fatG)} g
    </p>
  );
}

/** − amount + : moves in the food's own step (10 g of rice, half a ruti, one egg). */
function AmountStepper({ value, step, unit, onChange }: { value: number; step: number; unit: string; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(value);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setText(null);
          onChange(Math.max(step, roundToStep(value - step, step)));
        }}
        aria-label="Less"
        className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-card text-2xl font-bold active:scale-95"
      >
        −
      </button>
      <label className="flex min-w-0 flex-1 items-baseline gap-1 rounded-xl border border-line bg-card px-3 py-2">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          value={shown}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (v > 0) onChange(v);
          }}
          onBlur={() => setText(null)}
          aria-label="Amount"
          className="num w-full min-w-0 bg-transparent text-center text-xl font-bold outline-none"
        />
        <span className="text-mute">{unit}</span>
      </label>
      <button
        type="button"
        onClick={() => {
          setText(null);
          onChange(roundToStep(value + step, step));
        }}
        aria-label="More"
        className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-card text-2xl font-bold active:scale-95"
      >
        +
      </button>
    </div>
  );
}

export function AddFoodSheet({ date, slot }: { date: string; slot: Slot }) {
  const { setSheet } = useUi();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<FoodGroup | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [amount, setAmount] = useState(0);
  const recent = useLiveQuery(readRecentFoodIds, [], undefined);

  const list = useMemo(() => {
    let out = group ? FOODS.filter((f) => f.group === group) : FOODS;
    out = searchFoods(q, out);
    const rank = new Map((recent ?? []).map((id, i) => [id, i]));
    return [...out].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
  }, [q, group, recent]);

  if (picked) {
    return (
      <Sheet title={shortName(picked.name)} onClose={() => setSheet(null)}>
        <button type="button" onClick={() => setPicked(null)} className="mb-2 flex min-h-9 items-center gap-1 text-[14px] font-bold text-brand-ink">
          <IconBack className="size-4" /> All foods
        </button>
        <p className="text-[15px]">{picked.name}</p>
        <p className="mb-3 text-[13px] text-mute" lang="bn">
          {picked.bn}
        </p>
        <AmountStepper value={amount} step={picked.step} unit={picked.unit} onChange={setAmount} />
        <div className="mt-2">
          <MacroLine m={macrosFor(picked, amount)} />
        </div>
        <Button
          onClick={async () => {
            await addFoodEntry(date, slot, picked.id, amount);
            setSheet(null);
          }}
          disabled={!(amount > 0)}
          className="mt-4 w-full"
        >
          Add to this meal
        </Button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Add food" onClose={() => setSheet(null)}>
      <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
        <IconSearch className="size-4 shrink-0 text-mute" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="bhaat, deem, ডাল, chicken…"
          aria-label="Search foods"
          className="w-full min-w-0 bg-transparent text-[16px] outline-none"
        />
      </label>
      <div className="mt-2 -mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
        <Chip on={group === null} onClick={() => setGroup(null)}>
          All
        </Chip>
        {(Object.keys(GROUP_LABEL) as FoodGroup[]).map((g) => (
          <Chip key={g} on={group === g} onClick={() => setGroup(group === g ? null : g)}>
            {GROUP_LABEL[g]}
          </Chip>
        ))}
      </div>
      <ul className="mt-2 max-h-[46vh] overflow-y-auto">
        {list.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => {
                setPicked(f);
                setAmount(f.usual);
              }}
              className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line px-1 text-left active:opacity-70"
            >
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{f.name}</span>
                <span className="block truncate text-[12.5px] text-mute" lang="bn">
                  {f.bn}
                </span>
              </span>
              <span className="num shrink-0 text-[12.5px] text-mute">
                {amountLabel(f.usual, f.unit)} · {n0(macrosFor(f, f.usual).kcal)}
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-6 text-center text-[14px] text-mute">Nothing by that name in the food table yet.</li>}
      </ul>
    </Sheet>
  );
}

export function EditFoodSheet({ entryId }: { entryId: string }) {
  const { setSheet } = useUi();
  const entry = useLiveQuery(() => getDb().foodEntries.get(entryId), [entryId]);
  const [amount, setAmount] = useState<number | null>(null);
  if (!entry) return null;
  const a = amount ?? entry.amount;
  const step = findFood(entry.foodId)?.step ?? 1;

  return (
    <Sheet title={shortName(entry.name)} onClose={() => setSheet(null)}>
      {entry.nameBn && (
        <p className="-mt-2 mb-3 text-[13px] text-mute" lang="bn">
          {entry.nameBn}
        </p>
      )}
      <AmountStepper value={a} step={step} unit={entry.unit} onChange={setAmount} />
      <div className="mt-2">
        <MacroLine m={rescaleMacros(entry.macrosSnapshot, entry.amount, a)} />
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          kind="ghost"
          onClick={async () => {
            await deleteFoodEntry(entry.id);
            setSheet(null);
          }}
          className="flex items-center gap-1.5"
        >
          <IconTrash className="size-5" /> Remove
        </Button>
        <Button
          onClick={async () => {
            if (a !== entry.amount) await setEntryAmount(entry.id, a);
            setSheet(null);
          }}
          disabled={!(a > 0)}
          className="flex-1"
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}

const SESSION_MINUTES = [45, 60, 75, 90, 120];

export function MealTimesSheet() {
  const { setSheet, setNote } = useUi();
  const profile = useLiveQuery(readProfile, [], null);
  const [draft, setDraft] = useState<MealTimes | null>(null);
  if (!profile) return null;
  const t = draft ?? mealTimesOf(profile);
  const set = (p: Partial<MealTimes>) => setDraft({ ...t, ...p });
  const sameTime = toMinutes(t.eatFrom) === toMinutes(t.eatUntil);
  const preview = scheduleDay(t, true);

  return (
    <Sheet title="Meal times" onClose={() => setSheet(null)}>
      <div className="max-h-[62vh] overflow-y-auto">
        <div className="grid grid-cols-2 gap-2">
          <TimeField label="First meal (fast ends)" value={t.eatFrom} onChange={(v) => set({ eatFrom: v })} />
          <TimeField label="Last bite (fast starts)" value={t.eatUntil} onChange={(v) => set({ eatUntil: v })} />
        </div>
        {sameTime && <p className="mt-1 text-[13px] font-semibold text-bad">The fast has to end and start at different times.</p>}

        <p className="mt-4 text-[14px] font-bold">Training days</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d, i) => (
            <Chip
              key={d}
              on={t.trainingDays.includes(i)}
              onClick={() => set({ trainingDays: t.trainingDays.includes(i) ? t.trainingDays.filter((x) => x !== i) : [...t.trainingDays, i].sort() })}
            >
              {d}
            </Chip>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <TimeField label="Training starts" value={t.gymAt} onChange={(v) => set({ gymAt: v })} />
        </div>
        <p className="mt-3 text-[14px] font-bold">Session length</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {SESSION_MINUTES.map((m) => (
            <Chip key={m} on={t.gymMinutes === m} onClick={() => set({ gymMinutes: m })}>
              {m} min
            </Chip>
          ))}
        </div>

        <p className="mt-4 text-[13px] leading-snug text-mute">
          On a training day: {preview.meals.map((m) => `${clockLabel(m.minute)} ${m.label.toLowerCase()}`).join(" · ")}.
        </p>
      </div>
      <Button
        onClick={async () => {
          await saveMealTimes(t);
          setSheet(null);
          setNote("Saved. Your meals have moved to the new times.");
        }}
        disabled={sameTime}
        className="mt-4 w-full"
      >
        Save
      </Button>
    </Sheet>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block rounded-xl border border-line bg-card px-3 py-2">
      <span className="block text-[12.5px] font-semibold text-mute">{label}</span>
      <input type="time" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="num w-full bg-transparent text-lg font-bold outline-none" />
    </label>
  );
}
