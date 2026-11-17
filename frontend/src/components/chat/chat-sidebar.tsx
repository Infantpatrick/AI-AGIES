"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";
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

  /* ── Load list whenever refreshTrigger changes ─────────── */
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

  /* ── Auto-focus rename input ───────────────────────────── */
  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  /* ── Rename commit ─────────────────────────────────────── */
  const commitRename = async (id: string) => {
    if (!renameValue.trim()) { setRenamingId(null); return; }
    try {
      const updated = await renameConversation(id, renameValue.trim());
      setConvs((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch { /* ignore */ }
    setRenamingId(null);
  };

  /* ── Delete with confirmation ──────────────────────────── */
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
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>

      {/* ── New conversation button ─────────────────────────── */}
      <div style={{ padding: "12px 10px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
        <button
          onClick={onNew}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            width: "100%",
            padding: "8px 12px",
            borderRadius: 9,
            border: "1px solid rgba(99,102,241,0.3)",
            background: "rgba(99,102,241,0.08)",
            color: "var(--brand-400)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            transition: "all 0.15s ease",
            letterSpacing: "0.01em",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(99,102,241,0.16)";
            e.currentTarget.style.borderColor = "rgba(99,102,241,0.5)";
            e.currentTarget.style.boxShadow = "0 0 10px rgba(99,102,241,0.15)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(99,102,241,0.08)";
            e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          <Plus size={15} style={{ flexShrink: 0 }} />
          New conversation
        </button>
      </div>

      {/* ── Conversation list ───────────────────────────────── */}
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 8px", display: "flex", flexDirection: "column", gap: 2 }}>

        {/* Loading skeletons */}
        {loading && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 4px" }}>
            {[80, 55, 70].map((w, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px" }}>
                <div className="skeleton" style={{ width: 14, height: 14, borderRadius: 3, flexShrink: 0 }} />
                <div className="skeleton" style={{ height: 11, borderRadius: 4, width: `${w}%` }} />
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && convs.length === 0 && (
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            padding: "40px 16px", gap: 10, color: "var(--text-muted)",
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center",
              justifyContent: "center", background: "rgba(99,102,241,0.08)",
              border: "1px solid rgba(99,102,241,0.15)",
            }}>
              <MessageCircle size={16} style={{ color: "rgba(99,102,241,0.45)" }} />
            </div>
            <div style={{ fontSize: 12, fontWeight: 500, textAlign: "center", lineHeight: 1.5 }}>
              No conversations yet
            </div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", opacity: 0.6, textAlign: "center" }}>
              Start a new chat to get going
            </div>
          </div>
        )}

        {/* Conversation rows */}
        {convs.map((conv) => {
          const isActive = activeId === conv.id;
          const isRenaming = renamingId === conv.id;

          return (
            <div
              key={conv.id}
              onClick={() => { if (!isRenaming) onSelect(conv.id); }}
              className="group"
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 8px 7px 10px",
                borderRadius: 8,
                cursor: isRenaming ? "default" : "pointer",
                transition: "background 0.13s ease, border-color 0.13s ease",
                border: "1px solid",
                borderColor: isActive ? "rgba(99,102,241,0.25)" : "transparent",
                borderLeft: isActive ? "2px solid var(--brand-500)" : "2px solid transparent",
                background: isActive ? "rgba(99,102,241,0.1)" : "transparent",
                userSelect: "none",
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = "var(--bg-hover)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = "transparent";
                }
              }}
            >
              {/* Row icon */}
              <MessageSquare
                size={13}
                style={{
                  flexShrink: 0,
                  color: isActive ? "var(--brand-400)" : "var(--text-muted)",
                  opacity: isActive ? 1 : 0.6,
                  transition: "color 0.13s ease",
                }}
              />

              {/* Title or rename input */}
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
                  style={{
                    flex: 1,
                    background: "transparent",
                    outline: "none",
                    border: "none",
                    borderBottom: "1px solid var(--brand-500)",
                    color: "var(--text-primary)",
                    fontSize: 12,
                    fontFamily: "inherit",
                    padding: "1px 0",
                    minWidth: 0,
                  }}
                />
              ) : (
                <span
                  style={{
                    flex: 1,
                    fontSize: 12.5,
                    fontWeight: isActive ? 500 : 400,
                    color: isActive ? "var(--brand-400)" : "var(--text-secondary)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    minWidth: 0,
                    transition: "color 0.13s ease",
                  }}
                >
                  {conv.title}
                </span>
              )}

              {/* Hover action buttons */}
              {!isRenaming && (
                <div
                  className="opacity-0 group-hover:opacity-100"
                  style={{
                    display: "flex",
                    gap: 2,
                    flexShrink: 0,
                    transition: "opacity 0.15s ease",
                  }}
                >
                  {/* Rename */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingId(conv.id);
                      setRenameValue(conv.title);
                    }}
                    title="Rename"
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 5,
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--text-muted)",
                      transition: "background 0.13s ease, color 0.13s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(99,102,241,0.12)";
                      e.currentTarget.style.color = "var(--brand-400)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.color = "var(--text-muted)";
                    }}
                  >
                    <Pencil size={11} />
                  </button>

                  {/* Delete */}
                  <button
                    onClick={(e) => void handleDelete(e, conv.id)}
                    title="Delete"
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 5,
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--text-muted)",
                      transition: "background 0.13s ease, color 0.13s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(248,81,73,0.1)";
                      e.currentTarget.style.color = "var(--color-danger)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.color = "var(--text-muted)";
                    }}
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
