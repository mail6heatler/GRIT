/**
 * The GRIT mark: one loaded dumbbell, straight on. The same artwork the launcher
 * icon is drawn from — change `scripts/make-icons.mjs` alongside this.
 */
export function Logo({ size = 40, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden fill="none">
      <rect x="22" y="46" width="56" height="8" rx="4" fill={color} />
      <g fill="#f2b134">
        <rect x="14" y="28" width="11" height="44" rx="3.5" />
        <rect x="26" y="34" width="11" height="32" rx="3.5" />
        <rect x="63" y="34" width="11" height="32" rx="3.5" />
        <rect x="75" y="28" width="11" height="44" rx="3.5" />
      </g>
    </svg>
  );
}
