"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  CheckSquare,
  FileText,
  Brain,
  LogOut,
  Sparkles,
  Lock,
} from "lucide-react";
import ProtectedRoute from "@/components/protected-route";
import TaskManager from "@/components/tasks/task-manager";
import ChatSidebar from "@/components/chat/chat-sidebar";
import ChatWindow from "@/components/chat/chat-window";
import { useAuth } from "@/contexts/auth-context";

type Section = "chat" | "tasks";

const NAV = [
  { id: "chat" as Section, Icon: MessageSquare, label: "AI Chat", badge: "Live" },
  { id: "tasks" as Section, Icon: CheckSquare, label: "Tasks", badge: "Live" },
];

const COMING_SOON = [
  { Icon: FileText, label: "Documents", phase: "Phase 5" },
  { Icon: Brain, label: "Memory", phase: "Phase 6" },
];

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [section, setSection] = useState<Section>("chat");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [sidebarRefresh, setSidebarRefresh] = useState(0);

  const handleLogout = async () => { await logout(); router.push("/login"); };
  const handleNewChat = useCallback(() => setActiveConvId(null), []);
  const handleConvCreated = useCallback((id: string) => {
    setActiveConvId(id);
    setSidebarRefresh((n) => n + 1);
  }, []);

  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "??";

  return (
    <ProtectedRoute>
      <div className="app-shell">

        {/* ── Sidebar ───────────────────────────────────── */}
        <aside className="sidebar">
          {/* Brand */}
          <div style={{ padding: "20px 16px 16px", borderBottom: "1px solid var(--border-subtle)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center",
                justifyContent: "center", flexShrink: 0,
                background: "linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.15))",
                border: "1px solid rgba(99,102,241,0.4)",
                boxShadow: "0 0 12px rgba(99,102,241,0.2)",
              }}>
                <Sparkles size={16} style={{ color: "var(--brand-400)" }} />
              </div>
              <div>
                <div className="font-bold text-gradient" style={{ fontSize: 15, lineHeight: 1 }}>AGEIS</div>
                <div style={{ fontSize: 10, marginTop: 3, color: "var(--text-muted)", letterSpacing: "0.04em" }}>Executive Intelligence</div>
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav style={{ flex: 1, overflowY: "auto", padding: "16px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 6, paddingLeft: 10, color: "var(--text-muted)", letterSpacing: "0.12em" }}>WORKSPACE</div>
            {NAV.map(({ id, Icon, label, badge }) => {
              const isActive = section === id;
              return (
                <button
                  key={id}
                  onClick={() => setSection(id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "9px 10px", borderRadius: 8,
                    background: isActive ? "rgba(99,102,241,0.12)" : "transparent",
                    border: "1px solid",
                    borderColor: isActive ? "rgba(99,102,241,0.28)" : "transparent",
                    borderLeft: isActive ? "2.5px solid var(--brand-500)" : "2.5px solid transparent",
                    color: isActive ? "var(--brand-400)" : "var(--text-secondary)",
                    cursor: "pointer", width: "100%", textAlign: "left",
                    transition: "all 0.15s ease", fontSize: 13.5, fontWeight: 500,
                  }}
                  onMouseEnter={(e) => { if (!isActive) { e.currentTarget.style.background = "var(--bg-hover)"; e.currentTarget.style.color = "var(--text-primary)"; } }}
                  onMouseLeave={(e) => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--text-secondary)"; } }}
                >
                  <Icon size={16} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>{label}</span>
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999,
                    background: isActive ? "rgba(99,102,241,0.2)" : "rgba(99,102,241,0.1)",
                    color: "var(--brand-400)", border: "1px solid rgba(99,102,241,0.2)",
                  }}>{badge}</span>
                </button>
              );
            })}

            <div style={{ fontSize: 10, fontWeight: 700, marginTop: 20, marginBottom: 6, paddingLeft: 10, color: "var(--text-muted)", letterSpacing: "0.12em" }}>COMING SOON</div>
            {COMING_SOON.map(({ Icon, label, phase }) => (
              <div key={label} style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "9px 10px", borderRadius: 8,
                borderLeft: "2.5px solid transparent",
                opacity: 0.38, cursor: "not-allowed", userSelect: "none",
                color: "var(--text-muted)", fontSize: 13.5, fontWeight: 500,
              }}>
                <Icon size={16} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}>{label}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--text-muted)" }}>
                  <Lock size={9} />
                  <span style={{ fontSize: 10 }}>{phase}</span>
                </div>
              </div>
            ))}
          </nav>

          {/* User profile strip */}
          <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "12px 10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 6px", borderRadius: 8 }}>
              <div style={{
                width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0,
                background: "linear-gradient(135deg, rgba(99,102,241,0.3), rgba(139,92,246,0.2))",
                color: "var(--brand-400)", border: "1px solid rgba(99,102,241,0.35)",
              }}>
                {initials}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="truncate" style={{ fontSize: 12, fontWeight: 500, color: "var(--text-primary)" }}>{user?.email}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>Free plan</div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                style={{
                  padding: 7, borderRadius: 7, border: "none", background: "transparent",
                  cursor: "pointer", color: "var(--text-muted)", transition: "all 0.15s ease",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(248,81,73,0.1)"; e.currentTarget.style.color = "var(--color-danger)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--text-muted)"; }}
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </aside>

        {/* ── Main Area ─────────────────────────────────── */}
        <div className="main-area flex flex-col h-full">

          {/* Top bar */}
          <div className="topbar flex-shrink-0">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-lg">{section === "chat" ? "💬" : "📋"}</span>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {section === "chat" ? "AI Chat" : "Tasks & Deadlines"}
                </h1>
                <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {section === "chat" ? "Streaming AI with conversation history" : "Natural language task management"}
                </p>
              </div>
            </div>
          </div>

          {/* Section content */}
          <div className="flex-1 overflow-hidden">

            {/* Chat Section */}
            {section === "chat" && (
              <div className="flex h-full">
                {/* Conversation sidebar inside main area */}
                <div style={{ width: 220, flexShrink: 0, borderRight: "1px solid var(--border-subtle)", background: "var(--bg-surface)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                  <ChatSidebar
                    activeId={activeConvId}
                    onSelect={setActiveConvId}
                    onNew={handleNewChat}
                    refreshTrigger={sidebarRefresh}
                  />
                </div>
                {/* Chat window */}
                <div className="flex-1 flex flex-col overflow-hidden" style={{ background: "var(--bg-base)" }}>
                  <ChatWindow conversationId={activeConvId} onConversationCreated={handleConvCreated} />
                </div>
              </div>
            )}

            {/* Tasks Section */}
            {section === "tasks" && (
              <div className="overflow-y-auto h-full px-6 py-6">
                <TaskManager />
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
