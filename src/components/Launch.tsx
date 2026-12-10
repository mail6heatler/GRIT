import { Logo } from "./Logo";

/**
 * What GRIT shows while it opens: the mark, the name, the line under it.
 *
 * It is drawn in the very first frame, in the same teal and at the same size as Android's
 * own start screen (android/app/src/main/res/drawable/splash.xml, 150dp), so the handover
 * from Android to GRIT does not flash or move. The dumbbell sits dead centre, exactly
 * where Android left it; the words are hung off it, which is why they are positioned
 * rather than stacked.
 *
 * Teal in both themes on purpose: a brand screen, not a page.
 */
export default function Launch({ fading = false }: { fading?: boolean }) {
  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[60] grid place-items-center bg-[#0f6b60] transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative">
        <Logo size={150} color="#f4f8f6" />
        <div className="absolute top-full left-1/2 mt-5 -translate-x-1/2 text-center whitespace-nowrap">
          <p className="display text-[40px] leading-none font-bold tracking-[0.18em] text-white">GRIT</p>
          <p className="mt-2.5 text-[14px] leading-none font-semibold tracking-[0.02em] text-white/65">Lift. Log. Repeat.</p>
        </div>
      </div>
    </div>
  );
}
