"use client";

import { tap } from "@/lib/haptics";
import { useUi, type Tab } from "@/lib/store";
import { IconFood, IconProgress, IconToday, IconWeight, IconWorkout } from "./icons";
import { Logo } from "./Logo";

const TABS: { id: Tab; label: string; Icon: typeof IconToday }[] = [
  { id: "today", label: "Today", Icon: IconToday },
  { id: "workout", label: "Workout", Icon: IconWorkout },
  { id: "food", label: "Food", Icon: IconFood },
  { id: "weight", label: "Weight", Icon: IconWeight },
  { id: "progress", label: "Progress", Icon: IconProgress },
];

/** Bottom bar on the phone; a left rail on a PC screen. */
export default function TabBar() {
  const { tab, setTab } = useUi();
  return (
    <nav
      aria-label="Screens"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:left-0 md:w-24 md:border-t-0 md:border-r md:pb-0"
    >
      <div className="hidden justify-center py-5 text-brand-ink md:flex">
        <Logo size={40} />
      </div>
      <ul className="grid h-16 grid-cols-5 md:h-auto md:grid-cols-1 md:gap-1">
        {TABS.map(({ id, label, Icon }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => {
                if (id !== tab) tap();
                setTab(id);
              }}
              aria-current={tab === id ? "page" : undefined}
              className={`flex h-full w-full flex-col items-center justify-center gap-0.5 text-[13px] font-semibold transition-colors md:h-16 ${
                tab === id ? "text-brand-ink" : "text-mute"
              }`}
            >
              {/* The chosen icon lifts and grows a little: the only moving part of the bar. */}
              <Icon
                className={`size-[22px] transition-transform duration-200 ${tab === id ? "-translate-y-px scale-110" : "scale-100"}`}
                strokeWidth={tab === id ? 2.2 : 1.8}
              />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
