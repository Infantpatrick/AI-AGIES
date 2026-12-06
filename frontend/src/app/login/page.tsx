"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckSquare,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
} from "lucide-react";
import { ApiClientError, useAuth } from "@/contexts/auth-context";
import NovaMascot from "@/components/nova/nova-mascot";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.detail : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-panel">
        <div className="w-full max-w-sm">
          <Link href="/" className="flex items-center gap-2.5 mb-10 w-fit">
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
              <span className="font-bold text-base text-gradient block leading-none">
                NOVA
              </span>
              <span
                className="text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                Your Personal AI Assistant
              </span>
            </div>
          </Link>

          <h1
            className="text-2xl font-bold mb-1.5"
            style={{ color: "var(--text-primary)" }}
          >
            Welcome back
          </h1>
          <p
            className="text-sm mb-8"
            style={{ color: "var(--text-secondary)" }}
          >
            Sign in to your NOVA personal AI workspace
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <div
                className="text-sm px-4 py-3 rounded-xl fade-in"
                style={{
                  background: "#FFF1F2",
                  border: "1px solid #FECDD3",
                  color: "#BE123C",
                }}
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold mb-1.5"
                style={{
                  color: "var(--text-secondary)",
                  letterSpacing: "0.05em",
                }}
              >
                EMAIL
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold mb-1.5"
                style={{
                  color: "var(--text-secondary)",
                  letterSpacing: "0.05em",
                }}
              >
                PASSWORD
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input"
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3 text-sm"
            >
              {loading ? (
                <span className="flex items-center gap-2 justify-center">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <p
            className="text-sm text-center mt-6"
            style={{ color: "var(--text-muted)" }}
          >
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold"
              style={{ color: "var(--brand-primary)" }}
            >
              Create one
            </Link>
          </p>
        </div>
      </div>

      {/* Right — Friendly NOVA Preview */}
      <div className="auth-side">
        <div className="px-12 max-w-md w-full">
          <div className="mb-5">
            <NovaMascot size={92} />
          </div>
          <h2 className="text-2xl font-bold mb-2.5 text-gradient">
            Meet NOVA AI
          </h2>
          <p
            className="text-sm leading-relaxed mb-7"
            style={{ color: "var(--text-secondary)" }}
          >
            Ask NOVA anything from the global top bar, organize tasks and study
            plans, and store documents in your Personal Library.
          </p>
          <div className="grid grid-cols-2 gap-3 text-left">
            {[
              {
                Icon: Sparkles,
                label: "NOVA AI",
                desc: "Always at the top bar",
              },
              {
                Icon: CheckSquare,
                label: "Smart Tasks",
                desc: "Deadlines & subtasks",
              },
              {
                Icon: BookOpen,
                label: "Personal Library",
                desc: "PDFs, DOCX & notes",
              },
              {
                Icon: Calendar,
                label: "Planner",
                desc: "Daily, weekly & monthly",
              },
              {
                Icon: Lock,
                label: "Privacy-First",
                desc: "Argon2id + HttpOnly JWT",
              },
            ]
              .slice(0, 4)
              .map(({ Icon, label, desc }) => (
                <div key={label} className="card p-3.5 flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      background: "#F3EEFF",
                      color: "#7C3AED",
                    }}
                  >
                    <Icon size={15} />
                  </div>
                  <div>
                    <div
                      className="text-xs font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {label}
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {desc}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
