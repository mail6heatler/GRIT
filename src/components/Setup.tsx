"use client";

import { useMemo, useRef, useState } from "react";
import {
  cmToFtIn,
  computeTargets,
  DEFAULT_PACE,
  forecast,
  ftInToCm,
  GAIN_SURPLUS,
  LOSS_PCT_PER_WEEK,
  PACED_GOALS,
  type DayActivity,
  type Goal,
  type Pace,
  type Sex,
} from "@/lib/engine";
import type { Equipment, Profile } from "@/lib/db";
import { saveSetup } from "@/lib/repo";
import { IconBack, IconCamera } from "./icons";
import { Button, Chip, NumberField, n0 } from "./ui";

const GOALS: [Goal, string][] = [
  ["lose", "Lose fat"],
  ["recomp", "Recomp"],
  ["gain", "Gain muscle"],
  ["maintain", "Fitness"],
];
const GOAL_NOTE: Record<Goal, string> = {
  lose: "Fat down, muscle kept.",
  recomp: "Lose fat and build muscle together. Best if you are new or have fat to lose. The scale moves slowly, so watch your waist and your lifts.",
  gain: "Grow on a small surplus.",
  maintain: "Same weight, stronger.",
};
const PACES: [Pace, string][] = [
  ["gentle", "Gentle"],
  ["steady", "Steady"],
  ["fast", "Faster"],
];
const DAYS: [DayActivity, string][] = [
  ["sitting", "Sitting"],
  ["walking", "Walking"],
  ["heavy", "Heavy work"],
];
const EQUIPMENT: [Equipment, string][] = [
  ["dumbbells", "Dumbbells"],
  ["barbell", "Barbell"],
  ["machines", "Machines"],
  ["cables", "Cables"],
  ["bench", "Bench"],
];

/** Shrinks a photo to a 256 px square JPEG data URL (about 20–40 KB) so it fits in the database. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = bad;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    c.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return c.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Avatar({ name, photo, size = 52 }: { name: string; photo?: string; size?: number }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise
    <img src={photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="display grid shrink-0 place-items-center rounded-full bg-tur font-extrabold text-[#2a1c00]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

export default function Setup({
  initial,
  initialWeightKg,
  onDone,
  onCancel,
}: {
  initial?: Profile | null;
  initialWeightKg?: number;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const ftIn = initial ? cmToFtIn(initial.heightCm) : null;
  const [name, setName] = useState(initial?.name ?? "");
  const [photo, setPhoto] = useState<string | undefined>(initial?.photo);
  const [weight, setWeight] = useState(initialWeightKg ? String(initialWeightKg) : "");
  const [useCm, setUseCm] = useState(false);
  const [ft, setFt] = useState(ftIn ? String(ftIn.ft) : "");
  const [inch, setInch] = useState(ftIn ? String(ftIn.inch) : "");
  const [cm, setCm] = useState(initial ? String(Math.round(initial.heightCm)) : "");
  const [age, setAge] = useState(initial ? String(initial.ageYears) : "");
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "male");
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? "lose");
  const [pace, setPace] = useState<Pace>(initial?.pace ?? DEFAULT_PACE);
  const [targetWeight, setTargetWeight] = useState(initial?.targetWeightKg ? String(initial.targetWeightKg) : "");
  const [day, setDay] = useState<DayActivity>(initial?.dayActivity ?? "sitting");
  const [equipment, setEquipment] = useState<Equipment[]>(initial?.equipment ?? ["dumbbells"]);
  const [gymDays, setGymDays] = useState(initial?.gymDaysPerWeek ?? 3);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const heightCm = useCm ? Number(cm) : ftInToCm(Number(ft), Number(inch || 0));
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Type your name.";
  if (!(Number(weight) >= 30 && Number(weight) <= 250)) errors.weight = "Weight between 30 and 250 kg.";
  if (!(heightCm >= 120 && heightCm <= 230)) errors.height = useCm ? "Height between 120 and 230 cm." : "Height between 4 ft and 7 ft 6 in.";
  if (!(Number(age) >= 18 && Number(age) <= 90)) errors.age = "GRIT is made for adults: age 18 to 90.";
  const ok = Object.keys(errors).length === 0;
  const paced = PACED_GOALS.includes(goal);
  const targetKg = Number(targetWeight);
  const hasTarget = paced && targetWeight !== "" && targetKg >= 30 && targetKg <= 250;

  /** The plan, recomputed on every tap. Pure engine, so it costs nothing to run here. */
  const plan = useMemo(() => {
    if (!ok) return null;
    const t = computeTargets({
      sex,
      kg: Number(weight),
      cm: heightCm,
      age: Math.round(Number(age)),
      goal,
      pace,
      dayActivity: day,
      gymDaysPerWeek: gymDays,
    });
    const f = hasTarget ? forecast({ startKg: Number(weight), targetKg, dailyKcalDelta: t.dailyKcalDelta }) : null;
    return { t, f };
  }, [ok, sex, weight, heightCm, age, goal, pace, day, gymDays, hasTarget, targetKg]);

  const paceHint = (p: Pace) =>
    goal === "lose"
      ? `${(((LOSS_PCT_PER_WEEK[p] / 100) * Number(weight)) || 0).toFixed(1)} kg/wk`
      : `+${Math.round(GAIN_SURPLUS[p] * 100)}%`;

  async function save() {
    setTried(true);
    if (!ok || saving) return;
    setSaving(true);
    try {
      await saveSetup({
        name,
        photo,
        sex,
        ageYears: Math.round(Number(age)),
        heightCm: Math.round(heightCm * 10) / 10,
        weightKg: Math.round(Number(weight) * 10) / 10,
        goal,
        pace,
        targetWeightKg: hasTarget ? Math.round(targetKg * 10) / 10 : undefined,
        dayActivity: day,
        equipment,
        gymDaysPerWeek: gymDays,
      });
      onDone();
    } finally {
      setSaving(false);
    }
  }

  const err = (k: string) => tried && errors[k] && <p className="mt-1 text-[13px] font-semibold text-bad">{errors[k]}</p>;

  return (
    <div className="rise mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
      <div className="flex items-center gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} aria-label="Back" className="-ml-2 grid size-11 place-items-center rounded-full">
            <IconBack className="size-6" />
          </button>
        )}
        <div>
          <h1 className="display text-2xl font-extrabold">{initial ? "Edit setup" : "Set up GRIT"}</h1>
          <p className="text-[15px] text-mute">{initial ? "Change anything, then save." : "One time. Change any of it later."}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-brand p-3.5 text-white" aria-live="polite">
        <p className="text-[13px] font-semibold text-white/75">Your plan, updating as you tap</p>
        {plan ? (
          <>
            <p className="num display text-[30px] leading-tight font-extrabold">
              {n0(plan.t.kcal.value)} <span className="text-base font-bold">kcal a day</span>
            </p>
            <p className="text-[14px] text-white/85">
              protein {plan.t.proteinG.value} g · fat {plan.t.fatG.value} g · carbs {plan.t.carbG.value} g
            </p>
            {plan.t.flags.includes("kcal-floor") && (
              <p className="mt-1.5 text-[13.5px] leading-snug text-tur">
                That pace would take you under your safe minimum, so GRIT holds you here.
              </p>
            )}
            {plan.f && <p className="mt-1.5 text-[13.5px] leading-snug text-white/85">{plan.f.summary}</p>}
          </>
        ) : (
          <p className="text-[15px] text-white/85">Fill in your weight, height and age and it appears here.</p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} className="relative" aria-label="Add a photo">
          <Avatar name={name || "?"} photo={photo} size={64} />
          <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-bg bg-brand text-white">
            <IconCamera className="size-4" />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setPhoto(await shrinkPhoto(f));
          }}
        />
        <label className="block flex-1 rounded-xl border border-line bg-card px-3 py-2">
          <span className="block text-[13px] font-semibold text-mute">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" className="w-full bg-transparent text-lg font-bold outline-none" />
        </label>
      </div>
      {err("name")}

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <NumberField id="weight" label="Weight" value={weight} onChange={setWeight} suffix="kg" step={0.1} decimal />
          {err("weight")}
        </div>
        <div>
          {useCm ? (
            <NumberField id="cm" label="Height" value={cm} onChange={setCm} suffix="cm" />
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <NumberField id="ft" label="Height" value={ft} onChange={setFt} suffix="ft" />
              <NumberField id="in" label="&nbsp;" value={inch} onChange={setInch} suffix="in" />
            </div>
          )}
          <button
            type="button"
            className="mt-1 min-h-8 text-[13px] font-bold text-brand-ink"
            onClick={() => {
              if (useCm && Number(cm)) {
                const f = cmToFtIn(Number(cm));
                setFt(String(f.ft));
                setInch(String(f.inch));
              } else if (!useCm && Number(ft)) setCm(String(Math.round(heightCm)));
              setUseCm(!useCm);
            }}
          >
            {useCm ? "Use feet and inches" : "Use cm"}
          </button>
          {err("height")}
        </div>
        <div>
          <NumberField id="age" label="Age" value={age} onChange={setAge} />
          {err("age")}
        </div>
        <div className="rounded-xl border border-line bg-card px-3 py-2">
          <span className="block text-[13px] font-semibold text-mute">Gender</span>
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-bg p-0.5" role="radiogroup" aria-label="Gender">
            {(["male", "female"] as Sex[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={sex === s}
                onClick={() => setSex(s)}
                className={`min-h-8 rounded-md text-[14px] font-bold ${sex === s ? "bg-brand text-white" : "text-ink"}`}
              >
                {s === "male" ? "Male" : "Female"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <Group label="Goal">
          {GOALS.map(([k, l]) => (
            <Chip key={k} on={goal === k} onClick={() => setGoal(k)}>
              {l}
            </Chip>
          ))}
        </Group>
        <p className="mt-1.5 text-[14px] leading-snug text-mute">{GOAL_NOTE[goal]}</p>
      </div>

      {paced && (
        <>
          <Group label={goal === "lose" ? "How fast" : "How hard"}>
            {PACES.map(([k, l]) => (
              <Chip key={k} on={pace === k} onClick={() => setPace(k)}>
                {l} · {paceHint(k)}
              </Chip>
            ))}
          </Group>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <NumberField
                id="target"
                label={`Target weight (optional)`}
                value={targetWeight}
                onChange={setTargetWeight}
                suffix="kg"
                step={0.5}
                decimal
              />
            </div>
            {targetWeight !== "" && (
              <Button kind="ghost" onClick={() => setTargetWeight("")}>
                Not sure
              </Button>
            )}
          </div>
        </>
      )}
      <Group label="Most of my day">
        {DAYS.map(([k, l]) => (
          <Chip key={k} on={day === k} onClick={() => setDay(k)}>
            {l}
          </Chip>
        ))}
      </Group>
      <Group label="My gym has">
        {EQUIPMENT.map(([k, l]) => (
          <Chip
            key={k}
            on={equipment.includes(k)}
            onClick={() => setEquipment(equipment.includes(k) ? equipment.filter((e) => e !== k) : [...equipment, k])}
          >
            {l}
          </Chip>
        ))}
      </Group>

      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold text-mute">Gym days a week</span>
        <span className="flex items-center gap-3">
          <Step label="Fewer gym days" onClick={() => setGymDays(Math.max(0, gymDays - 1))}>
            −
          </Step>
          <b className="num w-4 text-center text-lg">{gymDays}</b>
          <Step label="More gym days" onClick={() => setGymDays(Math.min(7, gymDays + 1))}>
            +
          </Step>
        </span>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-bg from-70% to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          <Button onClick={save} disabled={saving} className="w-full">
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1.5 block text-[15px] font-semibold text-mute">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Step({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid size-11 place-items-center rounded-full border border-line bg-card text-xl font-bold">
      {children}
    </button>
  );
}
