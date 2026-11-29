"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Brain,
  Calendar,
  CheckSquare,
  FileText,
  GitBranch,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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
        if (mounted) {
          setHealth(data);
          setStatus("connected");
        }
      } catch (err) {
        if (err instanceof ApiClientError) console.error("API error:", err.detail);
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

  const features = [
    {
      Icon: MessageSquare,
      label: "AI Assistant",
      desc: "Streaming conversations with context memory",
      tag: "Live",
      href: "/dashboard/chat",
    },
    {
      Icon: CheckSquare,
      label: "Tasks & Goals",
      desc: "Natural language quick-add & goal planner",
      tag: "Live",
      href: "/dashboard/tasks",
    },
    {
      Icon: Bot,
      label: "Specialized Agents",
      desc: "Coding, Research, Browser & System orchestration",
      tag: "Workspace",
      href: "/dashboard/agents",
    },
    {
      Icon: Calendar,
      label: "Schedule & Timeline",
      desc: "Monthly, weekly & daily mission planning",
      tag: "Workspace",
      href: "/dashboard/calendar",
    },
    {
      Icon: Brain,
      label: "Personal Memory",
      desc: "User-controlled context, goals & quick notes",
      tag: "Workspace",
      href: "/dashboard/memory",
    },
    {
      Icon: FileText,
      label: "Knowledge Base",
      desc: "Organize briefs, specs & research documents",
      tag: "Workspace",
      href: "/dashboard/knowledge",
    },
    {
      Icon: GitBranch,
      label: "Workflows",
      desc: "Automate repeatable personal AI routines",
      tag: "Workspace",
      href: "/dashboard/workflows",
    },
    {
      Icon: ShieldCheck,
      label: "Private & Local-Ready",
      desc: "Argon2id + HttpOnly JWT & Ollama support",
      tag: "Secure",
      href: "/dashboard/settings",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ color: "var(--text-primary)" }}>
      {/* Navigation */}
      <nav
        className="sticky top-0 z-30"
        style={{
          background: "rgba(16, 11, 28, 0.85)",
          borderBottom: "1px solid var(--border-subtle)",
          backdropFilter: "blur(18px)",
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center glow"
              style={{
                background: "linear-gradient(135deg, rgba(168,85,247,0.28), rgba(139,92,246,0.16))",
                border: "1px solid rgba(196,181,253,0.28)",
              }}
            >
              <Sparkles size={17} style={{ color: "var(--brand-400)" }} />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-gradient">AGEIS</span>
              <span
                className="hidden sm:inline-block ml-2 text-[11px] px-2 py-0.5 rounded-full"
                style={{
                  background: "rgba(168,85,247,0.12)",
                  color: "var(--brand-400)",
                  border: "1px solid rgba(196,181,253,0.18)",
                }}
              >
                AI Productivity OS
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs"
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className={`status-dot ${
                  status === "connected" ? "online" : status === "disconnected" ? "offline" : "loading"
                }`}
              />
              {status === "connected"
                ? `Backend · ${health?.status ?? "ok"}`
                : status === "checking"
                ? "Checking service…"
                : "Backend offline"}
            </div>

            {!authLoading &&
              (user ? (
                <Link href="/dashboard" className="btn btn-primary btn-sm">
                  Open Workspace
                  <ArrowRight size={14} />
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-ghost btn-sm">
                    Sign in
                  </Link>
                  <Link href="/register" className="btn btn-primary btn-sm">
                    Get Started
                  </Link>
                </>
              ))}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 md:py-20 relative overflow-hidden">
        <div className="relative z-10 max-w-5xl mx-auto w-full text-center">
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium mb-6"
            style={{
              background: "rgba(168, 85, 247, 0.12)",
              border: "1px solid rgba(196, 181, 253, 0.24)",
              color: "var(--brand-400)",
            }}
          >
            <Sparkles size={13} />
            Personal AI Productivity Operating System
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-5 leading-[1.1]">
            Think clearly. Move faster with{" "}
            <span className="text-gradient">AGEIS</span>
          </h1>

          <p
            className="text-base sm:text-lg mb-9 max-w-2xl mx-auto leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            A calm, intelligent purple workspace uniting conversational AI, smart task execution,
            calendar focus, personal memory, and multi-agent workflows in one cohesive command center.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 mb-14">
            {!authLoading &&
              (user ? (
                <Link href="/dashboard" className="btn btn-primary px-7 py-3 text-sm font-semibold">
                  Enter Dashboard
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link href="/register" className="btn btn-primary px-7 py-3 text-sm font-semibold">
                    Create Workspace
                    <ArrowRight size={16} />
                  </Link>
                  <Link href="/login" className="btn btn-ghost px-7 py-3 text-sm font-semibold">
                    Sign In
                  </Link>
                </>
              ))}
          </div>

          {/* Capability Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-left">
            {features.map(({ Icon, label, desc, tag, href }) => (
              <Link
                key={label}
                href={user ? href : "/login"}
                className="card card-hover p-4 flex flex-col gap-3 fade-in"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{
                      background: "rgba(168, 85, 247, 0.14)",
                      border: "1px solid rgba(196, 181, 253, 0.18)",
                    }}
                  >
                    <Icon size={17} style={{ color: "var(--brand-400)" }} />
                  </div>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(41, 29, 64, 0.9)",
                      color: "var(--brand-400)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {tag}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1" style={{ color: "var(--text-primary)" }}>
                    {label}
                  </div>
                  <div className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    {desc}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>

      <footer
        className="py-5 px-6 text-center text-xs"
        style={{ color: "var(--text-muted)", borderTop: "1px solid var(--border-subtle)" }}
      >
        AGEIS — AI-Guided Executive Intelligence System · Crafted for focused personal productivity
      </footer>
    </div>
  );
}
