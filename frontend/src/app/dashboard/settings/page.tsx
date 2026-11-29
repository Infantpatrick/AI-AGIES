"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Cpu,
  KeyRound,
  LogOut,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import {
  changePassword,
  deleteAccount,
  listSessions,
  logoutEverywhere,
  revokeSession,
  type SessionResponse,
} from "@/lib/api-client";
import { useAuth, ApiClientError } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { providers, selectedProvider, setSelectedProvider, backendState } = useWorkspace();
  const { toast } = useToast();

  // Password form
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  // Active sessions
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const list = await listSessions();
        if (mounted) setSessions(list);
      } catch {
        // backend may be offline
      } finally {
        if (mounted) setSessionsLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      const res = await changePassword(currentPw, newPw);
      toast({ title: "Password updated", description: res.message, variant: "success" });
      await logout();
      router.push("/login");
    } catch (err) {
      toast({
        title: "Password update failed",
        description: err instanceof ApiClientError ? err.detail : "Could not change password.",
        variant: "error",
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await revokeSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast({ title: "Session revoked", variant: "info" });
    } catch {
      toast({ title: "Failed to revoke session", variant: "error" });
    }
  };

  const handleLogoutEverywhere = async () => {
    try {
      await logoutEverywhere();
      toast({ title: "Signed out everywhere", variant: "info" });
      router.push("/login");
    } catch {
      toast({ title: "Could not revoke all sessions", variant: "error" });
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Permanently delete your AGEIS account and all data? This cannot be undone.")) {
      return;
    }
    try {
      await deleteAccount();
      toast({ title: "Account deleted", variant: "info" });
      router.push("/register");
    } catch {
      toast({ title: "Could not delete account", variant: "error" });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 fade-in">
      <div>
        <h1 className="text-xl font-bold text-gradient">Settings &amp; Privacy</h1>
        <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
          Manage your account security, active sessions, and AI workspace preferences.
        </p>
      </div>

      {/* Account Overview */}
      <section className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, rgba(168,85,247,0.3), rgba(139,92,246,0.18))",
              border: "1px solid rgba(196,181,253,0.28)",
            }}
          >
            <User size={19} style={{ color: "#C4B5FD" }} />
          </div>
          <div>
            <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {user?.email ?? "Workspace User"}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Account status: {user?.is_active ? "Active" : "Standard"} · Backend:{" "}
              {backendState === "connected" ? "Connected" : "Offline"}
            </div>
          </div>
        </div>
        <button
          onClick={handleLogoutEverywhere}
          className="btn btn-ghost btn-sm w-fit"
        >
          <LogOut size={14} />
          Sign out all sessions
        </button>
      </section>

      {/* AI Provider Preferences */}
      <section className="card p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <Cpu size={17} style={{ color: "#C4B5FD" }} />
          <div>
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              LLM Provider Display Preference
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Select your preferred workspace provider badge. Actual inference is controlled by the backend&apos;s LLM_PROVIDER configuration.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {providers.map((p) => {
            const active = selectedProvider === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedProvider(p.id);
                  toast({ title: `Workspace preference set to ${p.name}`, variant: "success" });
                }}
                className="panel-secondary p-3.5 text-left transition-all"
                style={{
                  borderColor: active ? "rgba(168, 85, 247, 0.6)" : undefined,
                  background: active ? "rgba(168, 85, 247, 0.14)" : undefined,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    {p.name}
                  </span>
                  <span className="text-[10px]" style={{ color: "#C4B5FD" }}>
                    {p.statusLabel}
                  </span>
                </div>
                <p className="text-[11px] mt-1" style={{ color: "var(--text-secondary)" }}>
                  {p.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Security: Password + Active Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound size={16} style={{ color: "#C4B5FD" }} />
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Change Password
            </h2>
          </div>
          <form onSubmit={handlePasswordChange} className="flex flex-col gap-3.5">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="input"
              />
            </div>
            <button type="submit" disabled={pwSaving} className="btn btn-primary btn-sm w-fit">
              {pwSaving ? "Updating…" : "Update Password"}
            </button>
          </form>
        </section>

        <section className="card p-5 sm:p-6 flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <Shield size={16} style={{ color: "#C4B5FD" }} />
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Active Sessions
            </h2>
          </div>

          {sessionsLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="skeleton h-12 rounded-xl" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              No active session records available (or backend offline).
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="panel-secondary p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono truncate" style={{ color: "var(--text-primary)" }}>
                      Session {s.id.slice(0, 8)}…
                    </div>
                    <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                      Created {new Date(s.created_at).toLocaleDateString()} · Expires{" "}
                      {new Date(s.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() => void handleRevoke(s.id)}
                    className="btn btn-danger btn-xs"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Danger Zone */}
      <section
        className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ borderColor: "rgba(251, 113, 133, 0.28)" }}
      >
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "var(--color-danger)" }}>
            Danger Zone
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Permanently delete your account, tasks, conversations, and session tokens.
          </p>
        </div>
        <button onClick={handleDeleteAccount} className="btn btn-danger btn-sm w-fit">
          <Trash2 size={14} />
          Delete Account
        </button>
      </section>
    </div>
  );
}
