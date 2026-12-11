import type { SVGProps } from "react";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

type P = SVGProps<SVGSVGElement>;

export const IconChevron = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 9.5l6 6 6-6" />
  </svg>
);
export const IconToday = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
export const IconWorkout = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />
  </svg>
);
export const IconFood = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" />
    <path d="M9 8c0-1.6 1.6-1.6 1.6-3.2M13.4 8c0-1.6 1.6-1.6 1.6-3.2" />
  </svg>
);
export const IconWeight = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M8.5 10a5 5 0 0 1 7 0M12 10l1.6-2" />
  </svg>
);
export const IconProgress = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 19.5h17M5.5 15l4-4.5 3.5 3 6-6.5" />
  </svg>
);
export const IconCamera = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const IconCheck = (p: P) => (
  <svg {...base} strokeWidth={2.4} {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const IconClose = (p: P) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const IconBack = (p: P) => (
  <svg {...base} strokeWidth={2} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const IconCloud = (p: P) => (
  <svg {...base} {...p}>
    <path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z" />
  </svg>
);
export const IconWifiOff = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4-2.3M14.5 10.3a10 10 0 0 1 4.5 2.2M2 9a15 15 0 0 1 3.6-2.4M12 20h.01" />
  </svg>
);
export const IconSteps = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 3.5c1.7 0 2.5 2 2.5 4.5S9.5 12 8 12s-2.5-1.5-2.5-4S6.3 3.5 8 3.5zM6 14.5h4l-.5 3a2 2 0 0 1-3 0zM16 8c1.7 0 2.5 2 2.5 4.5s-1 4-2.5 4-2.5-1.5-2.5-4S14.3 8 16 8zM14 19h4" />
  </svg>
);
export const IconTrash = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);
export const IconPlus = (p: P) => (
  <svg {...base} strokeWidth={2.2} {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </svg>
);
export const IconTimer = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 10v3.5l2.5 1.5M9.5 3h5" />
  </svg>
);
export const IconFlag = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 21V4M6 4.5h11l-2 4 2 4H6" />
  </svg>
);
export const IconRepeat = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 8.5A4.5 4.5 0 0 1 8.5 4H18l-2.5-2.5M20 15.5A4.5 4.5 0 0 1 15.5 20H6l2.5 2.5" />
  </svg>
);
export const IconSearch = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L21 21" />
  </svg>
);
