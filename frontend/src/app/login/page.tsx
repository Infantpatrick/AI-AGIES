"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Lock, MessageSquare, Sparkles, Target, CheckSquare } from "lucide-react";
import { ApiClientError, useAuth } from "@/contexts/auth-context";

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
      setError(err instanceof ApiClientError ? err.detail : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      {/* Left — Sign In Form */}
      <div className="auth-panel">
        <div className="w-full max-w-sm">
          <Link href="/" className="flex items-center gap-2.5 mb-10 w-fit">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center glow"
              style={{
                background: "linear-gradient(135deg, rgba(168,85,247,0.28), rgba(139,92,246,0.16))",
                border: "1px solid rgba(196,181,253,0.28)",
              }}
            >
              <Sparkles size={17} style={{ color: "var(--brand-400)" }} />
            </div>
            <span className="font-bold text-base text-gradient">AGEIS</span>
          </Link>

          <h1 className="text-2xl font-bold mb-1.5" style={{ color: "var(--text-primary)" }}>
            Welcome back
          </h1>
          <p className="text-sm mb-8" style={{ color: "var(--text-secondary)" }}>
            Sign in to your personal AI workspace
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <div
                className="text-sm px-4 py-3 rounded-xl fade-in"
                style={{
                  background: "rgba(251, 113, 133, 0.1)",
                  border: "1px solid rgba(251, 113, 133, 0.25)",
                  color: "var(--color-danger)",
                }}
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold mb-1.5"
                style={{ color: "var(--text-secondary)", letterSpacing: "0.05em" }}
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
                style={{ color: "var(--text-secondary)", letterSpacing: "0.05em" }}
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
              className="btn btn-primary w-full py-3 text-sm font-semibold"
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

          <p className="text-sm text-center mt-6" style={{ color: "var(--text-muted)" }}>
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium" style={{ color: "var(--brand-400)" }}>
              Create one
            </Link>
          </p>
        </div>
      </div>

      {/* Right — Brand Panel */}
      <div className="auth-side">
        <div className="px-12 max-w-md w-full">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 glow"
            style={{
              background: "linear-gradient(135deg, rgba(168,85,247,0.28), rgba(139,92,246,0.16))",
              border: "1px solid rgba(196,181,253,0.28)",
            }}
          >
            <Sparkles size={24} style={{ color: "var(--brand-400)" }} />
          </div>
          <h2 className="text-2xl font-bold mb-3 text-gradient">
            Your Personal AI Workspace
          </h2>
          <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
            Stay organised, focused, and one step ahead with conversational intelligence,
            goal decomposition, and unified execution.
          </p>
          <div className="grid grid-cols-2 gap-3 text-left">
            {[
              { Icon: MessageSquare, label: "AI Assistant", desc: "Streaming workspace chat" },
              { Icon: CheckSquare, label: "Smart Tasks", desc: "Natural language capture" },
              { Icon: Target, label: "Goal Planner", desc: "Structured roadmaps" },
              { Icon: Lock, label: "Protected", desc: "Argon2id + HttpOnly JWT" },
            ].map(({ Icon, label, desc }) => (
              <div key={label} className="card p-3.5 flex items-start gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: "rgba(168, 85, 247, 0.14)",
                    border: "1px solid rgba(196, 181, 253, 0.18)",
                  }}
                >
                  <Icon size={15} style={{ color: "var(--brand-400)" }} />
                </div>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    {label}
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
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
