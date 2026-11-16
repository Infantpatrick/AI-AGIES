"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  checkHealth,
  type HealthResponse,
  ApiClientError,
} from "@/lib/api-client";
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
        if (mounted) {
          setHealth(data);
          setStatus("connected");
        }
      } catch (err) {
        if (err instanceof ApiClientError) {
          console.error("API error:", err.detail);
        }
        if (mounted) setStatus("disconnected");
      }
    };
    void check();
    const interval = setInterval(check, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full border-b border-border/40 bg-surface/50 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
              <span className="text-primary font-bold text-lg">A</span>
            </div>
            <span className="text-xl font-bold tracking-tight text-gradient">
              AGEIS
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Backend connection pill */}
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs glass">
              <span className="relative flex h-2 w-2">
                {status === "checking" && (
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-warning animate-ping" />
                )}
                {status === "connected" && (
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
                )}
                {status === "disconnected" && (
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-danger" />
                )}
              </span>
              <span className="text-muted">
                {status === "checking" && "Connecting..."}
                {status === "connected" && `API Online (${health?.status ?? "ok"})`}
                {status === "disconnected" && "API Offline"}
              </span>
            </div>

            {/* Auth CTA buttons */}
            {!authLoading && user ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted hidden md:inline">
                  {user.email}
                </span>
                <Link
                  href="/dashboard"
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
                >
                  Dashboard →
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-lg text-sm text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors shadow-sm"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Hero content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 relative z-10 text-center max-w-4xl mx-auto my-auto w-full">
        {/* Floating Logo Badge */}
        <div className="mb-6 animate-float">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl glass glow">
            <svg
              className="w-8 h-8 text-primary"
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

        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-4">
          <span className="text-gradient">AGEIS</span>
        </h1>
        <p className="text-lg sm:text-xl text-foreground/90 font-medium mb-3">
          AI-Guided Executive Intelligence System
        </p>
        <p className="text-sm sm:text-base text-muted mb-8 max-w-lg mx-auto leading-relaxed">
          Your personal executive assistant with streaming AI chat, intelligent deadline management, and goal decomposition.
        </p>

        {/* Primary Call to Action */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
          {!authLoading && user ? (
            <Link
              href="/dashboard"
              className="px-8 py-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-medium text-base transition-all shadow-lg shadow-primary/20 hover:shadow-primary/30 flex items-center gap-2"
            >
              <span>Go to Dashboard</span>
              <span>→</span>
            </Link>
          ) : (
            <>
              <Link
                href="/register"
                className="px-8 py-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-medium text-base transition-all shadow-lg shadow-primary/20 hover:shadow-primary/30 flex items-center gap-2"
              >
                <span>Get Started Free</span>
                <span>→</span>
              </Link>
              <Link
                href="/login"
                className="px-8 py-3.5 rounded-xl glass hover:bg-surface-hover text-foreground font-medium text-base transition-colors border border-border/60"
              >
                Sign In
              </Link>
            </>
          )}
        </div>

        {/* Feature Cards with Live Links */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-3xl mb-8">
          {[
            {
              icon: "💬",
              label: "AI Chat",
              desc: "SSE streaming intelligence",
              badge: "Phase 4 Live",
              href: "/dashboard",
            },
            {
              icon: "📋",
              label: "Tasks & Deadlines",
              desc: "NL quick-add & subtasks",
              badge: "Phase 3 Live",
              href: "/dashboard",
            },
            {
              icon: "📄",
              label: "Documents",
              desc: "Knowledge RAG pipeline",
              badge: "Phase 5",
              href: "#",
            },
            {
              icon: "🧠",
              label: "Transparent Memory",
              desc: "Inspectable context store",
              badge: "Phase 6",
              href: "#",
            },
          ].map((feature) => (
            <Link
              key={feature.label}
              href={feature.href}
              className="glass rounded-xl p-4 hover:bg-surface-hover transition-all duration-300 text-left flex flex-col justify-between group border border-border/40 hover:border-primary/40"
            >
              <div>
                <div className="text-2xl mb-2 group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <div className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  {feature.label}
                </div>
                <div className="text-xs text-muted mt-1 leading-snug">
                  {feature.desc}
                </div>
              </div>
              <span className="text-[10px] text-primary/80 font-mono mt-3 uppercase tracking-wider">
                {feature.badge}
              </span>
            </Link>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-4 text-center text-xs text-muted/60 border-t border-border/30 bg-surface/30">
        AGEIS v0.1.0 — Phase 4: AI Chat &amp; Task Manager Live
      </footer>
    </div>
  );
}
