"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Brain,
  Pencil,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace, type MemoryItem } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type CategoryFilter = "all" | MemoryItem["category"];

export default function MemoryPage() {
  const { memories, addMemory, updateMemory, deleteMemory } = useWorkspace();
  const { toast } = useToast();

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryItem | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [memCat, setMemCat] = useState<MemoryItem["category"]>("preference");
  const [pinned, setPinned] = useState(false);
  const [activeInContext, setActiveInContext] = useState(true);

  const filtered = memories
    .filter((m) => category === "all" || m.category === category)
    .filter((m) => {
      const q = search.trim().toLowerCase();
      return (
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setContent("");
    setMemCat("preference");
    setPinned(false);
    setActiveInContext(true);
    setModalOpen(true);
  };

  const openEdit = (m: MemoryItem) => {
    setEditing(m);
    setTitle(m.title);
    setContent(m.content);
    setMemCat(m.category);
    setPinned(m.pinned);
    setActiveInContext(m.activeInContext);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (editing) {
      updateMemory(editing.id, {
        title: title.trim(),
        content: content.trim(),
        category: memCat,
        pinned,
        activeInContext,
      });
      toast({
        title: "Memory updated",
        description: title.trim(),
        variant: "success",
      });
    } else {
      addMemory({
        title: title.trim(),
        content: content.trim(),
        category: memCat,
        pinned,
        activeInContext,
      });
      toast({
        title: "Memory saved",
        description: title.trim(),
        variant: "success",
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Memory</h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            User-approved context, preferences, and goals that guide NOVA AI.
            (Documents &amp; notes live separately in{" "}
            <Link
              href="/dashboard/library"
              className="font-semibold underline"
              style={{ color: "#7C3AED" }}
            >
              Personal Library
            </Link>
            .)
          </p>
        </div>

        <button onClick={openCreate} className="btn btn-primary btn-sm w-fit">
          <Plus size={14} />
          Add Memory
        </button>
      </div>

      {/* Transparency Banner */}
      <div
        className="card p-4 flex items-center gap-3"
        style={{
          background: "#F5F1FF",
          borderColor: "rgba(124, 58, 237, 0.2)",
        }}
      >
        <ShieldCheck size={18} style={{ color: "#7C3AED", flexShrink: 0 }} />
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          You control every memory NOVA uses. Toggle whether an item is shared
          with NOVA AI in conversations, or edit and delete entries anytime.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div
          className="flex flex-wrap p-1 rounded-xl text-xs font-medium w-fit"
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {(
            ["all", "preference", "goal", "context", "fact"] as CategoryFilter[]
          ).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className="px-3 py-1.5 rounded-lg capitalize transition-all"
              style={{
                background: category === c ? "#7C3AED" : "transparent",
                color: category === c ? "#FFFFFF" : "var(--text-secondary)",
              }}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search memories..."
            className="input pl-8 py-1.5 text-xs sm:w-64"
          />
        </div>
      </div>

      {/* Memory Cards */}
      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Brain size={28} style={{ color: "#7C3AED" }} />
          <h3>No matching memories</h3>
          <p>
            Save your personal preferences, goals, or context to tailor NOVA AI
            responses.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="card card-hover p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full"
                      style={{ background: "#EDE9FE", color: "#6D28D9" }}
                    >
                      {m.category}
                    </span>
                    {m.pinned && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                        style={{ background: "#F3EEFF", color: "#7C3AED" }}
                      >
                        <Pin size={10} />
                        Pinned
                      </span>
                    )}
                    <button
                      onClick={() =>
                        updateMemory(m.id, {
                          activeInContext: !m.activeInContext,
                        })
                      }
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                      style={{
                        background: m.activeInContext ? "#ECFDF5" : "#F8FAFC",
                        color: m.activeInContext ? "#059669" : "#64748B",
                      }}
                    >
                      <Sparkles size={9} />
                      {m.activeInContext ? "Active in AI" : "Paused"}
                    </button>
                  </div>
                  <span
                    className="text-[10px] shrink-0"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {m.updatedAt}
                  </span>
                </div>
                <h2
                  className="text-sm font-bold mb-1"
                  style={{ color: "var(--text-primary)" }}
                >
                  {m.title}
                </h2>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {m.content}
                </p>
              </div>

              <div
                className="pt-3 flex items-center justify-end gap-2"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <button
                  onClick={() => {
                    updateMemory(m.id, { pinned: !m.pinned });
                    toast({
                      title: m.pinned ? "Unpinned" : "Pinned memory",
                      variant: "info",
                    });
                  }}
                  className="btn btn-ghost btn-xs"
                >
                  <Pin size={11} />
                  {m.pinned ? "Unpin" : "Pin"}
                </button>
                <button
                  onClick={() => openEdit(m)}
                  className="btn btn-soft btn-xs"
                >
                  <Pencil size={11} />
                  Edit
                </button>
                <button
                  onClick={() => {
                    deleteMemory(m.id);
                    toast({ title: "Memory deleted", variant: "info" });
                  }}
                  className="btn btn-danger btn-xs"
                >
                  <Trash2 size={11} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {editing ? "Edit Memory" : "New Memory"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input"
                  placeholder="e.g. Study focus hours"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Type
                </label>
                <select
                  value={memCat}
                  onChange={(e) =>
                    setMemCat(e.target.value as MemoryItem["category"])
                  }
                  className="input text-xs"
                >
                  <option value="preference">Preference</option>
                  <option value="goal">Goal</option>
                  <option value="context">Context</option>
                  <option value="fact">Personal Fact</option>
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Memory Details
                </label>
                <textarea
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  className="flex items-center gap-2 text-xs cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  Pin memory to top
                </label>
                <label
                  className="flex items-center gap-2 text-xs cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <input
                    type="checkbox"
                    checked={activeInContext}
                    onChange={(e) => setActiveInContext(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  Include in NOVA AI assistant context
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  {editing ? "Save Changes" : "Save Memory"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
