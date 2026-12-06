"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  CheckSquare,
  FlaskConical,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import {
  checkHealth,
  type HealthResponse,
  ApiClientError,
} from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import NovaMascot from "@/components/nova/nova-mascot";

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

  const features = [
    {
      Icon: MessageSquare,
      label: "NOVA AI Assistant",
      desc: "Top-bar access & streaming workspace chat with file context",
      href: "/dashboard/chat",
    },
    {
      Icon: CheckSquare,
      label: "Tasks & Deadlines",
      desc: "Natural language capture, subtasks, and goal decomposition",
      href: "/dashboard/tasks",
    },
    {
      Icon: Calendar,
      label: "Planner",
      desc: "Monthly, weekly & daily study schedule and goal deadlines",
      href: "/dashboard/planner",
    },
    {
      Icon: BookOpen,
      label: "Personal Library",
      desc: "Upload PDFs & DOCX, write notes, organize folders, and summarize",
      href: "/dashboard/library",
    },
    {
      Icon: Brain,
      label: "Personal Memory",
      desc: "User-approved context, goals, and preferences under your control",
      href: "/dashboard/memory",
    },
    {
      Icon: FlaskConical,
      label: "Sandbox",
      desc: "Interactive prompt & tool experiments with live diagnostics",
      href: "/dashboard/sandbox",
    },
    {
      Icon: Workflow,
      label: "Automations",
      desc: "Create active or paused workflows and inspect execution logs",
      href: "/dashboard/automations",
    },
    {
      Icon: ShieldCheck,
      label: "Settings & Privacy",
      desc: "HttpOnly JWT sessions, security controls, and local privacy",
      href: "/dashboard/settings",
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "#FFFFFF", color: "var(--text-primary)" }}
    >
      {/* Top Bar */}
      <nav
        className="sticky top-0 z-30"
        style={{
          background: "rgba(255, 255, 255, 0.92)",
          borderBottom: "1px solid var(--border-subtle)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center glow"
              style={{
                background: "linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)",
                color: "#FFFFFF",
              }}
            >
              <Sparkles size={17} />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-gradient">
                NOVA
              </span>
              <span
                className="hidden sm:inline-block ml-2 text-[11px] font-medium px-2.5 py-0.5 rounded-full"
                style={{
                  background: "#F3EEFF",
                  color: "#6D28D9",
                  border: "1px solid rgba(124, 58, 237, 0.16)",
                }}
              >
                Your Personal AI Assistant
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs"
              style={{
                background: "#F7F4FF",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className={`status-dot ${
                  status === "connected"
                    ? "online"
                    : status === "disconnected"
                      ? "offline"
                      : "loading"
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
      <main
        className="flex-1 flex flex-col items-center justify-center px-6 py-14 md:py-20"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, #F5F3FF 0%, #FFFFFF 65%)",
        }}
      >
        <div className="max-w-5xl mx-auto w-full text-center">
          <div className="flex justify-center mb-5">
            <div className="animate-float">
              <NovaMascot size={108} />
            </div>
          </div>

          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-5"
            style={{
              background: "#F3EEFF",
              border: "1px solid rgba(124, 58, 237, 0.2)",
              color: "#6D28D9",
            }}
          >
            <Sparkles size={13} />
            NOVA · Your Personal AI Assistant
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4 leading-[1.12]">
            A calmer, smarter workspace with{" "}
            <span className="text-gradient">NOVA AI</span>
          </h1>

          <p
            className="text-base sm:text-lg mb-8 max-w-2xl mx-auto leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Organize your tasks, plan study and project schedules, build a
            personal document library, and ask NOVA anything from anywhere in
            your workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 mb-14">
            {!authLoading &&
              (user ? (
                <Link
                  href="/dashboard"
                  className="btn btn-primary px-7 py-3 text-sm"
                >
                  Open Home Dashboard
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="btn btn-primary px-7 py-3 text-sm"
                  >
                    Create Free Workspace
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    href="/login"
                    className="btn btn-ghost px-7 py-3 text-sm"
                  >
                    Sign In
                  </Link>
                </>
              ))}
          </div>

          {/* Capability Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            {features.map(({ Icon, label, desc, href }) => (
              <Link
                key={label}
                href={user ? href : "/login"}
                className="card card-hover p-5 flex flex-col gap-3 fade-in"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: "#F3EEFF",
                    color: "#7C3AED",
                  }}
                >
                  <Icon size={18} />
                </div>
                <div>
                  <div
                    className="text-sm font-semibold mb-1"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {label}
                  </div>
                  <div
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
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
        style={{
          background: "#F7F4FF",
          color: "var(--text-muted)",
          borderTop: "1px solid var(--border-subtle)",
        }}
      >
        NOVA — Your Personal AI Assistant · Built for calm, focused productivity
      </footer>
    </div>
  );
}
