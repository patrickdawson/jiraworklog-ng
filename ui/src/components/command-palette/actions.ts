// The command palette's actions, as data. Each has a stable id, so a later
// version can bind keyboard shortcuts to ids without touching the palette.
import type { AllgemeinesCategory, RunningEntry_Serialize } from "@/bindings";
import { DEFAULT_CATEGORY } from "@/components/entry-dialogs";
import { toggleCompactMode } from "@/lib/compact";
import type { RecentEntry } from "@/lib/entries";
import * as timer from "@/lib/timer";

export type BuchenDialog = "manual" | "jira-all";

/** What the actions see of the app when they run. */
export type PaletteContext = {
  running: RunningEntry_Serialize | null;
  recents: RecentEntry[];
  openBookableCount: number;
  jiraConfigured: boolean;
  /** At least two Axapta projects, so there is something to pick. */
  hasProjectChoice: boolean;
  toast: (message: string, tone?: "info" | "warn") => void;
  openBuchenDialog: (dialog: BuchenDialog) => void;
};

/** A second step inside the palette: a text field or a list to pick from. */
export type SubPage = "description" | "category" | "project";

export type PaletteAction = {
  id: string;
  group: string;
  label: (ctx: PaletteContext) => string;
  /** Extra words the search matches. */
  keywords?: (ctx: PaletteContext) => string[];
  /** Shown when true; always when absent. */
  when?: (ctx: PaletteContext) => boolean;
} & ({ run: (ctx: PaletteContext) => Promise<void> | void } | { page: SubPage });

export const GROUP_TIMER = "Timer";
export const GROUP_RECENTS = "Zuletzt verwendet";
export const GROUP_RUNNING = "Laufender Eintrag";
export const GROUP_BUCHEN = "Buchen";
export const GROUP_VIEW = "Ansicht";

/** Starts the timer like the timer card does, and reports it. */
export async function startAndReport(
  ctx: PaletteContext,
  description: string,
  isAllgemeines = false,
  category: AllgemeinesCategory | null = null,
  projectId: string | null = null,
): Promise<void> {
  const { warning } = await timer.start({ description, isAllgemeines, category, projectId });
  if (warning) ctx.toast(warning, "warn");
  else ctx.toast(`Gestartet: ${description || "(ohne Beschreibung)"}`);
}

/** Changes the running timer and confirms it, or shows why it failed. */
export async function patchAndReport(
  ctx: PaletteContext,
  p: timer.RunningPatch,
  done: string,
): Promise<void> {
  const { warning } = await timer.patch(p);
  if (warning) ctx.toast(warning, "warn");
  else ctx.toast(done);
}

/** Continues a recent entry, like picking it in the timer card. */
export function startRecent(ctx: PaletteContext, entry: RecentEntry): Promise<void> {
  return startAndReport(
    ctx,
    entry.description,
    entry.isAllgemeines,
    entry.category,
    entry.projectId ?? null,
  );
}

/** The most recently started entry; recents arrive sorted by last use. */
function lastRecent(ctx: PaletteContext): RecentEntry | undefined {
  return ctx.recents[0];
}

export const PALETTE_ACTIONS: PaletteAction[] = [
  {
    id: "timer.stop",
    group: GROUP_TIMER,
    label: (ctx) => `Timer stoppen${ctx.running?.description ? ` · ${ctx.running.description}` : ""}`,
    keywords: () => ["stopp", "beenden", "anhalten"],
    when: (ctx) => ctx.running !== null,
    run: async (ctx) => {
      const { warning } = await timer.stop();
      if (warning) ctx.toast(warning, "warn");
      else ctx.toast("Timer gestoppt");
    },
  },
  {
    id: "timer.resume",
    group: GROUP_TIMER,
    label: (ctx) => `Letzten Eintrag fortsetzen · ${lastRecent(ctx)?.description ?? ""}`,
    keywords: () => ["fortsetzen", "weiter", "starten"],
    when: (ctx) => ctx.running === null && lastRecent(ctx) !== undefined,
    run: (ctx) => startRecent(ctx, lastRecent(ctx)!),
  },
  {
    id: "running.description",
    group: GROUP_RUNNING,
    label: () => "Beschreibung ändern…",
    keywords: () => ["text", "worklog", "umbenennen"],
    when: (ctx) => ctx.running !== null,
    page: "description",
  },
  {
    id: "running.allgemeines",
    group: GROUP_RUNNING,
    label: (ctx) =>
      ctx.running?.isAllgemeines ? "Nicht mehr als Allgemein speichern" : "Als Allgemein speichern",
    keywords: () => ["allgemeines"],
    when: (ctx) => ctx.running !== null,
    run: async (ctx) => {
      const next = !ctx.running!.isAllgemeines;
      await patchAndReport(
        ctx,
        {
          kind: "allgemeines",
          isAllgemeines: next,
          category: next ? (ctx.running!.category ?? DEFAULT_CATEGORY) : null,
        },
        next ? "Als Allgemein gespeichert" : "Nicht mehr als Allgemein gespeichert",
      );
    },
  },
  {
    id: "running.category",
    group: GROUP_RUNNING,
    label: () => "Kategorie ändern…",
    keywords: () => ["allgemeines"],
    when: (ctx) => ctx.running?.isAllgemeines === true,
    page: "category",
  },
  {
    id: "running.project",
    group: GROUP_RUNNING,
    label: () => "Projekt ändern…",
    keywords: () => ["axapta"],
    when: (ctx) => ctx.running !== null && ctx.hasProjectChoice,
    page: "project",
  },
  {
    id: "entry.manual",
    group: GROUP_BUCHEN,
    label: () => "Eintrag anlegen…",
    keywords: () => ["manuell", "neu", "nachtragen"],
    run: (ctx) => ctx.openBuchenDialog("manual"),
  },
  {
    id: "jira.book-all",
    group: GROUP_BUCHEN,
    label: (ctx) => `Nach Jira buchen (${ctx.openBookableCount})…`,
    keywords: () => ["übertragen", "worklog"],
    when: (ctx) => ctx.jiraConfigured && ctx.openBookableCount > 0,
    run: (ctx) => ctx.openBuchenDialog("jira-all"),
  },
  {
    id: "view.compact",
    group: GROUP_VIEW,
    label: () => "Kompaktansicht ein/aus",
    keywords: () => ["kompakt", "klein", "fenster", "widget", "voll"],
    run: () => toggleCompactMode(),
  },
];
