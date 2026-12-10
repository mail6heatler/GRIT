import { SECTIONS, type ReleaseNotes } from "@/lib/releaseNotes";

/** New / Changed / Removed / Fixed, each with its items. `max` trims long lists. */
export function NotesList({ notes, max, invert = false }: { notes: ReleaseNotes; max?: number; invert?: boolean }) {
  return (
    <div className="mt-1 space-y-2">
      {SECTIONS.map(([key, label]) => {
        const items = notes[key] ?? [];
        if (!items.length) return null;
        const shown = max ? items.slice(0, max) : items;
        return (
          <div key={key}>
            <p className={`text-[13px] font-bold uppercase tracking-wide ${invert ? "opacity-70" : "text-mute"}`}>{label}</p>
            <ul className="list-disc pl-5 text-[15px] leading-snug">
              {shown.map((n) => (
                <li key={n}>{n}</li>
              ))}
              {shown.length < items.length && <li className="list-none opacity-70">and {items.length - shown.length} more</li>}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
