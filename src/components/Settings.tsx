"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { formatDistanceToNow } from "date-fns";
import { CHANGELOG } from "@/lib/changelog";
import type { Profile } from "@/lib/db";
import { APP_VERSION, COMMIT, isSandbox } from "@/lib/mode";
import { readLatestTarget } from "@/lib/repo";
import { useUi } from "@/lib/store";
import { syncNow } from "@/lib/sync";
import { refreshAccount } from "./useAppEffects";
import { IconBack, IconCloud } from "./icons";
import { Avatar } from "./Setup";
import { Button, Card, n0 } from "./ui";

export default function Settings({ profile }: { profile: Profile }) {
  const { setOverlay, sync, account, forcedOffline, online } = useUi();
  const target = useLiveQuery(readLatestTarget, [], null);
  const offline = forcedOffline || !online;
  const sandbox = isSandbox();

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
                <Button
                  kind="quiet"
                  onClick={async () => {
                    await fetch("/api/auth/me", { method: "DELETE" });
                    await refreshAccount();
                  }}
                >
                  Sign out
                </Button>
              </div>
            </>
          ) : account.signInReady ? (
            <>
              <p className="text-[15px] text-mute">Sign in with GitHub to copy your data to the cloud, so your PC sees it too. Your phone keeps working without it.</p>
              <Button onClick={() => (window.location.href = "/api/auth/login")} className="mt-2">
                Sign in with GitHub
              </Button>
            </>
          ) : (
            <p className="text-[15px] text-mute">The cloud copy is not switched on yet. Everything is saved on this phone.</p>
          )}
        </Card>

        <Card>
          <p className="font-bold">GRIT {APP_VERSION}</p>
          <p className="text-[13px] text-mute">Build {COMMIT}</p>
          <p className="mt-3 text-[14px] font-bold">What&apos;s new</p>
          <ul className="mt-1 space-y-3">
            {CHANGELOG.map((r) => (
              <li key={r.version}>
                <p className="text-[14px] text-mute">
                  {r.version} · {r.date}
                </p>
                <ul className="list-disc pl-5 text-[15px]">
                  {r.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
