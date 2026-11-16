"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/protected-route";
import TaskManager from "@/components/tasks/task-manager";
import ChatSidebar from "@/components/chat/chat-sidebar";
import ChatWindow from "@/components/chat/chat-window";
import { useAuth } from "@/contexts/auth-context";

type Section = "chat" | "tasks";

const NAV = [
  { id: "chat" as Section, icon: "💬", label: "AI Chat", badge: "Live" },
  { id: "tasks" as Section, icon: "📋", label: "Tasks", badge: "Live" },
];

const COMING_SOON = [
  { icon: "📄", label: "Documents", phase: "Phase 5" },
  { icon: "🧠", label: "Memory", phase: "Phase 6" },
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
          <div className="flex items-center gap-2.5 px-4 py-4" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center glow" style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)", flexShrink: 0 }}>
              <svg className="w-3.5 h-3.5" style={{ color: "var(--brand-400)" }} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
              </svg>
            </div>
            <span className="font-bold text-sm text-gradient">AGEIS</span>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto px-2 py-3">
            <div className="text-xs font-semibold px-2 mb-2" style={{ color: "var(--text-muted)", letterSpacing: "0.08em" }}>WORKSPACE</div>
            {NAV.map((item) => (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`nav-item w-full text-left mb-0.5 ${section === item.id ? "active" : ""}`}
              >
                <span className="text-base w-5 text-center">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(99,102,241,0.12)", color: "var(--brand-400)", fontSize: 10, fontWeight: 600 }}>
                  {item.badge}
                </span>
              </button>
            ))}

            <div className="text-xs font-semibold px-2 mb-2 mt-5" style={{ color: "var(--text-muted)", letterSpacing: "0.08em" }}>COMING SOON</div>
            {COMING_SOON.map((item) => (
              <div key={item.label} className="nav-item opacity-40 cursor-not-allowed select-none">
                <span className="text-base w-5 text-center">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                <span className="text-xs" style={{ color: "var(--text-muted)", fontSize: 10 }}>{item.phase}</span>
              </div>
            ))}
          </nav>

          {/* User profile strip */}
          <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "12px 10px" }}>
            <div className="flex items-center gap-2.5 px-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: "rgba(99,102,241,0.2)", color: "var(--brand-400)", border: "1px solid rgba(99,102,241,0.3)" }}>
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium truncate" style={{ color: "var(--text-primary)" }}>{user?.email}</div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>Free plan</div>
              </div>
              <button onClick={handleLogout} title="Sign out" className="p-1.5 rounded-lg transition-colors" style={{ color: "var(--text-muted)" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "var(--bg-hover)"; e.currentTarget.style.color = "var(--color-danger)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--text-muted)"; }}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />
                </svg>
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
