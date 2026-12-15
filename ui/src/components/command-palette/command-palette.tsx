import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { commands, type AllgemeinesCategory } from "@/bindings";
import { useToast } from "@/components/toast";
import { ALLGEMEINES_CATEGORIES } from "@/lib/categories";
import { toggleCompactMode, useCompactMode } from "@/lib/compact";
import { guardedNavigate } from "@/lib/navigation";
import { resolveProject, useProjectSettings } from "@/lib/projects";
import { orThrow } from "@/lib/query";
import {
  GROUP_BUCHEN,
  GROUP_RECENTS,
  GROUP_RUNNING,
  GROUP_TIMER,
  GROUP_VIEW,
  PALETTE_ACTIONS,
  patchAndReport,
  startAndReport,
  startRecent,
  type BuchenDialog,
  type PaletteContext,
  type SubPage,
} from "./actions";

/** Must match DEFAULT_HISTORY_DAYS: shares the Buchen page's cached query. */
const HISTORY_DAYS = 30;

const GROUP_ORDER = [GROUP_TIMER, GROUP_RUNNING, GROUP_BUCHEN, GROUP_VIEW];

const PAGE_PLACEHOLDER: Record<SubPage | "main", string> = {
  main: "Aktion suchen oder Text eingeben, um einen Timer zu starten…",
  description: "Neue Beschreibung",
  category: "Kategorie suchen…",
  project: "Projekt suchen…",
};

/** Ctrl+P, as WebView2 reports it; Shift/Alt variants stay free. */
function isPaletteKey(e: KeyboardEvent): boolean {
  return e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.key.toLowerCase() === "p";
}

/**
 * The command palette (Ctrl+P): runs the daily actions from the keyboard.
 * The actions are data (./actions.ts); this component lists, filters and
 * runs them, and hosts the second steps that need input.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  /** Closes and gives the focus back to where it was before opening. */
  const close = useCallback(() => {
    setOpen(false);
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target?.isConnected) target.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!isPaletteKey(e)) return;
      // Also keeps WebView2 from opening its print dialog.
      e.preventDefault();
      if (e.repeat) return;
      if (open) {
        close();
        return;
      }
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  if (!open) return null;
  return <Palette onClose={close} />;
}

function Palette({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const settings = useProjectSettings();
  const compact = useCompactMode();
  const buchen = useQuery({
    queryKey: ["buchen", HISTORY_DAYS],
    queryFn: () => orThrow(commands.buchenData(HISTORY_DAYS)),
  });
  const [page, setPage] = useState<SubPage | "main">("main");
  const [search, setSearch] = useState("");
  const busyRef = useRef(false);

  const data = buchen.data;
  const running = data?.running ?? null;

  function openBuchenDialog(dialog: BuchenDialog) {
    // Keep the history window when already on Buchen.
    const params = new URLSearchParams(location.pathname === "/" ? location.search : "");
    params.set("open", dialog);
    guardedNavigate(navigate, `/?${params}`);
    // The dialogs live on the Buchen page, which needs the full window.
    if (compact) void toggleCompactMode();
  }

  const ctx: PaletteContext = {
    running,
    recents: data?.recents ?? [],
    openBookableCount: data?.openBookableCount ?? 0,
    jiraConfigured: data?.config.jiraConfigured ?? false,
    hasProjectChoice: (settings?.axaptaProjects.length ?? 0) >= 2,
    toast,
    openBuchenDialog,
  };

  /** Closes the palette, then runs the action and reports a failure. */
  async function run(action: () => Promise<void> | void) {
    if (busyRef.current) return;
    busyRef.current = true;
    onClose();
    try {
      await action();
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), "warn");
    }
  }

  function goTo(next: SubPage) {
    setPage(next);
    setSearch(next === "description" ? (running?.description ?? "") : "");
  }

  function back() {
    setPage("main");
    setSearch("");
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      if (page === "main") onClose();
      else back();
    } else if (e.key === "Backspace" && page !== "main" && search === "") {
      e.preventDefault();
      back();
    }
  }

  // A second step only makes sense while the entry it changes still runs.
  const effectivePage = page !== "main" && !running ? "main" : page;
  const visible = PALETTE_ACTIONS.filter((a) => a.when?.(ctx) ?? true);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center px-4 pt-24"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onMouseDown={() => onClose()}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-lg)",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Befehlspalette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Command
          label="Befehlspalette"
          loop
          shouldFilter={effectivePage !== "description"}
          onKeyDown={onKeyDown}
        >
          <Command.Input
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder={PAGE_PLACEHOLDER[effectivePage]}
            className="w-full border-b bg-transparent px-4 py-3 text-[14px] outline-none"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          />
          <Command.List className="max-h-[360px] overflow-y-auto p-1.5">
            {effectivePage === "main" && (
              <>
                {search.trim() !== "" && (
                  <Item
                    value="timer.start-text"
                    forceMount
                    onSelect={() => run(() => startAndReport(ctx, search.trim()))}
                  >
                    Timer starten: „{search.trim()}“
                  </Item>
                )}
                {GROUP_ORDER.map((group) => {
                  const actions = visible.filter((a) => a.group === group);
                  if (actions.length === 0) return null;
                  return (
                    <Group key={group} heading={group}>
                      {actions.map((a) => (
                        <Item
                          key={a.id}
                          value={a.id}
                          keywords={[a.label(ctx), ...(a.keywords?.(ctx) ?? [])]}
                          onSelect={() =>
                            "page" in a ? goTo(a.page) : run(() => a.run(ctx))
                          }
                        >
                          {a.label(ctx)}
                        </Item>
                      ))}
                    </Group>
                  );
                })}
                {ctx.recents.length > 0 && (
                  <Group heading={GROUP_RECENTS}>
                    {ctx.recents.map((r) => (
                      <Item
                        key={r.key}
                        value={`recent.start ${r.key}`}
                        keywords={[r.description, r.issueKey ?? ""]}
                        onSelect={() => run(() => startRecent(ctx, r))}
                        hint={r.isAllgemeines ? `Allgemein · ${r.category ?? ""}` : r.issueKey}
                      >
                        {r.description || "(ohne Beschreibung)"}
                      </Item>
                    ))}
                  </Group>
                )}
              </>
            )}

            {effectivePage === "description" && (
              <Item
                value="running.description.save"
                onSelect={() => {
                  const text = search;
                  void run(async () => {
                    await patchAndReport(ctx, { kind: "description", description: text }, "Beschreibung geändert");
                  });
                }}
              >
                Beschreibung übernehmen
              </Item>
            )}

            {effectivePage === "category" && (
              <>
                <Command.Empty className="px-3 py-2 text-[13px]" style={{ color: "var(--text-3)" }}>
                  Keine passende Kategorie
                </Command.Empty>
                {ALLGEMEINES_CATEGORIES.map((c: AllgemeinesCategory) => (
                  <Item
                    key={c}
                    value={c}
                    hint={running?.category === c ? "aktuell" : undefined}
                    onSelect={() =>
                      run(async () => {
                        await patchAndReport(ctx, { kind: "category", category: c }, `Kategorie: ${c}`);
                      })
                    }
                  >
                    {c}
                  </Item>
                ))}
              </>
            )}

            {effectivePage === "project" && settings && (
              <>
                <Command.Empty className="px-3 py-2 text-[13px]" style={{ color: "var(--text-3)" }}>
                  Kein passendes Projekt
                </Command.Empty>
                <Item
                  value="project.auto"
                  keywords={["Automatisch"]}
                  hint={running?.projectId == null ? "aktuell" : undefined}
                  onSelect={() =>
                    run(async () => {
                      await patchAndReport(ctx, { kind: "project", projectId: null }, "Projekt: automatisch");
                    })
                  }
                >
                  Automatisch ({resolveProject(settings, running?.description ?? "", null)?.name})
                </Item>
                {settings.axaptaProjects.map((p) => (
                  <Item
                    key={p.id}
                    value={`project ${p.id}`}
                    keywords={[p.name]}
                    hint={running?.projectId === p.id ? "aktuell" : undefined}
                    onSelect={() =>
                      run(async () => {
                        await patchAndReport(ctx, { kind: "project", projectId: p.id }, `Projekt: ${p.name}`);
                      })
                    }
                  >
                    {p.name}
                  </Item>
                ))}
              </>
            )}
          </Command.List>
          <div
            className="border-t px-4 py-2 text-[11px]"
            style={{ borderColor: "var(--border)", color: "var(--text-3)" }}
          >
            ↑↓ auswählen · Enter ausführen ·{" "}
            {effectivePage === "main" ? "Esc schließen" : "Esc zurück"}
          </div>
        </Command>
      </div>
    </div>
  );
}

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <Command.Group
      heading={heading}
      className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[var(--text-3)]"
    >
      {children}
    </Command.Group>
  );
}

function Item({
  value,
  keywords,
  onSelect,
  forceMount,
  hint,
  children,
}: {
  value: string;
  keywords?: string[];
  onSelect: () => void;
  forceMount?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Command.Item
      value={value}
      keywords={keywords}
      onSelect={onSelect}
      forceMount={forceMount}
      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] data-[selected=true]:bg-[var(--accent-soft)]"
      style={{ color: "var(--text)" }}
    >
      <span className="truncate">{children}</span>
      {hint && (
        <span className="flex-shrink-0 text-[12px]" style={{ color: "var(--text-3)" }}>
          {hint}
        </span>
      )}
    </Command.Item>
  );
}
