import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { commands } from "@/bindings";
import { TimerCard } from "@/components/buchen-view";
import { Button } from "@/components/entry-dialogs";
import { NowProvider } from "@/components/now-context";
import { useToast } from "@/components/toast";
import { Card } from "@/components/ui";
import { leaveCompactMode } from "@/lib/compact";
import type { RecentEntry } from "@/lib/entries";
import { orThrow } from "@/lib/query";
import * as timer from "@/lib/timer";
import { LoadError } from "@/pages/status";

/** Must match DEFAULT_HISTORY_DAYS: shares the Buchen page's cached query. */
const HISTORY_DAYS = 30;

/** How many recent entries the compact window lists. */
const RECENT_COUNT = 5;

/** The compact mode's whole window: the timer and the last entries. */
export function CompactView() {
  const toast = useToast();
  const query = useQuery({
    queryKey: ["buchen", HISTORY_DAYS],
    queryFn: () => orThrow(commands.buchenData(HISTORY_DAYS)),
  });

  if (query.error) return <LoadError error={query.error} />;
  if (!query.data) return null;
  const { running, recents, config } = query.data;

  return (
    <NowProvider active={running !== null}>
      {/* The window's height; only the list scrolls, so the button stays in view. */}
      <main className="flex h-screen flex-col gap-3 p-3">
        <TimerCard
          compact
          running={running}
          breaks={config.breaks}
          autoPauseEnabled={config.autoPauseEnabled}
          recents={recents}
          onToast={(msg) => toast(msg, "warn")}
        />
        {recents.length > 0 && (
          <Card padded={false} className="min-h-0 overflow-y-auto">
            <div
              className="px-4 pt-3 pb-1 text-[12px] font-medium"
              style={{ color: "var(--text-2)" }}
            >
              Zuletzt verwendet
            </div>
            <ul className="pb-1.5">
              {recents.slice(0, RECENT_COUNT).map((entry) => (
                <RecentRow
                  key={entry.key}
                  entry={entry}
                  onToast={(msg) => toast(msg, "warn")}
                />
              ))}
            </ul>
          </Card>
        )}
        <div className="flex justify-end">
          <Button onClick={() => void leaveCompactMode()}>Volle Ansicht</Button>
        </div>
      </main>
    </NowProvider>
  );
}

/** One recent entry; a click continues it, like picking it in the timer field. */
function RecentRow({
  entry,
  onToast,
}: {
  entry: RecentEntry;
  onToast: (msg: string) => void;
}) {
  const [pending, setPending] = useState(false);

  async function resume() {
    if (pending) return;
    setPending(true);
    try {
      const { warning } = await timer.resume(entry);
      if (warning) onToast(warning);
    } finally {
      setPending(false);
    }
  }

  return (
    <li>
      <button
        type="button"
        onClick={resume}
        disabled={pending}
        title="Mit gleicher Beschreibung neu starten"
        className="flex w-full items-center gap-2.5 px-4 py-1.5 text-left text-[13px] hover:bg-[var(--surface-2)] disabled:opacity-60"
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-[14px] w-[14px] flex-shrink-0"
          style={{ color: "var(--accent)" }}
        >
          <path d="M8 5v14l11-7z" />
        </svg>
        <span className="truncate">{entry.description || "(ohne Beschreibung)"}</span>
        {entry.isAllgemeines && (
          <span className="ml-auto flex-shrink-0 text-[11px]" style={{ color: "var(--text-3)" }}>
            Allgemein
          </span>
        )}
      </button>
    </li>
  );
}
