"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Cpu,
  KeyRound,
  Lock,
  LogOut,
  Palette,
  Shield,
  Sliders,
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

type SettingsSection =
  | "account"
  | "profile"
  | "security"
  | "permissions"
  | "connections"
  | "appearance"
  | "privacy";

export default function SettingsPrivacyPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const {
    profilePrefs,
    updateProfilePrefs,
    providers,
    selectedProvider,
    setSelectedProvider,
    backendState,
  } = useWorkspace();
  const { toast } = useToast();

  const [section, setSection] = useState<SettingsSection>("account");

  // Profile form
  const [displayName, setDisplayName] = useState(profilePrefs.displayName);
  const [roleTitle, setRoleTitle] = useState(profilePrefs.roleTitle);
  const [timezone, setTimezone] = useState(profilePrefs.timezone);

  // Security: Password & Sessions
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    listSessions()
      .then((list) => {
        if (mounted) setSessions(list);
      })
      .catch(() => {
        // backend offline
      })
      .finally(() => {
        if (mounted) setSessionsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfilePrefs({ displayName, roleTitle, timezone });
    toast({ title: "Profile updated", variant: "success" });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      const res = await changePassword(currentPw, newPw);
      toast({
        title: "Password updated",
        description: res.message,
        variant: "success",
      });
      await logout();
      router.push("/login");
    } catch (err) {
      toast({
        title: "Password update failed",
        description:
          err instanceof ApiClientError
            ? err.detail
            : "Could not change password.",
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
    if (
      !confirm(
        "Permanently delete your NOVA account and all data? This cannot be undone."
      )
    ) {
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

  const navTabs: Array<{
    id: SettingsSection;
    label: string;
    Icon: typeof User;
  }> = [
    { id: "account", label: "Account", Icon: User },
    { id: "profile", label: "Profile", Icon: Sliders },
    { id: "security", label: "Security", Icon: KeyRound },
    { id: "permissions", label: "Permissions", Icon: Lock },
    { id: "connections", label: "Connected Apps", Icon: Cpu },
    { id: "appearance", label: "Appearance", Icon: Palette },
    { id: "privacy", label: "Privacy Controls", Icon: Shield },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div>
        <h1 className="text-xl font-bold text-gradient">
          Settings &amp; Privacy
        </h1>
        <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
          Manage your account, profile, security sessions, AI permissions,
          connected applications, appearance, and privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Settings Sub-Navigation */}
        <aside className="lg:col-span-3 card p-3 h-fit flex flex-col gap-1">
          {navTabs.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                onClick={() => setSection(id)}
                className={`nav-item text-left ${active ? "active" : ""}`}
              >
                <Icon
                  size={15}
                  style={{ color: active ? "#7C3AED" : "var(--text-muted)" }}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </aside>

        {/* Active Section */}
        <div className="lg:col-span-9 flex flex-col gap-5">
          {section === "account" && (
            <section className="card p-6 flex flex-col gap-4">
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Account
              </h2>
              <div className="panel-secondary p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div
                    className="text-sm font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {user?.email ?? "Signed-in User"}
                  </div>
                  <div
                    className="text-xs mt-0.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Status: {user?.is_active ? "Active" : "Standard"} · Backend:{" "}
                    {backendState === "connected" ? "Connected" : "Offline"}
                  </div>
                </div>
                <button
                  onClick={() => void handleLogoutEverywhere()}
                  className="btn btn-ghost btn-sm w-fit"
                >
                  <LogOut size={14} />
                  Sign out all devices
                </button>
              </div>
            </section>
          )}

          {section === "profile" && (
            <section className="card p-6">
              <h2
                className="text-base font-bold mb-4"
                style={{ color: "var(--text-primary)" }}
              >
                Profile
              </h2>
              <form
                onSubmit={handleSaveProfile}
                className="flex flex-col gap-4 max-w-md"
              >
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Display Name (shown in Welcome greeting)
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={user?.email?.split("@")[0] ?? "Your name"}
                    className="input"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Workspace Role / Focus
                  </label>
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Timezone Label
                  </label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="input"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm w-fit">
                  Save Profile
                </button>
              </form>
            </section>
          )}

          {section === "security" && (
            <div className="flex flex-col gap-5">
              <section className="card p-6">
                <h2
                  className="text-base font-bold mb-4"
                  style={{ color: "var(--text-primary)" }}
                >
                  Change Password
                </h2>
                <form
                  onSubmit={handlePasswordChange}
                  className="flex flex-col gap-3.5 max-w-md"
                >
                  <div>
                    <label
                      className="block text-xs font-semibold mb-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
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
                    <label
                      className="block text-xs font-semibold mb-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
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
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="btn btn-primary btn-sm w-fit"
                  >
                    {pwSaving ? "Updating…" : "Update Password"}
                  </button>
                </form>
              </section>

              <section className="card p-6 flex flex-col gap-3">
                <h2
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Active Sessions
                </h2>
                {sessionsLoading ? (
                  <div className="skeleton h-14" />
                ) : sessions.length === 0 ? (
                  <p
                    className="text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    No active session list available.
                  </p>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className="panel-secondary p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div
                          className="text-xs font-mono font-semibold"
                          style={{ color: "var(--text-primary)" }}
                        >
                          Session {s.id.slice(0, 8)}…
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Created {new Date(s.created_at).toLocaleDateString()}{" "}
                          · Expires{" "}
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
                  ))
                )}
              </section>
            </div>
          )}

          {section === "permissions" && (
            <section className="card p-6 flex flex-col gap-4">
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                AI Permissions
              </h2>
              <label className="panel-secondary p-4 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Use Memory in NOVA AI Chats
                  </div>
                  <div
                    className="text-[11px]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Include active Memory items when starting new conversations.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={profilePrefs.useMemoryInChat}
                  onChange={(e) => {
                    updateProfilePrefs({ useMemoryInChat: e.target.checked });
                    toast({ title: "Permission updated", variant: "info" });
                  }}
                  className="w-4 h-4 accent-[#7C3AED]"
                />
              </label>

              <label className="panel-secondary p-4 flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Allow Personal Library Document Q&amp;A
                  </div>
                  <div
                    className="text-[11px]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Permit NOVA AI to read extracted text when you request a
                    summary or ask questions in Personal Library.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={profilePrefs.allowLibraryAiContext}
                  onChange={(e) => {
                    updateProfilePrefs({
                      allowLibraryAiContext: e.target.checked,
                    });
                    toast({ title: "Permission updated", variant: "info" });
                  }}
                  className="w-4 h-4 accent-[#7C3AED]"
                />
              </label>
            </section>
          )}

          {section === "connections" && (
            <section className="card p-6 flex flex-col gap-4">
              <div>
                <h2
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Connected Applications &amp; LLM Providers
                </h2>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Select your display preference. Active backend inference is
                  governed by your server&apos;s LLM_PROVIDER setting.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {providers.map((p) => {
                  const active = selectedProvider === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedProvider(p.id);
                        toast({
                          title: `Selected ${p.name}`,
                          variant: "info",
                        });
                      }}
                      className="panel-secondary p-4 text-left transition-all"
                      style={{
                        borderColor: active ? "#7C3AED" : undefined,
                        background: active ? "#EDE9FE" : undefined,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="text-xs font-bold"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {p.name} · {p.model}
                        </span>
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: "#6D28D9" }}
                        >
                          {p.statusLabel}
                        </span>
                      </div>
                      <p
                        className="text-[11px] mt-1"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {p.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {section === "appearance" && (
            <section className="card p-6 flex flex-col gap-4">
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Appearance
              </h2>
              <div className="panel-secondary p-4 flex items-center justify-between">
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    NOVA Light Lavender Theme
                  </div>
                  <div
                    className="text-[11px]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Primary white cards, soft lavender surfaces, and purple
                    accents.
                  </div>
                </div>
                <span
                  className="text-xs font-semibold px-3 py-1 rounded-full"
                  style={{ background: "#EDE9FE", color: "#6D28D9" }}
                >
                  Active
                </span>
              </div>
              <div className="flex items-center gap-2">
                {(["comfortable", "compact"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      updateProfilePrefs({ accentDensity: d });
                      toast({ title: `Density set to ${d}`, variant: "info" });
                    }}
                    className={`btn btn-sm capitalize ${
                      profilePrefs.accentDensity === d
                        ? "btn-primary"
                        : "btn-ghost"
                    }`}
                  >
                    {d} spacing
                  </button>
                ))}
              </div>
            </section>
          )}

          {section === "privacy" && (
            <section className="card p-6 flex flex-col gap-4">
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Privacy Controls
              </h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Your authentication uses HttpOnly cookies with Argon2id password
                hashing. Personal Library files are stored locally in your
                browser&apos;s IndexedDB.
              </p>
              <div
                className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  background: "#FFF1F2",
                  border: "1px solid #FECDD3",
                }}
              >
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{ color: "#BE123C" }}
                  >
                    Delete Account Permanently
                  </div>
                  <div className="text-[11px]" style={{ color: "#9F1239" }}>
                    Removes your user account, tasks, conversations, and session
                    tokens from the backend database.
                  </div>
                </div>
                <button
                  onClick={() => void handleDeleteAccount()}
                  className="btn btn-danger btn-sm w-fit"
                >
                  <Trash2 size={14} />
                  Delete Account
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
