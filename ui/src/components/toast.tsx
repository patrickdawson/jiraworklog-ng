import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

/**
 * App-wide toast for feedback that is not tied to one page, such as actions
 * run from the command palette. One message at a time; a new one replaces it.
 */
type Tone = "info" | "warn";
type Toast = { message: string; tone: Tone; id: number };
type ShowToast = (message: string, tone?: Tone) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside ToastProvider");
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  const show = useCallback<ShowToast>((message, tone = "info") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const warn = toast?.tone === "warn";
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          key={toast.id}
          className="fixed bottom-5 right-5 z-[70] max-w-md rounded-lg border px-4 py-2.5 text-[13px]"
          style={{
            // The soft tint is see-through; over the surface it floats above
            // the page without the rows behind showing through.
            background: warn
              ? "linear-gradient(var(--warn-soft), var(--warn-soft)), var(--surface)"
              : "var(--surface)",
            borderColor: warn ? "var(--warn)" : "var(--border-strong)",
            color: warn ? "var(--warn)" : "var(--text)",
            boxShadow: "var(--shadow-lg)",
          }}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </ToastContext.Provider>
  );
}
