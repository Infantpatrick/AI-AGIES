"use client";

import { Suspense, useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import ChatSidebar from "@/components/chat/chat-sidebar";
import ChatWindow from "@/components/chat/chat-window";
import { useWorkspace } from "@/contexts/workspace-context";

function ChatPageInner() {
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get("c");
  const autoStartVoice = searchParams.get("voice") === "1";
  const { refreshConversations } = useWorkspace();

  const [selectedConvId, setSelectedConvId] = useState<string | null>(
    initialConvId
  );
  const [explicitNew, setExplicitNew] = useState(false);
  const [sidebarRefresh, setSidebarRefresh] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);

  const activeConvId = explicitNew ? null : (selectedConvId ?? initialConvId);

  const handleSelectConv = useCallback((id: string) => {
    setExplicitNew(false);
    setSelectedConvId(id);
    setHistoryOpen(false);
  }, []);

  const handleNewChat = useCallback(() => {
    setExplicitNew(true);
    setSelectedConvId(null);
    setHistoryOpen(false);
  }, []);

  const handleConvCreated = useCallback(
    (id: string) => {
      setExplicitNew(false);
      setSelectedConvId(id);
      setSidebarRefresh((n) => n + 1);
      void refreshConversations();
    },
    [refreshConversations]
  );

  return (
    <div className="flex h-[calc(100dvh-68px)] overflow-hidden relative">
      {historyOpen && (
        <div
          className="flex flex-col shrink-0 overflow-hidden fade-in"
          style={{
            width: 256,
            borderRight: "1px solid var(--border-subtle)",
            background: "#FFFFFF",
          }}
        >
          <ChatSidebar
            activeId={activeConvId}
            onSelect={handleSelectConv}
            onNew={handleNewChat}
            refreshTrigger={sidebarRefresh}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <ChatWindow
          conversationId={activeConvId}
          onConversationCreated={handleConvCreated}
          onToggleHistory={() => setHistoryOpen((o) => !o)}
          onNewChat={handleNewChat}
          historyOpen={historyOpen}
          autoStartVoice={autoStartVoice}
        />
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs" style={{ color: "var(--text-secondary)" }}>
          Loading NOVA AI Assistant…
        </div>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}
