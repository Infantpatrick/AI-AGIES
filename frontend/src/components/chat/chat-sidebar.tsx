"use client";

import { useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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
        // backend may be offline
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [refreshTrigger]);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const commitRename = async (id: string) => {
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameConversation(id, renameValue.trim());
      setConvs((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch {
      // ignore
    }
    setRenamingId(null);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Delete this conversation?")) return;
    try {
      await deleteConversation(id);
      setConvs((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) onNew();
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div
        className="p-3 shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <button
          onClick={onNew}
          className="btn btn-primary btn-sm w-full justify-center"
        >
          <Plus size={14} />
          New conversation
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
        {loading && (
          <div className="flex flex-col gap-2 p-2">
            {[80, 55, 70].map((w, i) => (
              <div key={i} className="flex items-center gap-2 p-2">
                <div className="skeleton w-3.5 h-3.5 shrink-0" />
                <div className="skeleton h-3" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        )}

        {!loading && convs.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 px-4 gap-2.5 text-center">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: "#EDE9FE",
                color: "#7C3AED",
              }}
            >
              <MessageCircle size={16} />
            </div>
            <div
              className="text-xs font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              No conversations yet
            </div>
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Ask NOVA anything to begin a thread
            </div>
          </div>
        )}

        {convs.map((conv) => {
          const isActive = activeId === conv.id;
          const isRenaming = renamingId === conv.id;

          return (
            <div
              key={conv.id}
              onClick={() => {
                if (!isRenaming) onSelect(conv.id);
              }}
              className="group relative flex items-center gap-2 px-2.5 py-2 rounded-xl transition-all select-none"
              style={{
                cursor: isRenaming ? "default" : "pointer",
                border: "1px solid",
                borderColor: isActive
                  ? "rgba(124, 58, 237, 0.25)"
                  : "transparent",
                background: isActive ? "#EDE9FE" : "transparent",
              }}
            >
              <MessageSquare
                size={13}
                style={{
                  flexShrink: 0,
                  color: isActive ? "#7C3AED" : "var(--text-muted)",
                }}
              />

              {isRenaming ? (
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
                  className="flex-1 bg-transparent outline-none text-xs min-w-0"
                  style={{
                    borderBottom: "1px solid #7C3AED",
                    color: "var(--text-primary)",
                  }}
                />
              ) : (
                <span
                  className="flex-1 text-xs truncate min-w-0"
                  style={{
                    fontWeight: isActive ? 600 : 500,
                    color: isActive ? "#5B21B6" : "var(--text-secondary)",
                  }}
                >
                  {conv.title}
                </span>
              )}

              {!isRenaming && (
                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingId(conv.id);
                      setRenameValue(conv.title);
                    }}
                    title="Rename"
                    className="p-1 rounded hover:bg-[#DDD6FE]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    onClick={(e) => void handleDelete(e, conv.id)}
                    title="Delete"
                    className="p-1 rounded hover:bg-[#FFF1F2]"
                    style={{ color: "var(--color-danger)" }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
