"use client";

import { useEffect, useState } from "react";
import {
  checkHealth,
  type HealthResponse,
  ApiClientError,
} from "@/lib/api-client";

type ConnectionStatus = "checking" | "connected" | "disconnected";

export default function HomePage() {
  const [status, setStatus] = useState<ConnectionStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    const check = async () => {
      try {
        const data = await checkHealth();
        setHealth(data);
        setStatus("connected");
      } catch (err) {
        if (err instanceof ApiClientError) {
          console.error("API error:", err.detail);
        }
        setStatus("disconnected");
      }
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-500/5 rounded-full blur-3xl" />
      </div>

      {/* Main content */}
      <div className="relative z-10 text-center max-w-2xl mx-auto">
        {/* Logo / Title */}
        <div className="mb-8 animate-float">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl glass glow mb-6">
            <svg
              className="w-10 h-10 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 0 0-2.455 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z"
              />
            </svg>
          </div>
        </div>

        <h1 className="text-5xl font-bold tracking-tight mb-4">
          <span className="text-gradient">AGEIS</span>
        </h1>
        <p className="text-lg text-muted mb-2 font-medium">
          AI-Guided Executive Intelligence System
        </p>
        <p className="text-sm text-muted/70 mb-12 max-w-md mx-auto">
          Your intelligent productivity platform — tasks, chat, documents, and
          memory, all powered by AI.
        </p>

        {/* Feature cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-12">
          {[
            { icon: "📋", label: "Tasks" },
            { icon: "💬", label: "AI Chat" },
            { icon: "📄", label: "Documents" },
            { icon: "🧠", label: "Memory" },
          ].map((feature) => (
            <div
              key={feature.label}
              className="glass rounded-xl p-4 hover:bg-surface-hover transition-all duration-300 cursor-default group"
            >
              <div className="text-2xl mb-2 group-hover:scale-110 transition-transform duration-300">
                {feature.icon}
              </div>
              <div className="text-sm font-medium text-muted group-hover:text-foreground transition-colors">
                {feature.label}
              </div>
            </div>
          ))}
        </div>

        {/* Connection status */}
        <div className="glass rounded-full px-5 py-2.5 inline-flex items-center gap-3 text-sm">
          <span className="relative flex h-2.5 w-2.5">
            {status === "checking" && (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-warning" />
              </>
            )}
            {status === "connected" && (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" />
            )}
            {status === "disconnected" && (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-danger" />
            )}
          </span>
          <span className="text-muted">
            {status === "checking" && "Connecting to backend..."}
            {status === "connected" &&
              `Backend connected — ${health?.status ?? "ok"}`}
            {status === "disconnected" &&
              "Backend unavailable — start the server"}
          </span>
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-6 text-xs text-muted/50">
        AGEIS v0.1.0 — Phase 1: Foundation
      </footer>
    </main>
  );
}
