"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
    strength <= 1 ? "#f85149" : strength === 2 ? "#d29922" : strength === 3 ? "#58a6ff" : "#3fb950";

  return (
    <div className="auth-shell">
      {/* Left — form */}
      <div className="auth-panel">
        <div className="w-full max-w-sm">
          <Link href="/" className="flex items-center gap-2 mb-10 w-fit">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center glow" style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
              <svg className="w-4 h-4" style={{ color: "var(--brand-400)" }} fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
              </svg>
            </div>
            <span className="font-bold text-sm text-gradient">AGEIS</span>
          </Link>

          <h1 className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>Create your account</h1>
          <p className="text-sm mb-8" style={{ color: "var(--text-secondary)" }}>Free forever. No credit card required.</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <div className="text-sm px-4 py-3 rounded-lg fade-in" style={{ background: "rgba(248,81,73,0.08)", border: "1px solid rgba(248,81,73,0.2)", color: "var(--color-danger)" }}>
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)", letterSpacing: "0.04em" }}>EMAIL</label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input" />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)", letterSpacing: "0.04em" }}>PASSWORD</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setTouched(true); }}
                  placeholder="••••••••"
                  className="input"
                  style={{ paddingRight: 44 }}
                />
                <button type="button" onClick={() => setShowPw((p) => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--text-muted)" }}>
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>

              {/* Strength bar */}
              {touched && password.length > 0 && (
                <div className="mt-2.5">
                  <div className="flex gap-1 mb-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="flex-1 h-1 rounded-full transition-all" style={{ background: n <= strength ? strengthColor : "var(--border-muted)" }} />
                    ))}
                  </div>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {RULES.map((r) => {
                      const met = r.test(password);
                      return (
                        <li key={r.label} className="flex items-center gap-1.5 text-xs" style={{ color: met ? "var(--color-success)" : "var(--text-muted)" }}>
                          <span>{met ? "✓" : "○"}</span>
                          {r.label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            <button type="submit" disabled={loading || !allMet} className="btn btn-primary w-full" style={{ padding: "11px", fontSize: 14 }}>
              {loading ? (
                <span className="flex items-center gap-2 justify-center">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating account…
                </span>
              ) : "Create account"}
            </button>
          </form>

          <p className="text-sm text-center mt-6" style={{ color: "var(--text-muted)" }}>
            Already have an account?{" "}
            <Link href="/login" className="font-medium" style={{ color: "var(--brand-400)" }}>Sign in</Link>
          </p>
        </div>
      </div>

      {/* Right decorative panel */}
      <div className="auth-side">
        <div className="text-center px-12 max-w-sm">
          <div className="text-5xl mb-6 animate-float">🎯</div>
          <h2 className="text-xl font-bold mb-3 text-gradient">Built for Executives</h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Your personal command centre. Set goals, track progress, and get AI-powered guidance — all in one unified workspace.
          </p>
          <div className="mt-8 flex flex-col gap-3 text-left">
            {[
              { n: "96", label: "Tests passing", sub: "Fully verified" },
              { n: "4", label: "Phases complete", sub: "Foundation → AI Chat" },
              { n: "0", label: "API keys required", sub: "Runs fully offline" },
            ].map((s) => (
              <div key={s.label} className="card p-3 flex items-center gap-4">
                <div className="text-2xl font-bold text-gradient">{s.n}</div>
                <div>
                  <div className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{s.label}</div>
                  <div className="text-xs" style={{ color: "var(--text-muted)" }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
