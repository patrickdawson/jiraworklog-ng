import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { HashRouter, Route, Routes } from "react-router";
import { commands } from "@/bindings";
import { AwayDialog } from "@/components/away-dialog";
import { CommandPalette } from "@/components/command-palette/command-palette";
import { CompactView } from "@/components/compact-view";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { DesktopBridge } from "@/components/desktop-bridge";
import { JiraUrlProvider } from "@/components/issue-key-link";
import { Sidebar } from "@/components/sidebar";
import { ToastProvider } from "@/components/toast";
import { useCompactMode } from "@/lib/compact";
import { orThrow, queryClient } from "@/lib/query";
import { AbwesenheitenPage } from "@/pages/abwesenheiten";
import { AuswertungPage } from "@/pages/auswertung";
import { BuchenPage } from "@/pages/buchen";
import { EinstellungenPage } from "@/pages/einstellungen";
import { HilfePage } from "@/pages/hilfe";
import { WasIstNeuPage } from "@/pages/hilfe-neu";
import { KalenderPage } from "@/pages/kalender";

/** The app frame: what the Next app's root layout rendered around each page. */
function Layout() {
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: () => orThrow(commands.getSettings()),
  });
  const themeMode = settings.data?.themeMode ?? "system";
  const jiraUrl = settings.data?.jiraUrl ?? "";
  const compact = useCompactMode();

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
  }, [themeMode]);

  return (
    <ConfirmProvider>
      <ToastProvider>
      <DesktopBridge />
      <CommandPalette />
      <AwayDialog />
      <JiraUrlProvider jiraUrl={jiraUrl}>
        {compact ? (
          <CompactView />
        ) : (
        <div className="grid min-h-screen grid-cols-[232px_1fr]">
          <Sidebar />
          {/* clip, not hidden: hidden makes this a scroll container and breaks
              position: sticky in the pages (the settings save bar). */}
          <div className="overflow-x-clip">
            <Routes>
              <Route path="/" element={<BuchenPage />} />
              <Route path="/kalender" element={<KalenderPage />} />
              <Route path="/auswertung" element={<AuswertungPage />} />
              <Route path="/abwesenheiten" element={<AbwesenheitenPage />} />
              <Route path="/einstellungen" element={<EinstellungenPage />} />
              <Route path="/hilfe" element={<HilfePage />} />
              <Route path="/hilfe/neu" element={<WasIstNeuPage />} />
            </Routes>
          </div>
        </div>
        )}
      </JiraUrlProvider>
      </ToastProvider>
    </ConfirmProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Hash routing: the bundled app is served from files, so a reload on
          a deep path must not depend on a server-side fallback. */}
      <HashRouter>
        <Layout />
      </HashRouter>
    </QueryClientProvider>
  );
}
