"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Figure } from "@/lib/engine";
import { IconClose } from "./icons";

/** Formats a Figure. Modeled and estimated numbers say "about", so they never look like a scale reading. */
export function fmt(f: Figure, opts: { decimals?: number; unit?: boolean; about?: boolean } = {}): string {
  const d = opts.decimals ?? 0;
  const v = f.value.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const unit = opts.unit === false ? "" : ` ${f.unit}`;
  const about = opts.about !== false && f.provenance !== "measured" ? "about " : "";
  return `${about}${v}${unit}`;
}

export const n0 = (v: number) => Math.round(v).toLocaleString("en-US");

export function Card({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const cls = `rounded-2xl bg-card p-3.5 ${className}`;
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${cls} block w-full text-left transition-transform duration-100 active:scale-[0.985] active:opacity-80`}
    >
      {children}
    </button>
  ) : (
    <div className={cls}>{children}</div>
  );
}

export function Button({
  children,
  onClick,
  kind = "solid",
  disabled,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "solid" | "ghost" | "quiet";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const k =
    kind === "solid"
      ? "bg-brand text-white"
      : kind === "ghost"
        ? "border border-line bg-card text-ink"
        : "text-brand-ink";
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-xl px-4 font-bold transition-transform duration-100 active:scale-[0.96] active:opacity-80 disabled:opacity-40 ${k} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-9 rounded-full border px-3.5 text-[15px] font-semibold transition-transform duration-100 active:scale-[0.94] ${
        on ? "border-brand bg-brand text-white" : "border-line bg-card text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function Ring({ value, max, size = 124, stroke = 11, children }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(max > 0 ? Math.min(1, Math.max(0, value / max)) : 0));
    return () => cancelAnimationFrame(id);
  }, [value, max]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          className="ring-arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown)}
        />
      </svg>
      {/* Padded in past the stroke, so a four-digit number never touches the ring. */}
      <div className="absolute inset-0 grid place-content-center text-center leading-none" style={{ padding: stroke + 7 }}>
        {children}
      </div>
    </div>
  );
}

export function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  // Starts empty and fills, in step with the ring beside it, instead of appearing done.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(t);
  }, [pct]);
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-line">
      <div className="h-full rounded bg-brand transition-[width] duration-700" style={{ width: `${shown}%` }} />
    </div>
  );
}

/** A bottom sheet. Closes on the backdrop, the X, or Escape. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="sheet-in relative w-full max-w-md rounded-t-3xl bg-bg px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-3 h-1 w-10 rounded bg-line" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="display text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full text-mute">
            <IconClose className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A labelled number field with a big value. */
export function NumberField({
  label,
  value,
  onChange,
  suffix,
  step = 1,
  decimal,
  autoFocus,
  id,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  step?: number;
  decimal?: boolean;
  autoFocus?: boolean;
  id: string;
}) {
  return (
    <label htmlFor={id} className="block rounded-xl border border-line bg-card px-3 py-2">
      <span className="block text-[13px] font-semibold text-mute">{label}</span>
      <span className="flex items-baseline gap-1">
        <input
          id={id}
          type="number"
          inputMode={decimal ? "decimal" : "numeric"}
          step={step}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          className="num w-full min-w-0 bg-transparent text-lg font-bold outline-none"
        />
        {suffix && <span className="text-mute">{suffix}</span>}
      </span>
    </label>
  );
}
