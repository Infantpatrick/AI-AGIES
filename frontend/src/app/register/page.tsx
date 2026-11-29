"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Circle, Eye, EyeOff, Sparkles } from "lucide-react";
import { ApiClientError, useAuth } from "@/contexts/auth-context";

const RULES = [
  { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "One uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "One number", test: (p: string) => /\d/.test(p) },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [touched, setTouched] = useState(false);

  const allMet = RULES.every((r) => r.test(password));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.detail : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const strength = RULES.filter((r) => r.test(password)).length;
  const strengthColor =
    strength <= 1 ? "#FB7185" : strength === 2 ? "#FBBF24" : strength === 3 ? "#A855F7" : "#34D399";

  return (
    <div className="auth-shell">
      {/* Left — Register Form */}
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
            Create your account
          </h1>
          <p className="text-sm mb-8" style={{ color: "var(--text-secondary)" }}>
            Launch your personal AGEIS AI workspace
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
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setTouched(true);
                  }}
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

              {touched && password.length > 0 && (
                <div className="mt-2.5">
                  <div className="flex gap-1.5 mb-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="flex-1 h-1.5 rounded-full transition-all"
                        style={{ background: n <= strength ? strengthColor : "var(--bg-panel)" }}
                      />
                    ))}
                  </div>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {RULES.map((r) => {
                      const met = r.test(password);
                      return (
                        <li
                          key={r.label}
                          className="flex items-center gap-1.5 text-xs"
                          style={{ color: met ? "var(--color-success)" : "var(--text-muted)" }}
                        >
                          {met ? <Check size={12} /> : <Circle size={10} />}
                          {r.label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !allMet}
              className="btn btn-primary w-full py-3 text-sm font-semibold"
            >
              {loading ? (
                <span className="flex items-center gap-2 justify-center">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating account…
                </span>
              ) : (
                "Create account"
              )}
            </button>
          </form>

          <p className="text-sm text-center mt-6" style={{ color: "var(--text-muted)" }}>
            Already have an account?{" "}
            <Link href="/login" className="font-medium" style={{ color: "var(--brand-400)" }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Right — Value Panel */}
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
          <h2 className="text-2xl font-bold mb-3 text-gradient">Built for Deep Focus</h2>
          <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
            Plan goals, manage daily deadlines, curate personal memory, and collaborate with
            specialized AI assistants in one unified workspace.
          </p>
          <div className="flex flex-col gap-3 text-left">
            {[
              { metric: "11", label: "Unified Modules", sub: "Chat, Tasks, Calendar, Memory & more" },
              { metric: "6", label: "Specialized Agents", sub: "Coding, Research, Task & Browser ready" },
              { metric: "Local", label: "Privacy-First Ready", sub: "Supports local Ollama & cloud LLMs" },
            ].map((s) => (
              <div key={s.label} className="card p-3.5 flex items-center gap-4">
                <div className="text-xl font-bold text-gradient min-w-[54px] text-center">
                  {s.metric}
                </div>
                <div>
                  <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    {s.label}
                  </div>
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {s.sub}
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
