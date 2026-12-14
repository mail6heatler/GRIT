import type { ReactNode } from "react";
import { OfflineChip } from "./Today";

/**
 * A tab whose screen is not here yet: built in a later step, or (`soon`) parked for now
 * with its data kept.
 */
export default function Placeholder({
  title,
  step,
  soon,
  children,
  icon,
}: {
  title: string;
  step?: number;
  soon?: boolean;
  children: ReactNode;
  icon: ReactNode;
}) {
  return (
    <div className="rise flex flex-col gap-3">
      <header className="flex items-center justify-between">
        <h1 className="display text-[clamp(22px,6.6vw,28px)] leading-tight font-extrabold">{title}</h1>
        <OfflineChip />
      </header>
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink [&>svg]:size-7">{icon}</span>
        <p className="display text-lg font-extrabold">{soon ? "Coming soon" : `Coming in Step ${step}`}</p>
        <p className="max-w-xs text-[15px] text-mute">{children}</p>
      </div>
    </div>
  );
}
