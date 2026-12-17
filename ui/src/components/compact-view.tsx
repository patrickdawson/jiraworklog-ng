import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { commands } from "@/bindings";
import { TimerCard } from "@/components/buchen-view";
import { NowProvider } from "@/components/now-context";
import { useToast } from "@/components/toast";
import { leaveCompactMode } from "@/lib/compact";
import type { RecentEntry } from "@/lib/entries";
import { orThrow } from "@/lib/query";
import * as timer from "@/lib/timer";
import { LoadError } from "@/pages/status";

/** Must match DEFAULT_HISTORY_DAYS: shares the Buchen page's cached query. */
const HISTORY_DAYS = 30;

/** How many recent entries the compact window lists. */
const RECENT_COUNT = 5;

/**
 * The compact mode's whole window: the timer and the last entries. Layout
 * rules: docs/design-guidelines.md.
 */
export function CompactView() {
  const toast = useToast();
  const query = useQuery({
    queryKey: ["buchen", HISTORY_DAYS],
    queryFn: () => orThrow(commands.buchenData(HISTORY_DAYS)),
  });

  if (query.error) return <LoadError error={query.error} />;
  if (!query.data) return null;
  const { running, recents, config, todayCommittedSeconds } = query.data;

  return (
    <NowProvider active={running !== null}>
      {/* The window's height; a window too short for the list scrolls as a whole.
          The root font is 14 px, so Tailwind's 0.25rem step would be 3.5 px. */}
      <main className="flex h-screen flex-col overflow-y-auto p-4 [--spacing:4px]">
        <TimerCard
          compactLayout={{
            todayCommittedSeconds,
            dailyTargetMinutes: config.dailyTargetMinutes,
            fullViewButton: <FullViewButton />,
          }}
          running={running}
          breaks={config.breaks}
          autoPauseEnabled={config.autoPauseEnabled}
          recents={recents}
          onToast={(msg) => toast(msg, "warn")}
        />
        {recents.length > 0 && (
          <section
            className="mt-4 flex flex-1 flex-col border-t pt-3"
            style={{ borderColor: "var(--border)" }}
          >
            <div
              className="mb-1 text-[12px] font-semibold"
              style={{ color: "var(--text-2)" }}
            >
              Zuletzt verwendet
            </div>
            {/* Widened by the rows' hover inset, so the scroll box does not clip it. */}
            <ul className="-mx-2 min-h-24 flex-1 overflow-y-auto px-2">
              {recents.slice(0, RECENT_COUNT).map((entry) => (
                <RecentRow
                  key={entry.key}
                  entry={entry}
                  onToast={(msg) => toast(msg, "warn")}
                />
              ))}
            </ul>
          </section>
        )}
      </main>
    </NowProvider>
  );
}

/** Back to the full window: an icon in the header, beside the clock. */
function FullViewButton() {
  return (
    <button
      type="button"
      onClick={() => void leaveCompactMode()}
      aria-label="Volle Ansicht"
      title="Volle Ansicht"
      className="flex h-8 w-8 items-center justify-center rounded-[6px] border hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
      style={{ borderColor: "var(--border)", color: "var(--text-2)" }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
      </svg>
    </button>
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
        className="group -mx-2 flex h-[30px] w-[calc(100%+var(--spacing)*4)] items-center gap-2 rounded-md px-2 text-left text-[13px] hover:bg-[var(--surface-2)] disabled:opacity-60"
      >
        {/* Grey until hovered: five accent icons would outshine the clock. */}
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-3 w-3 flex-shrink-0 text-[var(--text-3)] group-hover:text-[var(--accent)]"
          aria-hidden="true"
        >
          <path d="M8 5v14l11-7z" />
        </svg>
        <span className="truncate">{entry.description || "(ohne Beschreibung)"}</span>
        {entry.isAllgemeines && (
          <span
            className="ml-auto flex-shrink-0 rounded-[4px] px-1 text-[11px]"
            style={{ background: "var(--surface-2)", color: "var(--text-2)" }}
          >
            Allgemein
          </span>
        )}
      </button>
    </li>
  );
}
