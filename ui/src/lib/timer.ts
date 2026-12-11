// The running timer, as the timer card, the history and the command palette
// change it. Each action reloads every query and reports what the caller
// should show.
import { commands, type RunningPatch_Deserialize } from "@/bindings";
import { reloadAll } from "@/lib/query";

export type RunningPatch = RunningPatch_Deserialize;

/** What the caller shows: a warning, such as an error, or nothing. */
export type TimerOutcome = { warning: string | null };

/** Changes one field of the running timer. */
export async function patch(p: RunningPatch): Promise<TimerOutcome> {
  const r = await commands.updateRunning(p);
  reloadAll();
  return { warning: r.status === "error" ? r.error : null };
}
