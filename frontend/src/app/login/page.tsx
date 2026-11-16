"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
      {/* Left — form */}
      <div className="auth-panel">
        <div className="w-full max-w-sm">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 mb-10 w-fit">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center glow" style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
              <svg className="w-4 h-4" style={{ color: "var(--brand-400)" }} fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
              </svg>
            </div>
            <span className="font-bold text-sm text-gradient">AGEIS</span>
          </Link>

          <h1 className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>Welcome back</h1>
          <p className="text-sm mb-8" style={{ color: "var(--text-secondary)" }}>Sign in to your account to continue</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <div className="text-sm px-4 py-3 rounded-lg fade-in" style={{ background: "rgba(248,81,73,0.08)", border: "1px solid rgba(248,81,73,0.2)", color: "var(--color-danger)" }}>
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)", letterSpacing: "0.04em" }}>
                EMAIL
              </label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input" />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)", letterSpacing: "0.04em" }}>
                PASSWORD
              </label>
              <div className="relative">
                <input id="password" type={showPw ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="input" style={{ paddingRight: 44 }} />
                <button type="button" onClick={() => setShowPw((p) => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "var(--text-muted)" }}>
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary w-full" style={{ padding: "11px", fontSize: 14 }}>
              {loading ? (
                <span className="flex items-center gap-2 justify-center">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : "Sign in"}
            </button>
          </form>

          <p className="text-sm text-center mt-6" style={{ color: "var(--text-muted)" }}>
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium" style={{ color: "var(--brand-400)" }}>Create one</Link>
          </p>
        </div>
      </div>

      {/* Right — decorative panel */}
      <div className="auth-side">
        <div className="text-center px-12 max-w-sm">
          <div className="text-5xl mb-6 animate-float">✦</div>
          <h2 className="text-xl font-bold mb-3 text-gradient">Executive Intelligence</h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Streaming AI chat, smart task management, goal decomposition, and intelligent deadline tracking — all in one place.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-left">
            {[
              { icon: "💬", label: "AI Chat", desc: "SSE streaming" },
              { icon: "📋", label: "Tasks", desc: "NL quick-add" },
              { icon: "🎯", label: "Goals", desc: "AI planner" },
              { icon: "🔒", label: "Secure", desc: "Argon2 + JWT" },
            ].map((f) => (
              <div key={f.label} className="card p-3 flex items-start gap-2.5">
                <span className="text-lg">{f.icon}</span>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>{f.label}</div>
                  <div className="text-xs" style={{ color: "var(--text-muted)" }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
