"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/protected-route";
import TaskManager from "@/components/tasks/task-manager";
import ChatSidebar from "@/components/chat/chat-sidebar";
import ChatWindow from "@/components/chat/chat-window";
import { useAuth } from "@/contexts/auth-context";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  // Chat state
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [sidebarRefresh, setSidebarRefresh] = useState(0);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const handleNewChat = useCallback(() => {
    setActiveConvId(null);
  }, []);

  const handleConversationCreated = useCallback((id: string) => {
    setActiveConvId(id);
    setSidebarRefresh((n) => n + 1);
  }, []);

  const handleSelectConv = useCallback((id: string) => {
    setActiveConvId(id);
  }, []);

  return (
    <ProtectedRoute>
      <main className="flex-1 flex flex-col px-4 py-8 max-w-5xl mx-auto w-full gap-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/50">
          <div>
            <h1 className="text-2xl font-bold text-gradient">Dashboard</h1>
            <p className="text-sm text-muted mt-1">
              Welcome back,{" "}
              <span className="text-foreground font-medium">{user?.email}</span>
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm text-muted hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-surface-hover border border-border/40"
          >
            Sign out
          </button>
        </div>

        {/* Phase 4: AI Chat */}
        <section aria-labelledby="chat-section" className="flex flex-col gap-4">
          <div>
            <h2 id="chat-section" className="text-lg font-bold text-foreground">
              AI Chat
            </h2>
            <p className="text-xs text-muted">
              Streaming AI assistant with conversation history. Powered by AGEIS.
            </p>
          </div>

          {/* Chat panel */}
          <div className="flex h-[520px] rounded-xl border border-border/40 overflow-hidden bg-background">
            <ChatSidebar
              activeId={activeConvId}
              onSelect={handleSelectConv}
              onNew={handleNewChat}
              refreshTrigger={sidebarRefresh}
            />
            <ChatWindow
              conversationId={activeConvId}
              onConversationCreated={handleConversationCreated}
            />
          </div>
        </section>

        {/* Phase 3: Task & Deadline Manager */}
        <section aria-labelledby="tasks-section" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="tasks-section" className="text-lg font-bold text-foreground">
                Tasks &amp; Deadlines
              </h2>
              <p className="text-xs text-muted">
                AI-guided quick-add, subtasks, recurrence, and deadline management.
              </p>
            </div>
          </div>

          <TaskManager />
        </section>

        {/* System capabilities footer */}
        <div className="pt-6 border-t border-border/40">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
            Coming Next
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                icon: "📄",
                title: "Documents & Notes",
                description: "RAG intelligence with source citations",
                phase: "Phase 5",
              },
              {
                icon: "🧠",
                title: "Transparent Memory",
                description: "User-controlled, inspectable context store",
                phase: "Phase 6",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="glass rounded-xl p-4 flex flex-col gap-1.5 opacity-65"
              >
                <div className="text-xl">{feature.icon}</div>
                <h4 className="font-medium text-xs text-foreground">{feature.title}</h4>
                <p className="text-[11px] text-muted">{feature.description}</p>
                <span className="text-[10px] text-primary/70 mt-auto pt-2">{feature.phase}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Phase indicator footer */}
        <p className="text-center text-xs text-muted/50 pb-4">
          AGEIS v0.1.0 — Phase 4: AI Chat (SSE streaming) ✓
        </p>
      </main>
    </ProtectedRoute>
  );
}
