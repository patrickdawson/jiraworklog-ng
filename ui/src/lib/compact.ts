// The compact mode (src-tauri/src/compact.rs): a small window with only the
// timer and the last entries. The shell owns the state; the UI follows it.
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { commands } from "@/bindings";
import { desktop } from "@/lib/desktop";
import { queryClient } from "@/lib/query";

const KEY = ["compact"];

/** Whether the compact mode is on; follows changes from the menu and shortcut. */
export function useCompactMode(): boolean {
  const query = useQuery({ queryKey: KEY, queryFn: () => commands.getCompactMode() });
  useEffect(
    () => desktop.onCompactChanged((on) => queryClient.setQueryData(KEY, on)),
    [],
  );
  return query.data ?? false;
}

export function toggleCompactMode(): Promise<void> {
  return commands.toggleCompactMode();
}

/** Back to the full window; safe to call twice or when already full. */
export function leaveCompactMode(): Promise<void> {
  return commands.leaveCompactMode();
}
