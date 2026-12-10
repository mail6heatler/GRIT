"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { relativeDay, todayLocal } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { deleteWeighIn, readDay, readLatestWeighIn, saveSteps, saveWeighIn } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { IconTrash } from "./icons";
import { Button, n0, NumberField, Sheet } from "./ui";

export function WeighInSheet({ date }: { date?: string }) {
  const today = todayLocal();
  const day = date ?? today;
  const { setSheet, setNote } = useUi();
  const existing = useLiveQuery(() => getDb().bodyLog.get(day), [day]);
  const latest = useLiveQuery(readLatestWeighIn, [], null);
  const [value, setValue] = useState<string | null>(null);
  const shown = value ?? (existing && !existing.deleted ? String(existing.weightKg) : latest ? String(latest.weightKg) : "");
  const kg = Number(shown);
  const valid = kg >= 30 && kg <= 250;
  const editing = !!existing && !existing.deleted;

  async function save() {
    if (!valid) return;
    const newTarget = await saveWeighIn(day, Math.round(kg * 10) / 10);
    setSheet(null);
    setNote(newTarget ? `Saved. New daily goal: ${n0(newTarget.kcal)} kcal, because your weight changed.` : "Saved.");
  }

  return (
    <Sheet title={date && date !== today ? `Weigh-in, ${relativeDay(day, today)}` : "Weigh in"} onClose={() => setSheet(null)}>
      <p className="mb-3 text-[14px] text-mute">Best in the morning, before food. One number a day.</p>
      <NumberField id="weighin" label="Weight" value={shown} onChange={setValue} suffix="kg" step={0.1} decimal autoFocus />
      {!valid && shown !== "" && <p className="mt-1 text-[13px] font-semibold text-bad">Between 30 and 250 kg.</p>}
      <div className="mt-4 flex gap-2">
        {editing && date && (
          <Button
            kind="ghost"
            onClick={async () => {
              await deleteWeighIn(day);
              setSheet(null);
              setNote("Weigh-in deleted.");
            }}
            className="flex items-center gap-1.5"
          >
            <IconTrash className="size-5" /> Delete
          </Button>
        )}
        <Button onClick={save} disabled={!valid} className="flex-1">
          Save
        </Button>
      </div>
    </Sheet>
  );
}

export function StepsSheet() {
  const today = todayLocal();
  const { setSheet, setNote } = useUi();
  const day = useLiveQuery(() => readDay(today), [today], null);
  const [value, setValue] = useState<string | null>(null);
  const shown = value ?? (typeof day?.steps === "number" ? String(day.steps) : "");
  const steps = Number(shown);
  const valid = shown !== "" && Number.isInteger(steps) && steps >= 0 && steps <= 100000;

  return (
    <Sheet title="Today's steps" onClose={() => setSheet(null)}>
      <p className="mb-3 text-[14px] text-mute">Copy the number from your phone&apos;s health app. From Step 6 GRIT reads it by itself.</p>
      <NumberField id="steps" label="Steps" value={shown} onChange={setValue} autoFocus />
      {!valid && shown !== "" && <p className="mt-1 text-[13px] font-semibold text-bad">A whole number up to 100,000.</p>}
      <Button
        onClick={async () => {
          if (!valid) return;
          const newTarget = await saveSteps(today, steps);
          setSheet(null);
          setNote(newTarget ? `Saved. New daily goal: ${n0(newTarget.kcal)} kcal, to match your usual steps.` : "Saved.");
        }}
        disabled={!valid}
        className="mt-4 w-full"
      >
        Save
      </Button>
    </Sheet>
  );
}
