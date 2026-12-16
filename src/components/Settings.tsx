"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/api";
import { copyText, countRows, exportAll, importAll, parseBackup, totalRows, BackupError } from "@/lib/backup";
import { CHANGELOG } from "@/lib/changelog";
import type { Profile } from "@/lib/db";
import { hapticsOn, setHaptics } from "@/lib/haptics";
import { APP_VERSION, COMMIT, isSandbox } from "@/lib/mode";
import { startNativeSignIn } from "@/lib/nativeAuth";
import { clockLabel, toMinutes, WEEKDAYS } from "@/lib/meals";
import { mealTimesOf, readLatestTarget } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { syncNow } from "@/lib/sync";
import { readTheme, setTheme, THEMES, type ThemeChoice } from "@/lib/theme";
import { lastUpdateCheck, lastUpdateError, onUpdateChecked, requestUpdateCheck } from "./AppUpdate";
import { NotesList } from "./ReleaseNotes";
import { signOut } from "./useAppEffects";
import { IconBack, IconChevron, IconCloud } from "./icons";
import { Avatar } from "./Setup";
import { Button, Card, Chip, n0 } from "./ui";

const NOTES_OPEN_KEY = "grit:whatsNewOpen";

export default function Settings({ profile }: { profile: Profile }) {
  const { setOverlay, setSheet, sync, account, online } = useUi();
  const meals = mealTimesOf(profile);
  const target = useLiveQuery(readLatestTarget, [], null);
  const offline = !online;
  const sandbox = isSandbox();
  const native = isNativeApp();
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [theme, setThemeChoice] = useState<ThemeChoice>("system");
  useEffect(() => setThemeChoice(readTheme()), []);
  const pickTheme = (t: ThemeChoice) => {
    setTheme(t);
    setThemeChoice(t);
  };
  // Stored in localStorage, read on the client only, so it starts as its default here.
  const [buzz, setBuzz] = useState(true);
  useEffect(() => setBuzz(hapticsOn()), []);
  const pickBuzz = (on: boolean) => {
    setHaptics(on);
    setBuzz(on);
  };
  // What's new is long, so the box starts closed and remembers how you left it.
  const [openNotes, setOpenNotes] = useState(false);
  useEffect(() => {
    try {
      setOpenNotes(localStorage.getItem(NOTES_OPEN_KEY) === "1");
    } catch {
      /* private mode: it just starts closed every time */
    }
  }, []);
  const toggleNotes = () => {
    setOpenNotes((was) => {
      try {
        localStorage.setItem(NOTES_OPEN_KEY, was ? "0" : "1");
      } catch {
        /* nothing to remember it with */
      }
      return !was;
    });
  };
  useEffect(() => {
    if (!native) return;
    const read = () => {
      setCheckedAt(lastUpdateCheck());
      setCheckError(lastUpdateError());
    };
    read();
    return onUpdateChecked(read);
  }, [native]);

  // ---- Your data: copy everything out, and put it back ----
  const [backup, setBackup] = useState<string | null>(null);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [dataBad, setDataBad] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [paste, setPaste] = useState("");
  const say = (msg: string, bad = false) => {
    setDataMsg(msg);
    setDataBad(bad);
  };
  const doExport = async () => {
    try {
      const b = await exportAll(APP_VERSION);
      const text = JSON.stringify(b);
      const counts = countRows(b);
      setBackup(text);
      const copied = await copyText(text);
      say(
        `${n0(totalRows(counts))} things · ${n0(counts.bodyLog)} weigh-ins, ${n0(counts.foodEntries)} foods, ${n0(counts.setLogs)} sets. ` +
          (copied ? "Copied — paste it somewhere safe." : "Select the text below and copy it."),
      );
    } catch {
      say("Could not read your data. Try again.", true);
    }
  };
  const doRestore = async () => {
    try {
      const b = parseBackup(paste);
      const counts = await importAll(b, { replace: true });
      say(`Put back ${n0(totalRows(counts))} things from ${b.appVersion}. Close Settings to see them.`);
      setPaste("");
      setRestoring(false);
    } catch (e) {
      say(e instanceof BackupError ? e.message : "Could not put that back.", true);
    }
  };

  return (
    <div className="rise fixed inset-0 z-30 overflow-y-auto bg-bg">
      <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setOverlay(null)} aria-label="Back" className="-ml-2 grid size-11 place-items-center rounded-full">
            <IconBack className="size-6" />
          </button>
          <h1 className="display text-2xl font-extrabold">Settings</h1>
        </div>

        <Card className="flex items-center gap-3">
          <Avatar name={profile.name} photo={profile.photo} size={52} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold">{profile.name}</p>
            <p className="text-[14px] text-mute">Your body and gym answers</p>
          </div>
          <Button kind="ghost" onClick={() => setOverlay("edit-setup")}>
            Edit
          </Button>
        </Card>

        {target && (
          <Card>
            <p className="text-[14px] text-mute">Daily goal</p>
            <p className="num font-bold">
              {n0(target.kcal)} kcal · protein {target.proteinG} g · fat {target.fatG} g · carbs {target.carbG} g
            </p>
            <p className="mt-1 text-[14px] leading-snug text-mute">{target.rationale}</p>
          </Card>
        )}

        <Card className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-bold">Meal times</p>
            <p className="text-[14px] leading-snug text-mute">
              Eat {clockLabel(toMinutes(meals.eatFrom))} – {clockLabel(toMinutes(meals.eatUntil))} · train{" "}
              {meals.trainingDays.length ? meals.trainingDays.map((d) => WEEKDAYS[d]).join(", ") : "no days"} at {clockLabel(toMinutes(meals.gymAt))}
            </p>
          </div>
          <Button kind="ghost" onClick={() => setSheet({ kind: "meal-times" })}>
            Edit
          </Button>
        </Card>

        <Card>
          <div className="mb-1 flex items-center gap-2">
            <IconCloud className="size-5 text-brand-ink" />
            <p className="font-bold">Cloud copy</p>
          </div>
          {sandbox ? (
            <p className="text-[15px] text-mute">This is a test copy for checking new versions. Nothing here leaves this screen.</p>
          ) : offline ? (
            <p className="text-[15px] text-mute">No internet. Everything is saved on this phone and copies when you are back online.</p>
          ) : !account ? (
            <p className="text-[15px] text-mute">Checking…</p>
          ) : account.login ? (
            <>
              <p className="text-[15px]">
                Signed in as <b>{account.login}</b>.{" "}
                {sync.status === "syncing"
                  ? "Copying…"
                  : sync.status === "ok" && sync.at
                    ? `Copied ${formatDistanceToNow(sync.at, { addSuffix: true })}.`
                    : sync.status === "not-set-up"
                      ? "The cloud database is not switched on yet."
                      : sync.status === "error"
                        ? "The last copy failed. It will try again."
                        : ""}
              </p>
              <div className="mt-2 flex gap-2">
                <Button kind="ghost" onClick={() => void syncNow()}>
                  Copy now
                </Button>
                <Button kind="quiet" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </div>
            </>
          ) : account.signInReady ? (
            <>
              <p className="text-[15px] text-mute">Sign in with GitHub to copy your data to the cloud, so your PC sees it too. Your phone keeps working without it.</p>
              <Button
                onClick={() => (native ? void startNativeSignIn() : (window.location.href = "/api/auth/login"))}
                className="mt-2"
              >
                Sign in with GitHub
              </Button>
            </>
          ) : (
            <p className="text-[15px] text-mute">The cloud copy is not switched on yet. Everything is saved on this phone.</p>
          )}
        </Card>

        <Card>
          <p className="font-bold">Look</p>
          <p className="mt-0.5 text-[15px] text-mute">
            {theme === "system" ? "Following your phone's light or dark setting." : `Always ${theme}, whatever your phone does.`}
          </p>
          <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Look">
            {THEMES.map((t) => (
              <Chip key={t.id} on={theme === t.id} onClick={() => pickTheme(t.id)}>
                {t.label}
              </Chip>
            ))}
          </div>

          {/* Same card, because Settings is meant to stay short. */}
          <div className="mt-3 border-t border-line pt-3">
            <p className="font-bold">Buzz on tap</p>
            <p className="mt-0.5 text-[15px] text-mute">
              {buzz ? "A short buzz under your thumb when you press something." : "Off. Nothing buzzes."}
            </p>
            <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Buzz on tap">
              <Chip on={buzz} onClick={() => pickBuzz(true)}>
                On
              </Chip>
              <Chip on={!buzz} onClick={() => pickBuzz(false)}>
                Off
              </Chip>
            </div>
          </div>
        </Card>

        <Card>
          <p className="font-bold">Your data</p>
          <p className="mt-0.5 text-[15px] leading-snug text-mute">
            Everything you have logged, as text you can keep. Uninstalling the app erases it, and no update can bring it back — so take a copy
            before anything big.
          </p>
          <div className="mt-2 flex gap-2">
            <Button kind="ghost" onClick={() => void doExport()}>
              Copy my data
            </Button>
            <Button
              kind="quiet"
              onClick={() => {
                setRestoring((was) => !was);
                say("");
              }}
            >
              {restoring ? "Cancel" : "Put a copy back"}
            </Button>
          </div>

          {dataMsg && <p className={`mt-2 text-[14px] leading-snug ${dataBad ? "text-bad" : "text-mute"}`}>{dataMsg}</p>}

          {backup && !restoring && (
            <textarea
              readOnly
              value={backup}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Your data as text"
              className="mt-2 h-32 w-full rounded-xl border border-line bg-card px-3 py-2 font-mono text-[11px] outline-none"
            />
          )}

          {restoring && (
            <>
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder="Paste the text you copied"
                aria-label="Paste a copy of your data"
                className="mt-2 h-32 w-full rounded-xl border border-line bg-card px-3 py-2 font-mono text-[11px] outline-none"
              />
              <p className="mt-1 text-[13px] leading-snug text-mute">
                This replaces what is on the phone now with what you paste. Copy your data first if you are not sure.
              </p>
              <Button onClick={() => void doRestore()} disabled={!paste.trim()} className="mt-2 w-full">
                Replace everything with this
              </Button>
            </>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-bold">GRIT {APP_VERSION}</p>
              <p className="text-[13px] text-mute">
                {native ? "Android app" : "Website"} · build {COMMIT}
              </p>
              {native && checkError ? (
                <p className="text-[13px] text-bad">Could not look: {checkError}</p>
              ) : (
                native &&
                checkedAt && <p className="text-[13px] text-mute">Looked {formatDistanceToNow(checkedAt, { addSuffix: true })}</p>
              )}
            </div>
            <button
              type="button"
              onClick={toggleNotes}
              aria-expanded={openNotes}
              aria-controls="whats-new"
              aria-label={openNotes ? "Hide what's new" : "Show what's new"}
              className="grid size-11 shrink-0 place-items-center rounded-full text-mute"
            >
              <IconChevron className={`size-6 transition-transform ${openNotes ? "rotate-180" : ""}`} />
            </button>
          </div>

          {native && !sandbox && (
            <Button kind="ghost" onClick={() => requestUpdateCheck()} disabled={offline} className="mt-2 w-full">
              Check for updates
            </Button>
          )}

          {openNotes && (
            <div id="whats-new">
              <p className="mt-3 text-[14px] font-bold">What&apos;s new</p>
              <ul className="mt-1 space-y-4">
                {CHANGELOG.slice(0, 5).map((r) => (
                  <li key={r.version}>
                    <p className="text-[14px] text-mute">
                      {r.version} · {r.date}
                    </p>
                    <NotesList notes={r} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
