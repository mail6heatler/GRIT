/** The GRIT mark: a ring and a barbell bar make a G, with a turmeric hub. */
export function Logo({ size = 40, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden fill="none">
      <path d="M48.09 18.5A21 21 0 1 0 53 32" stroke={color} strokeWidth={8.5} strokeLinecap="round" />
      <path d="M53 32H32" stroke={color} strokeWidth={8.5} strokeLinecap="round" />
      <circle cx="32" cy="32" r="5.2" fill="#f2b134" />
    </svg>
  );
}
