import { useQuery } from "@tanstack/react-query";
import { commands, type AxaptaProject } from "@/bindings";
import { orThrow } from "@/lib/query";

export type { AxaptaProject };

/** What picking an Axapta project needs from the settings. */
export type ProjectSettings = { axaptaProjects: AxaptaProject[]; jiraProjectKeys: string[] };

/** The settings' project list and Jira keys; undefined while loading. */
export function useProjectSettings(): ProjectSettings | undefined {
  const { data } = useQuery({
    queryKey: ["settings"],
    queryFn: () => orThrow(commands.getSettings()),
  });
  return data;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The project an entry belongs to, like `resolve_project` in Rust: the picked
 * one while it exists, else the one its issue's Jira key is assigned to, else
 * the first. The issue key is found like `parse_description`: the last one wins.
 */
export function resolveProject(
  s: ProjectSettings,
  description: string,
  projectId: string | null | undefined,
): AxaptaProject | undefined {
  const projects = s.axaptaProjects;
  const picked = projects.find((p) => p.id === projectId);
  if (picked) return picked;
  const keys = s.jiraProjectKeys.map((k) => k.trim()).filter(Boolean).map(escapeRegExp);
  if (keys.length > 0) {
    const m = new RegExp(`(.*)((?:${keys.join("|")})-[0-9]+)`, "i").exec(description);
    const key = m?.[2].toUpperCase().replace(/-[0-9]+$/, "");
    const mapped = key && projects.find((p) => p.jiraKeys.includes(key));
    if (mapped) return mapped;
  }
  return projects[0];
}
