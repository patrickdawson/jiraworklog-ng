import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { desktop } from "@/lib/desktop";
import { guardedNavigate } from "@/lib/navigation";
import { reloadAll } from "@/lib/query";
import { listenForMenuShortcuts } from "@/lib/shortcuts";
import { discardWarning } from "@/lib/timer";

/**
 * Bridges shell events into the UI: reloads the data when the running timer
 * changes (and warns when the tray threw an entry away), opens the routes
 * picked in the app menu, and sends external links to the default browser
 * instead of navigating the app window away.
 * It also catches the app menu's keyboard shortcuts.
 */
export function DesktopBridge() {
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const offTimer = desktop.onTimerChanged((discarded) => {
      reloadAll();
      if (discarded) toast(discardWarning(discarded), "warn");
    });
    const offNavigate = desktop.onNavigate((path) => {
      guardedNavigate(navigate, path);
    });

    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if (!/^https?:/i.test(a.href) || a.origin === window.location.origin) return;
      e.preventDefault();
      void openUrl(a.href);
    }
    // Capture phase: links such as IssueKeyLink stop propagation so the rows
    // around them do not react, which would hide the click from a bubbling
    // listener.
    document.addEventListener("click", onClick, true);
    const offShortcuts = listenForMenuShortcuts();

    return () => {
      offTimer();
      offNavigate();
      offShortcuts();
      document.removeEventListener("click", onClick, true);
    };
  }, [navigate, toast]);

  return null;
}
