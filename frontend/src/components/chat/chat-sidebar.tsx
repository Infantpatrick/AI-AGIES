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
  refreshTrigger: number;
}

export default function ChatSidebar({ activeId, onSelect, onNew, refreshTrigger }: ChatSidebarProps) {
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
      } catch { /* ignore */ }
      finally { if (mounted) setLoading(false); }
    };
    void load();
    return () => { mounted = false; };
  }, [refreshTrigger]);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const commitRename = async (id: string) => {
    if (!renameValue.trim()) { setRenamingId(null); return; }
    try {
      const updated = await renameConversation(id, renameValue.trim());
      setConvs((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch { /* ignore */ }
    setRenamingId(null);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Delete this conversation?")) return;
    try {
      await deleteConversation(id);
      setConvs((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) onNew();
    } catch { /* ignore */ }
  };

  return (
    <div className="flex flex-col h-full">
      {/* New chat */}
      <div style={{ padding: "12px 10px", borderBottom: "1px solid var(--border-subtle)" }}>
        <button onClick={onNew} className="btn btn-ghost w-full" style={{ justifyContent: "flex-start", gap: 8, fontSize: 13 }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          New conversation
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-0.5">
        {loading && (
          <div className="flex flex-col gap-1.5 px-1 mt-2">
            {[1, 2, 3].map((n) => <div key={n} className="skeleton h-8 rounded-lg" />)}
          </div>
        )}

        {!loading && convs.length === 0 && (
          <div className="text-center py-8" style={{ color: "var(--text-muted)", fontSize: 12 }}>
            <div className="text-2xl mb-2">💬</div>
            <div>No conversations yet</div>
          </div>
        )}

        {convs.map((conv) => (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className="group relative flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-all"
            style={{
              background: activeId === conv.id ? "rgba(99,102,241,0.12)" : "transparent",
              border: activeId === conv.id ? "1px solid rgba(99,102,241,0.2)" : "1px solid transparent",
            }}
            onMouseEnter={(e) => { if (activeId !== conv.id) e.currentTarget.style.background = "var(--bg-hover)"; }}
            onMouseLeave={(e) => { if (activeId !== conv.id) e.currentTarget.style.background = "transparent"; }}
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
                className="flex-1 bg-transparent outline-none text-xs"
                style={{ color: "var(--text-primary)", borderBottom: "1px solid var(--brand-500)" }}
              />
            ) : (
              <span className="flex-1 text-xs truncate" style={{ color: activeId === conv.id ? "var(--brand-400)" : "var(--text-secondary)" }}>
                {conv.title}
              </span>
            )}

            {/* Hover actions */}
            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-0.5 flex-shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setRenamingId(conv.id); setRenameValue(conv.title); }}
                className="p-1 rounded hover:bg-white/5 transition-colors"
                style={{ color: "var(--text-muted)" }}
                title="Rename"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Z" />
                </svg>
              </button>
              <button
                onClick={(e) => void handleDelete(e, conv.id)}
                className="p-1 rounded hover:bg-red-500/10 transition-colors"
                style={{ color: "var(--text-muted)" }}
                title="Delete"
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
