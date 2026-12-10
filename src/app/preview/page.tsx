"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { APP_VERSION, COMMIT } from "@/lib/mode";

/**
 * The phone preview: the app inside an Android-size frame, running on a separate test
 * database (?sandbox=1) that never syncs. For checking every change before it is released.
 */
const SIZES = {
  small: { w: 360, h: 760, label: "Small phone" },
  big: { w: 412, h: 892, label: "Big phone" },
} as const;
type Size = keyof typeof SIZES;
const TABS = ["today", "workout", "food", "weight", "progress"] as const;

export default function PreviewPage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState<Size>("big");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [offline, setOffline] = useState(false);
  const [scale, setScale] = useState(1);
  const [src] = useState("/?sandbox=1&theme=light");

  const send = (type: string, value?: unknown) => frame.current?.contentWindow?.postMessage({ type, value }, window.location.origin);

  useEffect(() => {
    const fit = () => {
      const { h } = SIZES[size];
      const room = window.innerHeight - 40;
      setScale(Math.min(1, room / (h + 28)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [size]);

  const s = SIZES[size];
  const btn = "min-h-11 rounded-xl px-3 text-[15px] font-bold border";
  const on = "bg-[#0f6b60] border-[#0f6b60] text-white";
  const off = "bg-white/5 border-white/15 text-white";

  return (
    <div className="flex min-h-dvh flex-col gap-6 bg-[#1b2422] p-5 text-white md:flex-row md:items-start md:justify-center md:gap-10">
      <aside className="flex flex-col gap-4 md:sticky md:top-5 md:w-72">
        <div className="flex items-center gap-2.5">
          <Logo size={34} color="#fff" />
          <div>
            <p className="display text-xl font-extrabold">Phone preview</p>
            <p className="text-[13px] text-white/60">
              GRIT {APP_VERSION} · build {COMMIT}
            </p>
          </div>
        </div>
        <p className="text-[14px] leading-snug text-white/70">
          This is a test copy with its own data. It never touches your real app or the cloud.
        </p>

        <Group label="Phone">
          {(Object.keys(SIZES) as Size[]).map((k) => (
            <button key={k} type="button" className={`${btn} ${size === k ? on : off}`} onClick={() => setSize(k)}>
              {SIZES[k].label}
            </button>
          ))}
        </Group>
        <Group label="Look">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`${btn} ${theme === t ? on : off}`}
              onClick={() => {
                setTheme(t);
                send("grit:theme", t);
              }}
            >
              {t === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </Group>
        <Group label="Internet">
          <button
            type="button"
            className={`${btn} ${offline ? on : off}`}
            aria-pressed={offline}
            onClick={() => {
              setOffline(!offline);
              send("grit:offline", !offline);
            }}
          >
            {offline ? "No internet: on" : "No internet: off"}
          </button>
        </Group>
        <Group label="Go to">
          {TABS.map((t) => (
            <button key={t} type="button" className={`${btn} ${off} capitalize`} onClick={() => send("grit:tab", t)}>
              {t}
            </button>
          ))}
        </Group>
        <Group label="Test data">
          <button type="button" className={`${btn} ${off}`} onClick={() => send("grit:seed")}>
            Fill with sample data
          </button>
          <button type="button" className={`${btn} ${off}`} onClick={() => send("grit:reset")}>
            Start fresh
          </button>
          <button type="button" className={`${btn} ${off}`} onClick={() => frame.current?.contentWindow?.location.reload()}>
            Reload
          </button>
        </Group>
        <Link href="/?sandbox=1" className="text-[14px] font-bold text-[#62c6b6] underline">
          Open the test copy full screen
        </Link>
      </aside>

      <div className="flex justify-center" style={{ height: (s.h + 28) * scale }}>
        <div
          className="relative rounded-[48px] bg-[#0a1110] p-[14px] shadow-[inset_0_0_0_2px_#2a3633,0_30px_60px_-28px_#000]"
          style={{ width: s.w + 28, height: s.h + 28, transform: `scale(${scale})`, transformOrigin: "top center" }}
        >
          <div className="absolute top-[24px] left-1/2 z-10 size-3 -translate-x-1/2 rounded-full bg-black ring-2 ring-[#1c2725]" />
          <iframe
            ref={frame}
            title="GRIT on a phone"
            src={src}
            width={s.w}
            height={s.h}
            className="block rounded-[36px] bg-[#f3f6f5]"
            onLoad={() => {
              send("grit:theme", theme);
              if (offline) send("grit:offline", true);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold tracking-wide text-white/55 uppercase">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
