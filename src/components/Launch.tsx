import { Logo } from "./Logo";

/**
 * What GRIT shows while it opens: the mark, the name, the line under it.
 *
 * The dumbbell is drawn in the very first frame, in the same teal and at the same size as
 * Android's own start screen (android/app/src/main/res/drawable/splash.xml, 150dp), so the
 * handover from Android to GRIT does not flash or move. Android's screen has no words, so
 * GRIT's arrive after it: the name, then "Lift. Log. Repeat." a word at a time, then a
 * hairline filling across the hold. Nothing above the words ever moves, and the late
 * arrival also hides the display font swapping in.
 *
 * The logo stays at exactly 150px — it has to match Android — but the words are sized in
 * vw and may wrap, so a narrow phone cannot cut them off.
 *
 * Teal in both themes on purpose: a brand screen, not a page.
 */
export default function Launch({ fading = false }: { fading?: boolean }) {
  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[60] grid place-items-center bg-[#0f6b60] transition-opacity duration-[450ms] ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative">
        <Logo size={150} color="#f4f8f6" />
        <div className="absolute top-full left-1/2 mt-5 w-[min(86vw,22rem)] -translate-x-1/2 text-center">
          <p
            className="fade-up display text-[clamp(30px,10.5vw,40px)] leading-none font-bold tracking-[0.18em] text-white"
            style={{ animationDelay: "0.12s" }}
          >
            GRIT
          </p>
          <p className="mt-2.5 flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-1 text-[clamp(12px,3.7vw,14px)] leading-none font-semibold tracking-[0.02em] text-white/65">
            {["Lift.", "Log.", "Repeat."].map((word, i) => (
              <span key={word} className="fade-up" style={{ animationDelay: `${0.5 + i * 0.16}s` }}>
                {word}
              </span>
            ))}
          </p>
          {/* Fills while the screen is held, so the pause reads as on purpose. */}
          <span className="mx-auto mt-5 block h-[1.5px] w-24 overflow-hidden rounded bg-white/15">
            <span className="line-fill block h-full w-full rounded bg-white/55" style={{ animationDelay: "0.9s" }} />
          </span>
        </div>
      </div>
    </div>
  );
}
