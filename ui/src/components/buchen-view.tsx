import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { Badge, Card, EmptyState, KpiCard, PageHeader } from "@/components/ui";
import {
  createManualEntry,
  deleteEntry,
  previewAllOpenBooking,
  previewDayBooking,
  submitAllOpenToJira,
  submitDayToJira,
  type DayBookingPlan,
  type SubmitResult,
} from "@/lib/actions";
import type { AllgemeinesCategory } from "@/bindings";
import {
  Button,
  CategorySelect,
  DEFAULT_CATEGORY,
  DescriptionField,
  EditEntryDialog,
  EditGroupDialog,
  Field,
  Modal,
  ProjectSelect,
  TextInput,
  defaultEndedAt,
  defaultStartedAt,
  fromLocalInputValue,
  toLocalInputValue,
} from "@/components/entry-dialogs";
import {
  descGroupKey,
  type DayGroup,
  type DescGroup,
  type EntryView,
  type RecentEntry,
} from "@/lib/entries";
import { resolveProject, useProjectSettings } from "@/lib/projects";
import * as timer from "@/lib/timer";
import { DescriptionCombobox } from "@/components/description-combobox";
import { GroupColorPicker } from "@/components/group-color-picker";
import { IssueKeyLink } from "@/components/issue-key-link";
import {
  GroupColorsProvider,
  useGroupColors,
} from "@/components/group-colors-context";
import { resolveGroupColor, type GroupColorMap } from "@/lib/group-color";
import { useConfirm } from "@/components/confirm-dialog";
import {
  NowProvider,
  useNow,
  useRunningSeconds,
} from "@/components/now-context";
import { clockTime, formatHm, formatHms, formatSignedHm } from "@/lib/format";
import type { BreakWindow } from "@/lib/work-time";

export type JiraScope =
  | { kind: "day"; dayKey: string; label: string }
  | { kind: "all" };

/** Starts the timer again with a group's text, flag, category and project. */
type PlayHandler = (
  description: string,
  isAllgemeines: boolean,
  category: AllgemeinesCategory | null,
  projectId: string | null,
) => void;

export type BuchenData = {
  running: {
    id: number;
    description: string;
    startedAt: string;
    isAllgemeines: boolean;
    category: AllgemeinesCategory | null;
    projectId: string | null;
  } | null;
  todayCommittedSeconds: number;
  /** Overtime balance from finished entries only. */
  overtimeBalanceMinutes: number;
  /**
   * Target the running entry's start day adds once the timer stops; 0 when that
   * day already has finished time, is a weekend, or nothing runs.
   */
  runningDayTargetMinutes: number;
  days: DayGroup[];
  groupColors: GroupColorMap;
  recents: RecentEntry[];
  /**
   * Bookable entries across the WHOLE history, not just the rendered window —
   * the header button submits all of them.
   */
  openBookableCount: number;
  history: {
    /** How many days of history `days` covers. */
    windowDays: number | "all";
    /** Entries older than the window; 0 when everything is shown. */
    hiddenOlderCount: number;
  };
  config: {
    dailyTargetMinutes: number;
    autoPauseEnabled: boolean;
    breaks: BreakWindow[];
    bookingMode: "grouped" | "individual";
    jiraConfigured: boolean;
    forceBooking: boolean;
  };
};

/**
 * How many of a day's finished entries can be sent to Jira right now. In force
 * mode every finished entry is (re-)bookable; otherwise only unsubmitted ones.
 */
function bookableCount(day: DayGroup, forceBooking: boolean): number {
  if (!forceBooking) return day.unsubmittedCount;
  return day.groups.reduce((sum, g) => sum + g.entries.length, 0);
}

export function BuchenView({ data }: { data: BuchenData }) {
  const {
    running,
    todayCommittedSeconds,
    overtimeBalanceMinutes,
    runningDayTargetMinutes,
    days,
    recents,
    openBookableCount,
    history,
    config,
  } = data;

  // ── Dialog & toast state ──────────────────────────────────────
  const [manualOpen, setManualOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<EntryView | null>(null);
  const [editGroup, setEditGroup] = useState<DescGroup | null>(null);
  const [jiraScope, setJiraScope] = useState<JiraScope | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const hasAnyBookable = openBookableCount > 0;

  // `?open=` asks for a dialog from outside the page (the command palette).
  // It is a query rather than router state because the settings guard
  // navigates to the bare link target. Handled while rendering, then removed
  // from the URL, so going back or reloading does not open the dialog again.
  const [params, setParams] = useSearchParams();
  const openRequest = params.get("open");
  const [handledRequest, setHandledRequest] = useState<string | null>(null);
  if (openRequest !== handledRequest) {
    setHandledRequest(openRequest);
    if (openRequest === "manual") setManualOpen(true);
    if (openRequest === "jira-all" && hasAnyBookable && config.jiraConfigured) {
      setJiraScope({ kind: "all" });
    }
  }
  useEffect(() => {
    if (!openRequest) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("open");
        return next;
      },
      { replace: true },
    );
  }, [openRequest, setParams]);

  return (
    <NowProvider active={running !== null}>
      <GroupColorsProvider colors={data.groupColors}>
      <main className="px-8 py-7">
        <PageHeader
          title="Buchen"
          subtitle={<TodayDate />}
          actions={
            <>
              {hasAnyBookable && config.jiraConfigured && (
                <Button
                  variant={config.forceBooking ? "danger" : "primary"}
                  onClick={() => setJiraScope({ kind: "all" })}
                >
                  Nach Jira buchen ({openBookableCount})
                </Button>
              )}
              <Button onClick={() => setManualOpen(true)}>+ Eintrag</Button>
            </>
          }
        />

        {toast && (
          <div
            className="mb-4 rounded-lg border px-4 py-2.5 text-[13px]"
            style={{
              background: "var(--warn-soft)",
              borderColor: "var(--warn)",
              color: "var(--warn)",
            }}
            role="status"
          >
            {toast}
          </div>
        )}

        {config.forceBooking && (
          <div
            className="mb-4 rounded-lg border px-4 py-2.5 text-[13px] font-semibold"
            style={{
              background: "var(--neg-soft)",
              borderColor: "var(--neg)",
              color: "var(--neg)",
            }}
            role="alert"
          >
            ⚠️ Force-Buchung aktiv — bereits gebuchte Einträge werden beim Buchen
            erneut nach Jira übertragen. In den Einstellungen deaktivierbar.
          </div>
        )}

        <TodayKpis
          todayCommittedSeconds={todayCommittedSeconds}
          overtimeBalanceMinutes={overtimeBalanceMinutes}
          runningDayTargetMinutes={runningDayTargetMinutes}
          running={running}
          config={config}
        />

        <TimerCard
          running={running}
          breaks={config.breaks}
          autoPauseEnabled={config.autoPauseEnabled}
          recents={recents}
          onToast={setToast}
        />

        <div className="mt-7">
          <div className="flex items-baseline justify-between mb-3">
            <div className="text-[15px] font-semibold">Einträge</div>
            <HistoryWindowNote history={history} />
          </div>
          {days.length === 0 ? (
            <Card>
              <EmptyState
                title={
                  history.hiddenOlderCount > 0
                    ? "Keine Einträge im gewählten Zeitraum"
                    : "Noch keine Einträge"
                }
                description={
                  history.hiddenOlderCount > 0
                    ? "Ältere Einträge sind vorhanden — lade unten mehr nach."
                    : "Starte oben den Timer oder lege einen Eintrag manuell an."
                }
              />
            </Card>
          ) : (
            days.map((day) => (
              <DaySection
                key={day.dayKey}
                day={day}
                jiraConfigured={config.jiraConfigured}
                forceBooking={config.forceBooking}
                onPlay={async (description, isAllgemeines, category, projectId) => {
                  const { warning } = await timer.start({
                    description,
                    isAllgemeines,
                    category,
                    projectId,
                  });
                  if (warning) setToast(warning);
                }}
                onEdit={(entry) => setEditEntry(entry)}
                onEditGroup={(group) => setEditGroup(group)}
                onSubmitJira={() =>
                  setJiraScope({
                    kind: "day",
                    dayKey: day.dayKey,
                    label: day.label,
                  })
                }
              />
            ))
          )}
          <HistoryWindowControls history={history} />
        </div>

        {manualOpen && (
          <ManualEntryDialog
            onClose={() => setManualOpen(false)}
            recents={recents}
          />
        )}
        {editEntry && (
          <EditEntryDialog
            entry={editEntry}
            onClose={() => setEditEntry(null)}
            recents={recents}
          />
        )}
        {editGroup && (
          <EditGroupDialog
            group={editGroup}
            onClose={() => setEditGroup(null)}
            recents={recents}
          />
        )}
        {jiraScope && (
          <JiraSubmitDialog
            scope={jiraScope}
            bookingMode={config.bookingMode}
            forceBooking={config.forceBooking}
            onClose={() => setJiraScope(null)}
          />
        )}
      </main>
      </GroupColorsProvider>
    </NowProvider>
  );
}

// ─────────────────────── History window ───────────────────────
// The window lives in the URL rather than in client state: every mutation
// reloads all queries (lib/actions.ts), which would reset or desync an
// accumulated "I loaded three more pages" counter. A search param survives
// that for free, matches the
// `?range=` convention on /auswertung, and keeps the back button working.

/** "Zeigt die letzten 30 Tage · 1.832 ältere Einträge ausgeblendet". */
function HistoryWindowNote({ history }: { history: BuchenData["history"] }) {
  if (history.windowDays === "all") {
    return (
      <div className="text-[12px]" style={{ color: "var(--text-2)" }}>
        Zeigt die gesamte Historie
      </div>
    );
  }
  return (
    <div className="text-[12px]" style={{ color: "var(--text-2)" }}>
      Zeigt die letzten {history.windowDays} Tage
      {history.hiddenOlderCount > 0 && (
        <>
          {" · "}
          {history.hiddenOlderCount.toLocaleString("de-DE")} ältere
          {history.hiddenOlderCount === 1 ? " Eintrag" : " Einträge"}{" "}
          ausgeblendet
        </>
      )}
    </div>
  );
}

/** Plain links, so loading more history needs no JavaScript at all. */
function HistoryWindowControls({
  history,
}: {
  history: BuchenData["history"];
}) {
  if (history.windowDays === "all" || history.hiddenOlderCount === 0) {
    return null;
  }
  const nextWindow = history.windowDays + 90;
  return (
    <div className="mt-4 flex items-center justify-center gap-4 text-[13px]">
      <Link
        to={`/?days=${nextWindow}`}
        className="rounded-md border px-3 py-1.5 transition-colors"
        style={{
          borderColor: "var(--border-strong)",
          color: "var(--text)",
        }}
      >
        Weitere 90 Tage laden
      </Link>
      <Link
        to="/?days=all"
        style={{ color: "var(--text-2)" }}
        className="underline underline-offset-2"
      >
        Alles anzeigen
      </Link>
    </div>
  );
}

// ───────────────────── Clock-driven page bits ─────────────────────
// These three are the only components that consume the ticking clock, so they
// are the only ones React re-renders every second. Keeping them separate is
// what stops the tick from touching the entry history below.

/** Today's date in the page header. */
function TodayDate() {
  const now = useNow();
  return (
    <>
      {now?.toLocaleDateString("de-DE", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })}
    </>
  );
}

/** Today's tracked seconds: the finished ones plus the timer, if it started today. */
function useTodayTotalSeconds(
  todayCommittedSeconds: number,
  running: BuchenData["running"],
  runningSeconds: number,
): number {
  const now = useNow();
  const runningIsToday = useMemo(() => {
    if (!running || !now) return false;
    const start = new Date(running.startedAt);
    return (
      start.getFullYear() === now.getFullYear() &&
      start.getMonth() === now.getMonth() &&
      start.getDate() === now.getDate()
    );
  }, [running, now]);
  return todayCommittedSeconds + (runningIsToday ? runningSeconds : 0);
}

/** Today's share of the daily target, 0..1. */
function dayProgress(totalSeconds: number, targetSeconds: number): number {
  if (targetSeconds <= 0) return 0;
  return Math.max(0, Math.min(1, totalSeconds / targetSeconds));
}

/**
 * The four KPI cards. "Heute erfasst", its two derivatives and the
 * Überstundensaldo tick; the Tagesziel is static.
 */
function TodayKpis({
  todayCommittedSeconds,
  overtimeBalanceMinutes,
  runningDayTargetMinutes,
  running,
  config,
}: {
  todayCommittedSeconds: number;
  overtimeBalanceMinutes: number;
  runningDayTargetMinutes: number;
  running: BuchenData["running"];
  config: BuchenData["config"];
}) {
  const runningSeconds = useRunningSeconds(
    running,
    config.breaks,
    config.autoPauseEnabled,
  );
  const todayTotalSeconds = useTodayTotalSeconds(
    todayCommittedSeconds,
    running,
    runningSeconds,
  );
  const targetSeconds = config.dailyTargetMinutes * 60;
  const remaining = targetSeconds - todayTotalSeconds;
  const reached = remaining <= 0;
  const progress = dayProgress(todayTotalSeconds, targetSeconds);

  // The value the saldo will have once the timer stops. The running seconds
  // count in full even if the timer started before today: a stopped entry is
  // booked to its start day, and `runningDayTargetMinutes` refers to that day.
  const liveOvertime = running
    ? Math.round(
        overtimeBalanceMinutes - runningDayTargetMinutes + runningSeconds / 60,
      )
    : overtimeBalanceMinutes;

  return (
    <div className="grid grid-cols-4 gap-3.5 mb-5">
      <KpiCard
        label="Heute erfasst"
        value={formatHms(todayTotalSeconds)}
        progress={progress}
      />
      <KpiCard
        label="Tagesziel"
        value={formatHms(targetSeconds)}
        tone="accent"
        meta="aus den Einstellungen"
      />
      <KpiCard
        label={reached ? "Über Ziel" : "Verbleibend bis Ziel"}
        value={formatHms(Math.abs(remaining))}
        tone={reached ? "pos" : "warn"}
        meta={reached ? "Ziel erreicht 🎉" : "bis das Tagesziel erreicht ist"}
      />
      <KpiCard
        label="Überstundensaldo"
        value={formatSignedHm(liveOvertime)}
        tone={liveOvertime >= 0 ? "pos" : "neg"}
        meta={
          running
            ? "über alle erfassten Tage · inkl. laufendem Timer"
            : "über alle erfassten Tage"
        }
      />
    </div>
  );
}

// ────────────────────────── Timer card ──────────────────────────

export function TimerCard({
  running,
  breaks,
  autoPauseEnabled,
  recents,
  onToast,
  compactLayout,
}: {
  running: BuchenData["running"];
  breaks: BreakWindow[];
  autoPauseEnabled: boolean;
  recents: RecentEntry[];
  onToast: (msg: string) => void;
  /**
   * The compact mode's layout (docs/design-guidelines.md): today's total under
   * the clock, `fullViewButton` beside it and the fields in two aligned columns.
   */
  compactLayout?: CompactLayout;
}) {
  const variant = TIMER_VARIANT[compactLayout ? "compact" : "full"];
  const runningSeconds = useRunningSeconds(running, breaks, autoPauseEnabled);
  const [draft, setDraft] = useState(running?.description ?? "");
  const [allgemeines, setAllgemeines] = useState(running?.isAllgemeines ?? false);
  const [category, setCategory] = useState<AllgemeinesCategory>(
    running?.category ?? DEFAULT_CATEGORY,
  );
  const [projectId, setProjectId] = useState<string | null>(running?.projectId ?? null);
  const [pending, setPending] = useState(false);
  const [editStart, setEditStart] = useState(false);
  const [startDraft, setStartDraft] = useState("");
  const lastSyncedRef = useRef(runningSyncKey(running));

  // When the running entry changes (start/stop, or a change from outside this
  // card such as the command palette), reset the local draft. Typing here does
  // not trip it: the stored description only changes on commit.
  useEffect(() => {
    const key = runningSyncKey(running);
    if (key !== lastSyncedRef.current) {
      setDraft(running?.description ?? "");
      setAllgemeines(running?.isAllgemeines ?? false);
      setCategory(running?.category ?? DEFAULT_CATEGORY);
      setProjectId(running?.projectId ?? null);
      setEditStart(false);
      lastSyncedRef.current = key;
    }
  }, [running]);

  function report({ warning }: timer.TimerOutcome) {
    if (warning) onToast(warning);
  }

  async function onStart() {
    if (pending) return;
    setPending(true);
    try {
      report(
        await timer.start({
          description: draft,
          isAllgemeines: allgemeines,
          category: allgemeines ? category : null,
          projectId,
        }),
      );
    } finally {
      setPending(false);
    }
  }

  /**
   * Continue a recent entry. Same semantics as the repeat button in the
   * history: `timer.resume` closes whatever is running and inserts a new row.
   * The draft, checkbox, category and project are not set here — the query
   * reload that follows changes `running.id`, and the sync effect above resets
   * them from the reloaded data.
   */
  async function pickRecent(entry: RecentEntry) {
    if (pending) return;
    setPending(true);
    try {
      report(await timer.resume(entry));
    } finally {
      setPending(false);
    }
  }

  async function onStop() {
    if (pending) return;
    setPending(true);
    try {
      report(await timer.stop());
    } finally {
      setPending(false);
    }
  }

  async function patchRunning(p: timer.RunningPatch) {
    report(await timer.patch(p));
  }

  async function flushDescription() {
    if (running && draft !== running.description) {
      await patchRunning({ kind: "description", description: draft });
    }
  }

  async function toggleAllgemeines(next: boolean) {
    setAllgemeines(next);
    if (running) {
      await patchRunning({
        kind: "allgemeines",
        isAllgemeines: next,
        category: next ? category : null,
      });
    }
  }

  async function changeCategory(next: AllgemeinesCategory) {
    setCategory(next);
    if (running && allgemeines) {
      await patchRunning({ kind: "category", category: next });
    }
  }

  async function changeProject(next: string | null) {
    setProjectId(next);
    if (running) {
      await patchRunning({ kind: "project", projectId: next });
    }
  }

  function beginEditStart() {
    if (!running) return;
    setStartDraft(toLocalInputValue(running.startedAt));
    setEditStart(true);
  }

  async function commitStartEdit() {
    if (!running) {
      setEditStart(false);
      return;
    }
    // A cleared time or date field leaves no valid value: keep the old start.
    if (startDraft.startsWith("T") || startDraft.endsWith("T")) {
      setEditStart(false);
      return;
    }
    const iso = fromLocalInputValue(startDraft);
    if (iso === running.startedAt) {
      setEditStart(false);
      return;
    }
    await patchRunning({ kind: "startedAt", startedAt: iso });
    setEditStart(false);
  }

  const playButton = (
    <button
      type="button"
      onClick={running ? onStop : onStart}
      disabled={pending}
      className={`flex ${variant.playButton} flex-shrink-0 items-center justify-center rounded-full text-white transition-opacity disabled:opacity-60`}
      style={{
        background: running ? "var(--neg)" : "var(--accent)",
      }}
      aria-label={running ? "Timer stoppen" : "Timer starten"}
    >
      {running ? (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-[20px] w-[20px]"
        >
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-[20px] w-[20px]"
        >
          <path d="M8 5v14l11-7z" />
        </svg>
      )}
    </button>
  );

  const description = (
    <DescriptionCombobox
      size={variant.description}
      value={draft}
      onChange={setDraft}
      onCommit={flushDescription}
      onEnter={() => {
        if (running) flushDescription();
        else onStart();
      }}
      onPick={pickRecent}
      recents={recents}
      optionTitle="Mit gleicher Beschreibung neu starten"
      placeholder={
        allgemeines
          ? "Worklogtext für Allgemeines"
          : "Woran arbeitest du?  ·  Format: Merksatz  TXR-1234  Worklogtext"
      }
    />
  );

  const clock = (
    <div
      className={`num text-[28px] font-bold tabular-nums ${variant.clock}`}
      style={{ color: running ? "var(--accent)" : "var(--text-3)" }}
    >
      {formatHms(running ? runningSeconds : 0)}
    </div>
  );

  const startControl =
    running &&
    (editStart ? (
      // Time first, date second: the label shows a time, so the first
      // keystrokes should change the time. Moving focus between the
      // two fields (or to "Abbrechen") does not commit yet.
      <span
        className={`flex items-center gap-2 ${variant.startEdit}`}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            commitStartEdit();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitStartEdit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setEditStart(false);
          }
        }}
      >
        <input
          type="time"
          aria-label="Startzeit"
          value={startDraft.slice(11)}
          autoFocus
          onChange={(e) =>
            setStartDraft(`${startDraft.slice(0, 10)}T${e.target.value}`)
          }
          className={`rounded-md border px-2 ${variant.startInput} text-[13px] outline-none`}
          style={startInputStyle}
        />
        <input
          type="date"
          aria-label="Startdatum"
          value={startDraft.slice(0, 10)}
          onChange={(e) =>
            setStartDraft(`${e.target.value}T${startDraft.slice(11)}`)
          }
          className={`rounded-md border px-2 ${variant.startInput} text-[13px] outline-none`}
          style={startInputStyle}
        />
        <button
          type="button"
          onClick={() => setEditStart(false)}
          className="text-[12px]"
          style={{ color: "var(--text-3)" }}
        >
          Abbrechen
        </button>
      </span>
    ) : (
      <button
        type="button"
        onClick={beginEditStart}
        className={`rounded-md border px-2 ${variant.startButton} text-[13px] font-semibold tabular-nums`}
        style={{
          background: "var(--surface-2)",
          borderColor: "var(--border-strong)",
          color: "var(--text)",
        }}
        title="Startzeit anpassen"
      >
        {formatRunningStart(running.startedAt)}
      </button>
    ));

  if (compactLayout) {
    return (
      <div>
        <CompactTimerHeader
          layout={compactLayout}
          running={running}
          runningSeconds={runningSeconds}
          playButton={playButton}
          clock={clock}
        />
        <div className="mt-3 flex">{description}</div>
        {/* Two keylines: captions in the first column, values in the second.
            The selects' labels are `contents`, so their parts join the grid. */}
        <div className="mt-3 grid grid-cols-[84px_minmax(0,1fr)] items-center gap-y-1 text-[13px] [&_select]:h-8 [&_select]:w-full">
          {running && (
            <>
              <span style={{ color: "var(--text-2)" }}>Gestartet</span>
              <div className="flex min-h-8 items-center">{startControl}</div>
            </>
          )}
          <ProjectSelect
            value={projectId}
            onChange={changeProject}
            description={draft}
            className="contents"
          />
          <span style={{ color: "var(--text-2)" }}>Buchung</span>
          <label className="flex h-8 items-center gap-2">
            <input
              type="checkbox"
              checked={allgemeines}
              onChange={(e) => toggleAllgemeines(e.target.checked)}
            />
            Allgemein, nicht nach Jira
          </label>
          {allgemeines && (
            <CategorySelect
              value={category}
              onChange={changeCategory}
              className="contents"
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <Card>
      <div className="flex items-center gap-4">
        {playButton}
        {description}
        {clock}
      </div>
      {running && (
        <div className="mt-3 flex items-center gap-2 text-[13px]">
          <span style={{ color: "var(--text-2)" }}>Gestartet</span>
          {startControl}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={allgemeines}
            onChange={(e) => toggleAllgemeines(e.target.checked)}
          />
          <span style={{ color: "var(--text-2)" }}>
            Als Allgemein speichern (nicht nach Jira buchen)
          </span>
        </label>
        {allgemeines && (
          <CategorySelect value={category} onChange={changeCategory} />
        )}
        <ProjectSelect value={projectId} onChange={changeProject} description={draft} />
      </div>
    </Card>
  );
}

type CompactLayout = {
  todayCommittedSeconds: number;
  dailyTargetMinutes: number;
  fullViewButton: ReactNode;
};

/** Where the compact timer differs from the full window's. */
const TIMER_VARIANT = {
  full: {
    playButton: "h-[52px] w-[52px]",
    clock: "min-w-[150px] text-center",
    description: "lg",
    startEdit: "flex-nowrap",
    startInput: "py-1",
    startButton: "py-0.5",
  },
  compact: {
    playButton: "h-11 w-11",
    clock: "leading-8",
    description: "field",
    // The caption column leaves the time and date fields too little room for one line.
    startEdit: "flex-wrap",
    startInput: "h-8",
    startButton: "h-8",
  },
} as const;

/** The compact timer's header: clock over today's total, and its progress bar. */
function CompactTimerHeader({
  layout,
  running,
  runningSeconds,
  playButton,
  clock,
}: {
  layout: CompactLayout;
  running: BuchenData["running"];
  runningSeconds: number;
  playButton: ReactNode;
  clock: ReactNode;
}) {
  const todayTotalSeconds = useTodayTotalSeconds(
    layout.todayCommittedSeconds,
    running,
    runningSeconds,
  );
  const progress = dayProgress(
    todayTotalSeconds,
    layout.dailyTargetMinutes * 60,
  );
  return (
    <>
      <div className="flex items-center gap-4">
        {playButton}
        <div className="flex flex-1 flex-col items-end">
          {clock}
          <div
            className="num text-[12px] leading-4 tabular-nums"
            style={{ color: "var(--text-2)" }}
          >
            Heute{" "}
            <b className="font-semibold" style={{ color: "var(--text)" }}>
              {formatHm(Math.floor(todayTotalSeconds / 60))}
            </b>{" "}
            von {formatHm(layout.dailyTargetMinutes)}
          </div>
        </div>
        <div className="self-start">{layout.fullViewButton}</div>
      </div>
      <div
        className="mt-3 h-1 overflow-hidden rounded-full"
        style={{ background: "var(--surface-2)" }}
      >
        <div
          className="h-full"
          style={{
            width: `${progress * 100}%`,
            background: progress >= 1 ? "var(--pos)" : "var(--accent)",
          }}
        />
      </div>
    </>
  );
}

/** The running entry's fields the timer card mirrors; changes reset its draft. */
function runningSyncKey(running: BuchenData["running"]): string {
  if (!running) return "";
  const { id, description, isAllgemeines, category, projectId } = running;
  return JSON.stringify([id, description, isAllgemeines, category, projectId]);
}

const startInputStyle = {
  background: "var(--surface-2)",
  borderColor: "var(--border-strong)",
  color: "var(--text)",
};

function formatRunningStart(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
  if (sameDay) return hhmm;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}. ${hhmm}`;
}

// ────────────────────────── Day section ─────────────────────────

function DaySection({
  day,
  jiraConfigured,
  forceBooking,
  onPlay,
  onEdit,
  onEditGroup,
  onSubmitJira,
}: {
  day: DayGroup;
  jiraConfigured: boolean;
  forceBooking: boolean;
  onPlay: PlayHandler;
  onEdit: (entry: EntryView) => void;
  onEditGroup: (group: DescGroup) => void;
  onSubmitJira: () => void;
}) {
  const bookable = bookableCount(day, forceBooking);
  return (
    <div className="mb-5" data-day-section={day.dayKey}>
      <div className="flex items-center justify-between px-1 pb-2">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold">{day.label}</span>
          {day.unsubmittedCount > 0 && (
            <Badge tone="open">{day.unsubmittedCount} offen</Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span
            className="num text-[13px] tabular-nums"
            style={{ color: "var(--text-2)" }}
          >
            {formatHms(day.totalSeconds)}
          </span>
          {bookable > 0 && jiraConfigured && (
            <button
              type="button"
              onClick={onSubmitJira}
              className="rounded-lg px-3 py-1.5 text-[12px] font-semibold text-white"
              style={{
                background: forceBooking ? "var(--neg)" : "var(--accent)",
              }}
            >
              Nach Jira buchen
            </button>
          )}
        </div>
      </div>

      <Card padded={false}>
        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {day.groups.map((g) => (
            <GroupRow
              key={descGroupKey(g)}
              group={g}
              onPlay={onPlay}
              onEdit={onEdit}
              onEditGroup={onEditGroup}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

function GroupRow({
  group,
  onPlay,
  onEdit,
  onEditGroup,
}: {
  group: DescGroup;
  onPlay: PlayHandler;
  onEdit: (entry: EntryView) => void;
  onEditGroup: (group: DescGroup) => void;
}) {
  const [open, setOpen] = useState(false);
  const isSingle = group.entries.length === 1;
  const singleEntry = isSingle ? group.entries[0] : null;
  const [pendingDelete, setPendingDelete] = useState(false);
  const confirm = useConfirm();
  const {
    key: colorKey,
    color,
    accent,
    soft,
  } = resolveGroupColor(useGroupColors(), group);
  const groupLabel = group.isAllgemeines
    ? `Allgemein · ${group.category ?? "—"}`
    : (group.issueKey ?? "kein Issue-Key");
  const projectSettings = useProjectSettings();
  const projectName =
    projectSettings && projectSettings.axaptaProjects.length > 1
      ? resolveProject(projectSettings, group.description, group.projectId)?.name
      : undefined;

  async function onDeleteSingle() {
    if (!singleEntry || pendingDelete) return;
    if (!(await confirm("Diesen Eintrag wirklich löschen?"))) return;
    setPendingDelete(true);
    try {
      await deleteEntry(singleEntry.id);
    } finally {
      setPendingDelete(false);
    }
  }

  return (
    <div>
      <div
        data-testid="group-row"
        data-group-color={color ?? "default"}
        className="flex items-center gap-3 px-4 py-3"
        style={{
          borderColor: "var(--border)",
          // Like a Kalender block, but only for a picked color: uncolored
          // rows stay neutral so the colored ones stand out. An inset shadow
          // instead of a border keeps the row content aligned.
          ...(color && {
            background: soft,
            boxShadow: `inset 3px 0 0 ${accent}`,
          }),
        }}
      >
        <button
          type="button"
          onClick={() => !isSingle && setOpen((v) => !v)}
          className="flex h-[22px] w-[22px] items-center justify-center rounded-md text-[11px] font-semibold"
          style={{
            background: "var(--surface-2)",
            color: "var(--text-2)",
            cursor: isSingle ? "default" : "pointer",
          }}
          aria-label={isSingle ? undefined : "Einträge anzeigen"}
        >
          {group.entries.length}
        </button>

        <div className="min-w-0 flex-1">
          <div className="text-[14px] truncate">
            {group.description || "(ohne Beschreibung)"}
          </div>
          <div className="flex items-center gap-2">
            {colorKey && (
              <GroupColorPicker
                groupKey={colorKey}
                isAllgemeines={group.isAllgemeines}
                label={groupLabel}
              />
            )}
            <div
              className="text-[12px] font-semibold"
              style={{
                color:
                  colorKey || group.isAllgemeines ? accent : "var(--text-3)",
              }}
            >
              {!group.isAllgemeines && group.issueKey ? (
                <IssueKeyLink issueKey={group.issueKey} />
              ) : (
                groupLabel
              )}
            </div>
            {projectName && (
              <div className="text-[12px]" style={{ color: "var(--text-3)" }}>
                · {projectName}
              </div>
            )}
          </div>
        </div>

        {group.isAllgemeines ? (
          <Badge tone="default">nicht buchen</Badge>
        ) : (
          <Badge tone={group.allSubmitted ? "booked" : "open"}>
            {group.allSubmitted ? "gebucht" : "offen"}
          </Badge>
        )}
        <div className="num text-[14px] font-semibold tabular-nums min-w-[78px] text-right">
          {formatHms(group.totalSeconds)}
        </div>
        <IconButton
          title="Mit gleicher Beschreibung neu starten"
          onClick={() =>
            onPlay(
              group.description,
              group.isAllgemeines,
              group.category,
              group.projectId ?? null,
            )
          }
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-[14px] w-[14px]">
            <path d="M8 5v14l11-7z" />
          </svg>
        </IconButton>
        {!singleEntry && (
          <IconButton title="Gruppe bearbeiten" onClick={() => onEditGroup(group)}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-[13px] w-[13px]"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4 12.5-12.5z" />
            </svg>
          </IconButton>
        )}
        {singleEntry && (
          <>
            <IconButton title="Bearbeiten" onClick={() => onEdit(singleEntry)}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-[13px] w-[13px]"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
            </IconButton>
            <IconButton title="Löschen" onClick={onDeleteSingle}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-[13px] w-[13px]"
              >
                <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" />
              </svg>
            </IconButton>
          </>
        )}
      </div>

      {open && !isSingle && (
        <div style={{ background: "var(--surface-2)" }}>
          {group.entries.map((e) => (
            <EntryRow key={e.id} entry={e} onEdit={onEdit} />
          ))}
        </div>
      )}
    </div>
  );
}

function EntryRow({
  entry,
  onEdit,
}: {
  entry: EntryView;
  onEdit: (entry: EntryView) => void;
}) {
  const [pending, setPending] = useState(false);
  const confirm = useConfirm();
  async function onDelete() {
    if (pending) return;
    if (!(await confirm("Diesen Eintrag wirklich löschen?"))) return;
    setPending(true);
    try {
      await deleteEntry(entry.id);
    } finally {
      setPending(false);
    }
  }
  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 pl-12 text-[13px]"
      style={{ color: "var(--text-2)" }}
    >
      <div className="flex-1 num">
        {clockTime(entry.startedAt)} – {entry.endedAt ? clockTime(entry.endedAt) : "…"}
      </div>
      <div className="num font-semibold" style={{ color: "var(--text)" }}>
        {formatHms(entry.effectiveSeconds)}
      </div>
      <IconButton title="Bearbeiten" onClick={() => onEdit(entry)}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-[13px] w-[13px]"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4 12.5-12.5z" />
        </svg>
      </IconButton>
      <IconButton title="Löschen" onClick={onDelete}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-[13px] w-[13px]"
        >
          <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" />
        </svg>
      </IconButton>
    </div>
  );
}

// ───────────────────────────── UI bits ─────────────────────────────

function IconButton({
  children,
  onClick,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="flex h-[30px] w-[30px] items-center justify-center rounded-md border transition-colors"
      style={{
        borderColor: "var(--border-strong)",
        background: "var(--surface)",
        color: "var(--text-2)",
      }}
    >
      {children}
    </button>
  );
}

// ───────────────────────── Manual entry dialog ─────────────────────

function ManualEntryDialog({
  onClose,
  recents,
}: {
  onClose: () => void;
  recents: RecentEntry[];
}) {
  const [description, setDescription] = useState("");
  const [startedAt, setStartedAt] = useState(defaultStartedAt());
  const [endedAt, setEndedAt] = useState(defaultEndedAt());
  const [isAllgemeines, setIsAllgemeines] = useState(false);
  const [category, setCategory] = useState<AllgemeinesCategory>(DEFAULT_CATEGORY);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSave() {
    setPending(true);
    setError(null);
    try {
      const res = await createManualEntry({
        description,
        startedAt: fromLocalInputValue(startedAt),
        endedAt: fromLocalInputValue(endedAt),
        isAllgemeines,
        category: isAllgemeines ? category : null,
        projectId,
      });
      if (res.ok) onClose();
      else setError(res.message ?? "Speichern fehlgeschlagen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Eintrag manuell anlegen" onClose={onClose}>
      <div className="space-y-3.5">
        <DescriptionField
          value={description}
          onChange={setDescription}
          onPick={(recent) => {
            setDescription(recent.description);
            setIsAllgemeines(recent.isAllgemeines);
            setCategory(recent.category ?? DEFAULT_CATEGORY);
            setProjectId(recent.projectId ?? null);
          }}
          recents={recents}
          isAllgemeines={isAllgemeines}
        />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={isAllgemeines}
              onChange={(e) => setIsAllgemeines(e.target.checked)}
            />
            <span style={{ color: "var(--text-2)" }}>
              Als Allgemein speichern (nicht nach Jira buchen)
            </span>
          </label>
          {isAllgemeines && (
            <CategorySelect value={category} onChange={setCategory} />
          )}
          <ProjectSelect value={projectId} onChange={setProjectId} description={description} />
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          <Field label="Beginn">
            <TextInput type="datetime-local" value={startedAt} onChange={setStartedAt} />
          </Field>
          <Field label="Ende">
            <TextInput type="datetime-local" value={endedAt} onChange={setEndedAt} />
          </Field>
        </div>
        {error && (
          <div className="text-[13px]" style={{ color: "var(--neg)" }}>
            {error}
          </div>
        )}
        <div className="flex justify-end gap-2.5 pt-2">
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" onClick={onSave} disabled={pending}>
            Speichern
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ───────────────────────── Jira submit dialog ──────────────────────

function JiraSubmitDialog({
  scope,
  bookingMode,
  forceBooking,
  onClose,
}: {
  scope: JiraScope;
  bookingMode: "grouped" | "individual";
  forceBooking: boolean;
  onClose: () => void;
}) {
  const [plan, setPlan] = useState<DayBookingPlan | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loader =
      scope.kind === "all"
        ? previewAllOpenBooking()
        : previewDayBooking(scope.dayKey);
    loader.then((p) => {
      if (!cancelled) setPlan(p);
    });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  async function onConfirm() {
    setPending(true);
    try {
      const res =
        scope.kind === "all"
          ? await submitAllOpenToJira()
          : await submitDayToJira(scope.dayKey);
      setResult(res);
    } finally {
      setPending(false);
    }
  }

  const title =
    scope.kind === "all"
      ? "Alle offenen Einträge nach Jira buchen"
      : `Nach Jira buchen — ${scope.label}`;

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3">
        <div className="text-[12px]" style={{ color: "var(--text-2)" }}>
          Modus:{" "}
          {bookingMode === "grouped"
            ? "Einträge gleicher Beschreibung werden gebündelt."
            : "Jeder Eintrag wird einzeln als Worklog gebucht."}
        </div>

        {forceBooking && (
          <div
            className="rounded-lg border px-3 py-2 text-[12.5px] font-semibold"
            style={{
              background: "var(--neg-soft)",
              borderColor: "var(--neg)",
              color: "var(--neg)",
            }}
          >
            Force-Buchung: Auch bereits gebuchte Einträge werden erneut nach Jira
            übertragen — das kann zu doppelten Worklogs führen.
          </div>
        )}

        {plan === null ? (
          <div className="text-[13px]" style={{ color: "var(--text-2)" }}>
            Vorschau wird geladen…
          </div>
        ) : (
          <>
            <div>
              <div
                className="text-[11px] uppercase tracking-wider pb-1.5"
                style={{ color: "var(--text-3)" }}
              >
                Worklogs ({plan.worklogs.length})
              </div>
              {plan.worklogs.length === 0 ? (
                <div className="text-[13px]" style={{ color: "var(--text-2)" }}>
                  Nichts zu buchen.
                </div>
              ) : (
                <div
                  className="rounded-lg border divide-y"
                  style={{
                    background: "var(--surface-2)",
                    borderColor: "var(--border)",
                  }}
                >
                  {plan.worklogs.map((w, i) => (
                    <div key={i} className="px-3 py-2 text-[13px]">
                      <div className="flex items-center justify-between">
                        <IssueKeyLink
                          issueKey={w.issueKey}
                          className="font-semibold"
                          style={{ color: "var(--accent)" }}
                        />
                        <span className="num font-semibold tabular-nums">
                          {w.timeSpent}
                        </span>
                      </div>
                      {w.comment && (
                        <div
                          className="text-[12px] mt-0.5"
                          style={{ color: "var(--text-2)" }}
                        >
                          {w.comment}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {plan.skipped.length > 0 && (
              <div>
                <div
                  className="text-[11px] uppercase tracking-wider pb-1.5"
                  style={{ color: "var(--text-3)" }}
                >
                  Übersprungen ({plan.skipped.length})
                </div>
                <div
                  className="rounded-lg border divide-y"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
                >
                  {plan.skipped.map((s, i) => (
                    <div key={i} className="px-3 py-2 text-[12.5px]">
                      <div className="truncate">{s.description}</div>
                      <div style={{ color: "var(--warn)" }}>{s.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {result && (
          <div
            className="rounded-lg border p-3 text-[13px]"
            style={{
              background: result.ok ? "var(--pos-soft)" : "var(--neg-soft)",
              borderColor: result.ok ? "var(--pos)" : "var(--neg)",
              color: result.ok ? "var(--pos)" : "var(--neg)",
            }}
          >
            <div className="font-semibold mb-1">
              {result.ok
                ? `Erfolgreich gebucht: ${result.bookedWorklogs} Worklog(s), ${result.bookedEntries} Eintrag/Einträge.`
                : result.message ?? "Buchung mit Fehlern."}
            </div>
            {result.errors.map((e, i) => (
              <div key={i} className="text-[12px]">
                {e}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <Button onClick={onClose}>
            {result?.ok ? "Schließen" : "Abbrechen"}
          </Button>
          {!result?.ok && (
            <Button
              variant="primary"
              onClick={onConfirm}
              disabled={
                pending || plan === null || plan.worklogs.length === 0
              }
            >
              {pending ? "Buche…" : "Jetzt buchen"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

