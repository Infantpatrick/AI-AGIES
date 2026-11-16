"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { checkHealth, type HealthResponse, ApiClientError } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";

type ConnectionStatus = "checking" | "connected" | "disconnected";

export default function HomePage() {
  const [status, setStatus] = useState<ConnectionStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const data = await checkHealth();
        if (mounted) { setHealth(data); setStatus("connected"); }
      } catch (err) {
        if (err instanceof ApiClientError) console.error("API error:", err.detail);
        if (mounted) setStatus("disconnected");
      }
    };
    void check();
    const interval = setInterval(check, 30000);
    return () => { mounted = false; clearInterval(interval); };
  }, []);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>
      {/* NAV */}
      <nav style={{ background: "rgba(13,17,23,0.9)", borderBottom: "1px solid var(--border-subtle)", backdropFilter: "blur(16px)" }} className="sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center glow" style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
              <svg className="w-4 h-4" style={{ color: "var(--brand-400)" }} fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
              </svg>
            </div>
            <span className="font-bold text-base tracking-tight text-gradient">AGEIS</span>
          </div>

          <div className="flex items-center gap-3">
            {/* API status pill */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full text-xs" style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>
              <span className={`status-dot ${status === "connected" ? "online" : status === "disconnected" ? "offline" : "loading"}`} />
              {status === "connected" ? `API · ${health?.status ?? "ok"}` : status === "checking" ? "Connecting…" : "API offline"}
            </div>

            {!authLoading && (
              user ? (
                <Link href="/dashboard" className="btn btn-primary btn-sm">Dashboard →</Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-ghost btn-sm">Sign in</Link>
                  <Link href="/register" className="btn btn-primary btn-sm">Get Started</Link>
                </>
              )
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center relative overflow-hidden">
        {/* Background blobs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/3 left-1/4 w-[500px] h-[500px] rounded-full blur-3xl" style={{ background: "rgba(99,102,241,0.06)" }} />
          <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full blur-3xl" style={{ background: "rgba(139,92,246,0.05)" }} />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto">
          {/* Logo */}
          <div className="mb-8 animate-float flex justify-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center glow" style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)" }}>
              <svg className="w-8 h-8" style={{ color: "var(--brand-400)" }} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 0 0-2.455 2.456Z" />
              </svg>
            </div>
          </div>

          {/* Version badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs mb-6" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", color: "var(--brand-400)" }}>
            <span className="status-dot online" style={{ width: 5, height: 5 }} />
            Phase 4 Live — AI Chat &amp; Tasks
          </div>

          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight mb-5">
            <span className="text-gradient">AGEIS</span>
          </h1>
          <p className="text-lg sm:text-xl mb-4" style={{ color: "var(--text-primary)", fontWeight: 500 }}>
            AI-Guided Executive Intelligence System
          </p>
          <p className="text-sm sm:text-base mb-10 max-w-xl mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Streaming AI chat, natural language task management, goal decomposition, and intelligent deadline tracking — all in one focused workspace.
          </p>

          {/* CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4 mb-16">
            {!authLoading && (
              user ? (
                <Link href="/dashboard" className="btn btn-primary" style={{ padding: "12px 28px", fontSize: 15 }}>
                  Open Dashboard →
                </Link>
              ) : (
                <>
                  <Link href="/register" className="btn btn-primary" style={{ padding: "12px 28px", fontSize: 15 }}>
                    Get Started Free
                  </Link>
                  <Link href="/login" className="btn btn-ghost" style={{ padding: "12px 28px", fontSize: 15 }}>
                    Sign In
                  </Link>
                </>
              )
            )}
          </div>

          {/* Feature grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: "💬", label: "AI Chat", desc: "SSE streaming", status: "Live", href: "/dashboard" },
              { icon: "📋", label: "Task Manager", desc: "NL quick-add", status: "Live", href: "/dashboard" },
              { icon: "📄", label: "Documents", desc: "RAG pipeline", status: "Phase 5", href: "#" },
              { icon: "🧠", label: "Memory", desc: "Context store", status: "Phase 6", href: "#" },
            ].map((f) => (
              <Link key={f.label} href={f.href} className="card card-hover p-4 text-left flex flex-col gap-3 fade-in" style={{ cursor: f.href === "#" ? "default" : "pointer" }}>
                <span className="text-2xl">{f.icon}</span>
                <div>
                  <div className="text-sm font-semibold mb-0.5" style={{ color: "var(--text-primary)" }}>{f.label}</div>
                  <div className="text-xs" style={{ color: "var(--text-muted)" }}>{f.desc}</div>
                </div>
                <span className="text-xs font-mono" style={{ color: f.status === "Live" ? "var(--brand-400)" : "var(--text-muted)" }}>
                  {f.status === "Live" ? "✓ " : ""}{f.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="py-4 text-center text-xs" style={{ color: "var(--text-muted)", borderTop: "1px solid var(--border-subtle)" }}>
        AGEIS v0.1.0 — Phases 1–4 complete · Built with FastAPI + Next.js
      </footer>
    </div>
  );
}
