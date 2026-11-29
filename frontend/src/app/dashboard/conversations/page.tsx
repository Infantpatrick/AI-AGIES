"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  MessageSquare,
  MessagesSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  deleteConversation,
  listConversations,
  renameConversation,
  type ConversationResponse,
} from "@/lib/api-client";
import { useToast } from "@/contexts/toast-context";

export default function ConversationsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [convs, setConvs] = useState<ConversationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const list = await listConversations();
        if (mounted) setConvs(list);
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
  }, []);

  const handleRename = async (id: string) => {
    if (!renameTitle.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameConversation(id, renameTitle.trim());
      setConvs((prev) => prev.map((c) => (c.id === id ? updated : c)));
      toast({ title: "Conversation renamed", variant: "success" });
    } catch {
      toast({ title: "Could not rename conversation", variant: "error" });
    }
    setRenamingId(null);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteConversation(id);
      setConvs((prev) => prev.filter((c) => c.id !== id));
      toast({ title: "Conversation deleted", variant: "info" });
    } catch {
      toast({ title: "Could not delete conversation", variant: "error" });
    }
  };

  const filtered = convs.filter((c) =>
    c.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Conversations</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Browse, rename, and resume your past AGEIS assistant sessions.
          </p>
        </div>

        <Link href="/dashboard/chat" className="btn btn-primary btn-sm w-fit">
          <Plus size={14} />
          New Conversation
        </Link>
      </div>

      <div className="relative max-w-sm">
        <Search
          size={13}
          className="absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color: "var(--text-muted)" }}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversation titles..."
          className="input pl-8 py-2 text-xs"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty-state">
          <MessagesSquare size={28} style={{ color: "#C4B5FD" }} />
          <h3>No conversations yet</h3>
          <p>
            Start an AI Assistant session to create persistent, searchable conversation history.
          </p>
          <Link href="/dashboard/chat" className="btn btn-primary btn-sm mt-2">
            Start AI Chat
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((conv) => (
            <div
              key={conv.id}
              className="card card-hover p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: "rgba(168, 85, 247, 0.16)",
                    border: "1px solid rgba(196, 181, 253, 0.2)",
                  }}
                >
                  <MessageSquare size={15} style={{ color: "#C4B5FD" }} />
                </div>
                <div className="min-w-0 flex-1">
                  {renamingId === conv.id ? (
                    <input
                      value={renameTitle}
                      onChange={(e) => setRenameTitle(e.target.value)}
                      onBlur={() => void handleRename(conv.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleRename(conv.id);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      autoFocus
                      className="input py-1 text-xs"
                    />
                  ) : (
                    <h2 className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {conv.title}
                    </h2>
                  )}
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                    {conv.message_count} messages · Updated{" "}
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => router.push(`/dashboard/chat?c=${conv.id}`)}
                  className="btn btn-primary btn-xs"
                >
                  Open
                  <ArrowUpRight size={12} />
                </button>
                <button
                  onClick={() => {
                    setRenamingId(conv.id);
                    setRenameTitle(conv.title);
                  }}
                  className="btn btn-ghost btn-xs"
                >
                  <Pencil size={12} />
                </button>
                <button
                  onClick={() => void handleDelete(conv.id)}
                  className="btn btn-danger btn-xs"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
