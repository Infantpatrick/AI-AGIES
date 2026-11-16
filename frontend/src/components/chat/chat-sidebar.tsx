"use client";

import { useEffect, useRef, useState } from "react";
import {
  ConversationResponse,
  deleteConversation,
  listConversations,
  renameConversation,
} from "@/lib/api-client";

interface ChatSidebarProps {
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  refreshTrigger: number; // increment to force a reload
}

export default function ChatSidebar({
  activeId,
  onSelect,
  onNew,
  refreshTrigger,
}: ChatSidebarProps) {
  const [convs, setConvs] = useState<ConversationResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (mounted) setLoading(true);
      try {
        const data = await listConversations();
        if (mounted) setConvs(data);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => { mounted = false; };
  }, [refreshTrigger]);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const startRename = (conv: ConversationResponse) => {
    setRenamingId(conv.id);
    setRenameValue(conv.title);
  };

  const commitRename = async (id: string) => {
    if (!renameValue.trim()) { setRenamingId(null); return; }
    try {
      const updated = await renameConversation(id, renameValue.trim());
      setConvs((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch {/* ignore */}
    setRenamingId(null);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Delete this conversation?")) return;
    try {
      await deleteConversation(id);
      setConvs((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) onNew();
    } catch {/* ignore */}
  };

  return (
    <aside className="w-60 flex-shrink-0 flex flex-col h-full bg-surface border-r border-border/40 rounded-l-xl overflow-hidden">
      {/* New chat button */}
      <div className="p-3 border-b border-border/40">
        <button
          onClick={onNew}
          className="w-full text-sm font-medium py-2 px-3 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors flex items-center gap-2"
        >
          <span className="text-base">✦</span> New Chat
        </button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto py-2 px-2 flex flex-col gap-1">
        {loading && (
          <p className="text-xs text-muted text-center py-4">Loading…</p>
        )}
        {!loading && convs.length === 0 && (
          <p className="text-xs text-muted text-center py-4">No conversations yet.</p>
        )}
        {convs.map((conv) => (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={`group flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-colors text-sm ${
              activeId === conv.id
                ? "bg-primary/15 text-foreground"
                : "hover:bg-surface-hover text-muted hover:text-foreground"
            }`}
          >
            {renamingId === conv.id ? (
              <input
                ref={renameRef}
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => void commitRename(conv.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void commitRename(conv.id);
                  if (e.key === "Escape") setRenamingId(null);
                }}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 bg-transparent border-b border-primary outline-none text-sm"
              />
            ) : (
              <span className="flex-1 truncate">{conv.title}</span>
            )}

            {/* Action buttons — visible on hover */}
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); startRename(conv); }}
                title="Rename"
                className="text-muted hover:text-foreground p-0.5 rounded"
              >
                ✎
              </button>
              <button
                onClick={(e) => void handleDelete(e, conv.id)}
                title="Delete"
                className="text-muted hover:text-red-400 p-0.5 rounded"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
