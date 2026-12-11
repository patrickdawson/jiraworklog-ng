// The running timer, as the timer card, the history and the command palette
// change it. Each action reloads every query and reports what the caller
// should show.
import {
  commands,
  type AllgemeinesCategory,
  type RunningPatch_Deserialize,
  type TimerDiscard,
} from "@/bindings";
import type { RecentEntry } from "@/lib/entries";
import { reloadAll } from "@/lib/query";

export type RunningPatch = RunningPatch_Deserialize;

/** What a new timer records. */
export type TimerFields = {
  description: string;
  isAllgemeines: boolean;
  category: AllgemeinesCategory | null;
  projectId: string | null;
};

/** What the caller shows: a warning, such as a discarded entry, or nothing. */
export type TimerOutcome = { warning: string | null };

const DISCARD_WARNINGS: Record<TimerDiscard, string> = {
  previous: "Vorheriger Eintrag verworfen (kürzer als 1 Minute).",
  stopped: "Eintrag verworfen — Timer lief weniger als 1 Minute (zu kurz für Jira).",
};

/** The warning for an entry a timer change threw away, such as one from the tray. */
export function discardWarning(d: TimerDiscard): string {
  return DISCARD_WARNINGS[d];
}

type Result<T> = { status: "ok"; data: T } | { status: "error"; error: string };

async function run<T>(
  p: Promise<Result<T>>,
  warning: (data: T) => string | null,
): Promise<TimerOutcome> {
  const r = await p;
  reloadAll();
  return { warning: r.status === "ok" ? warning(r.data) : r.error };
}

/** Stops whatever runs, then starts a new timer. */
export function start(f: TimerFields): Promise<TimerOutcome> {
  return run(
    commands.startTimer(f.description, f.isAllgemeines, f.category, f.projectId),
    (r) => (r.previousDiscarded ? DISCARD_WARNINGS.previous : null),
  );
}

/** Starts a recent entry again. */
export function resume(entry: RecentEntry): Promise<TimerOutcome> {
  return start({
    description: entry.description,
    isAllgemeines: entry.isAllgemeines,
    category: entry.category,
    projectId: entry.projectId ?? null,
  });
}

export function stop(): Promise<TimerOutcome> {
  return run(commands.stopTimer(), (r) => (r.discarded ? DISCARD_WARNINGS.stopped : null));
}

/** Changes one field of the running timer. */
export function patch(p: RunningPatch): Promise<TimerOutcome> {
  return run(commands.updateRunning(p), () => null);
}
