"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastVariant = "success" | "info" | "warning" | "error";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (opts: {
    title: string;
    description?: string;
    variant?: ToastVariant;
  }) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "info",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, title, description, variant },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const iconFor = (variant: ToastVariant) => {
    switch (variant) {
      case "success":
        return (
          <CheckCircle2 size={16} style={{ color: "var(--color-success)" }} />
        );
      case "warning":
        return (
          <AlertTriangle size={16} style={{ color: "var(--color-warning)" }} />
        );
      case "error":
        return <XCircle size={16} style={{ color: "var(--color-danger)" }} />;
      default:
        return <Info size={16} style={{ color: "var(--brand-primary)" }} />;
    }
  };

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto card p-3.5 flex items-start gap-3 fade-in"
            style={{
              background: "#FFFFFF",
              borderColor:
                item.variant === "error"
                  ? "#FECDD3"
                  : item.variant === "success"
                    ? "#A7F3D0"
                    : item.variant === "warning"
                      ? "#FDE68A"
                      : "rgba(124, 58, 237, 0.28)",
              boxShadow: "0 12px 30px rgba(91, 33, 182, 0.14)",
            }}
          >
            <div className="mt-0.5 shrink-0">{iconFor(item.variant)}</div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {item.title}
              </p>
              {item.description && (
                <p
                  className="text-[11px] mt-0.5 leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {item.description}
                </p>
              )}
            </div>
            <button
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md transition-colors hover:bg-[#F3EEFF]"
              style={{ color: "var(--text-muted)" }}
            >
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
