"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { relativeDay, todayLocal } from "@/lib/dates";
import { readWeighIns } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { OfflineChip } from "./Today";
import { Button, Card, CountUp } from "./ui";

export default function WeightTab() {
  const list = useLiveQuery(() => readWeighIns(60), [], []);
  const setSheet = useUi((s) => s.setSheet);
  const today = todayLocal();
  const latest = list[0];

  return (
    <div className="rise flex flex-col gap-3">
      <header className="flex items-start justify-between gap-2">
        <h1 className="display text-[clamp(22px,6.6vw,28px)] leading-tight font-extrabold">Weight</h1>
        <OfflineChip />
      </header>

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[14px] text-mute">Latest</p>
          <p className="display num text-[28px] font-extrabold leading-tight">
            {latest ? (
              <>
                <CountUp value={latest.weightKg} decimals={1} /> kg
              </>
            ) : (
              "None yet"
            )}
          </p>
          {latest && <p className="text-[13px] text-mute">{relativeDay(latest.date, today)}</p>}
        </div>
        <Button onClick={() => setSheet({ kind: "weighin" })}>Weigh in</Button>
      </Card>

      <p className="px-1 text-[14px] text-mute">
        Best in the morning, before food. From Step 4, GRIT predicts your weight from what you eat and burn, and learns from these.
      </p>

      {list.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {list.map((w, i) => {
              const prev = list[i + 1];
              const diff = prev ? w.weightKg - prev.weightKg : 0;
              return (
                <li key={w.date}>
                  <button
                    type="button"
                    onClick={() => setSheet({ kind: "weighin", date: w.date })}
                    className="flex min-h-12 w-full items-center justify-between px-3.5 text-left active:opacity-70"
                  >
                    <span className="text-[15px]">{relativeDay(w.date, today)}</span>
                    <span className="flex items-baseline gap-3">
                      {prev && (
                        <span className="num text-[13px] text-mute">
                          {diff > 0 ? "+" : diff < 0 ? "−" : "±"}
                          {Math.abs(diff).toFixed(1)}
                        </span>
                      )}
                      <b className="num w-20 text-right">{w.weightKg.toFixed(1)} kg</b>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
