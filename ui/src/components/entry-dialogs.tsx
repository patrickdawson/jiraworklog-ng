/**
 * Entry form bits and dialogs shared by Buchen and Kalender.
 */

import { useId, useState, type ReactNode } from "react";
import { useConfirm } from "@/components/confirm-dialog";
import { DescriptionCombobox } from "@/components/description-combobox";
import type { AllgemeinesCategory } from "@/bindings";
import { ALLGEMEINES_CATEGORIES } from "@/lib/categories";
import {
  createManualEntry,
  deleteEntry,
  updateEntries,
  updateEntry,
} from "@/lib/actions";
import type { DescGroup, EntryView, RecentEntry } from "@/lib/entries";
import { GroupColorPicker } from "@/components/group-color-picker";
import { IssueKeyLink } from "@/components/issue-key-link";
import { groupColorKey } from "@/lib/group-color";
import { resolveProject, useProjectSettings } from "@/lib/projects";

export const DEFAULT_CATEGORY: AllgemeinesCategory = "Projektorganisation";

const SELECT_LABEL_CLASS = "flex items-center gap-2 text-[13px]";

/** Small labelled dropdown for picking an Allgemeines report category. */
export function CategorySelect({
  value,
  onChange,
  disabled,
  className = SELECT_LABEL_CLASS,
}: {
  value: AllgemeinesCategory;
  onChange: (category: AllgemeinesCategory) => void;
  disabled?: boolean;
  /** The label's classes; `contents` lets a grid place caption and dropdown. */
  className?: string;
}) {
  return (
    <label className={className}>
      <span style={{ color: "var(--text-2)" }}>Kategorie</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as AllgemeinesCategory)}
        className="rounded-md border px-2 py-1 text-[13px] outline-none"
        style={{
          background: "var(--surface-2)",
          borderColor: "var(--border-strong)",
          color: "var(--text)",
        }}
      >
        {ALLGEMEINES_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Dropdown for the Axapta project of an entry: "Automatisch" (`null`, named
 * after the project it resolves to) or one picked by hand. Hidden while there
 * is only one project.
 */
export function ProjectSelect({
  value,
  onChange,
  description,
  disabled,
  className = SELECT_LABEL_CLASS,
}: {
  value: string | null;
  onChange: (projectId: string | null) => void;
  /** The entry's live text, for the automatic assignment. */
  description: string;
  disabled?: boolean;
  /** The label's classes; `contents` lets a grid place caption and dropdown. */
  className?: string;
}) {
  const settings = useProjectSettings();
  if (!settings || settings.axaptaProjects.length < 2) return null;
  const projects = settings.axaptaProjects;
  const auto = resolveProject(settings, description, null);
  const selected = projects.some((p) => p.id === value) ? value! : "";
  return (
    <label className={className}>
      <span style={{ color: "var(--text-2)" }}>Projekt</span>
      <select
        value={selected}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
        className="rounded-md border px-2 py-1 text-[13px] outline-none"
        style={{
          background: "var(--surface-2)",
          borderColor: "var(--border-strong)",
          color: "var(--text)",
        }}
      >
        <option value="">Automatisch ({auto?.name})</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Button({
  children,
  onClick,
  variant = "default",
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const styles =
    variant === "primary"
      ? { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" }
      : variant === "danger"
        ? {
            background: "var(--surface)",
            color: "var(--neg)",
            borderColor: "var(--neg)",
          }
        : {
            background: "var(--surface)",
            color: "var(--text)",
            borderColor: "var(--border-strong)",
          };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition-opacity disabled:opacity-60"
      style={styles}
    >
      {children}
    </button>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-lg)",
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="text-[15px] font-semibold">{title}</div>
          <button
            type="button"
            onClick={onClose}
            className="text-[18px]"
            style={{ color: "var(--text-3)" }}
            aria-label="Schließen"
          >
            ×
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ───────────────────────── Datetime helpers ─────────────────────────

export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate(),
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(value: string): string {
  return new Date(value).toISOString();
}

export function defaultStartedAt(): string {
  const d = new Date();
  d.setHours(d.getHours() - 1, d.getMinutes(), 0, 0);
  return toLocalInputValue(d.toISOString());
}

export function defaultEndedAt(): string {
  return toLocalInputValue(new Date().toISOString());
}

/**
 * The "Beschreibung" field of the entry dialogs, with the recent-entries
 * suggestions of the timer. Picking a suggestion only fills the form: the
 * description, the Allgemeines flag and the category. Nothing is saved yet.
 */
export function DescriptionField({
  value,
  onChange,
  onPick,
  recents,
  isAllgemeines,
}: {
  value: string;
  onChange: (value: string) => void;
  onPick: (entry: RecentEntry) => void;
  recents: RecentEntry[];
  isAllgemeines: boolean;
}) {
  const id = useId();
  return (
    <Field label="Beschreibung" htmlFor={id}>
      <DescriptionCombobox
        id={id}
        size="md"
        value={value}
        onChange={onChange}
        onPick={onPick}
        recents={recents}
        optionTitle="Beschreibung übernehmen"
        placeholder={
          isAllgemeines
            ? "Worklogtext für Allgemeines"
            : "Merksatz  TXR-1234  Worklogtext"
        }
      />
    </Field>
  );
}

// ───────────────────────── Edit entry dialog ───────────────────────

/** Time range for a new entry, e.g. a Kalender gap. ISO strings. */
export type EntryDraft = { startedAt: string; endedAt: string };

/**
 * Edits an existing `entry`, or creates a new one from a `draft` time range.
 * Create mode has no delete button.
 */
export function EditEntryDialog({
  onClose,
  recents,
  ...target
}: ({ entry: EntryView } | { draft: EntryDraft }) & {
  onClose: () => void;
  recents: RecentEntry[];
}) {
  const entry = "entry" in target ? target.entry : null;
  const draft = "draft" in target ? target.draft : null;
  const [description, setDescription] = useState(entry?.description ?? "");
  const [startedAt, setStartedAt] = useState(
    toLocalInputValue(entry?.startedAt ?? draft!.startedAt),
  );
  const [endedAt, setEndedAt] = useState(() => {
    const end = entry ? entry.endedAt : draft!.endedAt;
    return end ? toLocalInputValue(end) : defaultEndedAt();
  });
  const [isAllgemeines, setIsAllgemeines] = useState(entry?.isAllgemeines ?? false);
  const [category, setCategory] = useState<AllgemeinesCategory>(
    entry?.category ?? DEFAULT_CATEGORY,
  );
  const [projectId, setProjectId] = useState<string | null>(entry?.projectId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const confirm = useConfirm();
  // The issue key comes from the saved entry: parsing the live description
  // needs the project keys, which the dialog does not have.
  const colorKey = groupColorKey({
    isAllgemeines,
    category: isAllgemeines ? category : null,
    issueKey: entry?.issueKey,
  });
  const colorLabel = isAllgemeines ? category : (entry?.issueKey ?? "");

  function onPick(recent: RecentEntry) {
    setDescription(recent.description);
    setIsAllgemeines(recent.isAllgemeines);
    setCategory(recent.category ?? DEFAULT_CATEGORY);
    setProjectId(recent.projectId ?? null);
  }

  async function onSave() {
    setPending(true);
    setError(null);
    try {
      const input = {
        projectId,
        description,
        startedAt: fromLocalInputValue(startedAt),
        endedAt: fromLocalInputValue(endedAt),
        isAllgemeines,
        category: isAllgemeines ? category : null,
      };
      const res = entry
        ? await updateEntry(entry.id, input)
        : await createManualEntry(input);
      if (res.ok) onClose();
      else setError(res.message ?? "Speichern fehlgeschlagen.");
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!entry) return;
    if (!(await confirm("Diesen Eintrag wirklich löschen?"))) return;
    setPending(true);
    try {
      await deleteEntry(entry.id);
      onClose();
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title={entry ? "Eintrag bearbeiten" : "Eintrag anlegen"} onClose={onClose}>
      <div className="space-y-3.5">
        <DescriptionField
          value={description}
          onChange={setDescription}
          onPick={onPick}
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
          {colorKey && (
            <div className="flex items-center gap-2 text-[13px]">
              <GroupColorPicker
                groupKey={colorKey}
                isAllgemeines={isAllgemeines}
                label={colorLabel}
              />
              <span style={{ color: "var(--text-2)" }}>
                Farbe für{" "}
                {!isAllgemeines && entry?.issueKey ? (
                  <IssueKeyLink issueKey={entry.issueKey} />
                ) : (
                  colorLabel
                )}
              </span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          <Field label="Beginn">
            <TextInput type="datetime-local" value={startedAt} onChange={setStartedAt} />
          </Field>
          <Field label="Ende">
            <TextInput type="datetime-local" value={endedAt} onChange={setEndedAt} />
          </Field>
        </div>
        {entry?.submittedAt && (
          <div className="text-[12px]" style={{ color: "var(--text-3)" }}>
            Bereits nach Jira übertragen ({entry.jiraIssueKey}). Änderungen wirken nur lokal.
          </div>
        )}
        {error && (
          <div className="text-[13px]" style={{ color: "var(--neg)" }}>
            {error}
          </div>
        )}
        <div className="flex justify-between gap-2.5 pt-2">
          {entry ? (
            <Button variant="danger" onClick={onDelete} disabled={pending}>
              Löschen
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2.5">
            <Button onClick={onClose}>Abbrechen</Button>
            <Button variant="primary" onClick={onSave} disabled={pending}>
              Speichern
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ───────────────────────── Edit group dialog ───────────────────────

/**
 * Changes the description, Allgemeines flag, category and project of every
 * entry in a Buchen group at once. Times stay as they are.
 */
export function EditGroupDialog({
  group,
  recents,
  onClose,
}: {
  group: DescGroup;
  recents: RecentEntry[];
  onClose: () => void;
}) {
  const [description, setDescription] = useState(group.description);
  const [isAllgemeines, setIsAllgemeines] = useState(group.isAllgemeines);
  const [category, setCategory] = useState<AllgemeinesCategory>(
    group.category ?? DEFAULT_CATEGORY,
  );
  const [projectId, setProjectId] = useState<string | null>(group.projectId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const count = group.entries.length;
  const submittedCount = group.entries.filter((e) => e.submittedAt).length;

  function onPick(recent: RecentEntry) {
    setDescription(recent.description);
    setIsAllgemeines(recent.isAllgemeines);
    setCategory(recent.category ?? DEFAULT_CATEGORY);
    setProjectId(recent.projectId ?? null);
  }

  async function onSave() {
    setPending(true);
    setError(null);
    try {
      const res = await updateEntries(
        group.entries.map((e) => e.id),
        {
          description,
          isAllgemeines,
          category: isAllgemeines ? category : null,
          projectId,
        },
      );
      if (res.ok) onClose();
      else setError(res.message ?? "Speichern fehlgeschlagen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Gruppe bearbeiten" onClose={onClose}>
      <div className="space-y-3.5">
        <DescriptionField
          value={description}
          onChange={setDescription}
          onPick={onPick}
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
        <div className="text-[13px]" style={{ color: "var(--text-2)" }}>
          Gilt für {count} Einträge.
        </div>
        {submittedCount > 0 && (
          <div className="text-[12px]" style={{ color: "var(--text-3)" }}>
            {submittedCount === 1
              ? "1 Eintrag ist"
              : `${submittedCount} Einträge sind`}{" "}
            bereits nach Jira übertragen. Änderungen wirken nur lokal.
          </div>
        )}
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

// ───────────────────────────── Form bits ───────────────────────────

/**
 * A labelled form field. With `htmlFor` the label points at the control
 * instead of wrapping it — needed for the description combo box, whose
 * suggestion list must not become part of the input's label.
 */
export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  if (htmlFor) {
    return (
      <div>
        <label
          htmlFor={htmlFor}
          className="block text-[12px] mb-1.5"
          style={{ color: "var(--text-2)" }}
        >
          {label}
        </label>
        {children}
      </div>
    );
  }
  return (
    <label className="block">
      <div className="text-[12px] mb-1.5" style={{ color: "var(--text-2)" }}>
        {label}
      </div>
      {children}
    </label>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border px-3 py-2 text-[13px] outline-none"
      style={{
        background: "var(--surface-2)",
        borderColor: "var(--border-strong)",
        color: "var(--text)",
      }}
    />
  );
}
