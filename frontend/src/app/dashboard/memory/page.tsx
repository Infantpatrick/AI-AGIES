"use client";

import { useState } from "react";
import {
  Brain,
  Pencil,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace, type WorkspaceMemory } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type CategoryFilter = "all" | WorkspaceMemory["category"];

export default function MemoryPage() {
  const { memories, addMemory, updateMemory, deleteMemory } = useWorkspace();
  const { toast } = useToast();

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceMemory | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [memCat, setMemCat] = useState<WorkspaceMemory["category"]>("note");
  const [pinned, setPinned] = useState(false);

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
    setMemCat("note");
    setPinned(false);
    setModalOpen(true);
  };

  const openEdit = (m: WorkspaceMemory) => {
    setEditing(m);
    setTitle(m.title);
    setContent(m.content);
    setMemCat(m.category);
    setPinned(m.pinned);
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
      });
      toast({ title: "Memory updated", description: title.trim(), variant: "success" });
    } else {
      addMemory({
        title: title.trim(),
        content: content.trim(),
        category: memCat,
        pinned,
      });
      toast({ title: "Memory saved", description: title.trim(), variant: "success" });
    }
    setModalOpen(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Personal Memory</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            User-controlled long-term preferences, active goals, and workspace notes.
          </p>
        </div>

        <button onClick={openCreate} className="btn btn-primary btn-sm w-fit">
          <Plus size={14} />
          Add Memory / Note
        </button>
      </div>

      {/* Transparency banner */}
      <div
        className="card p-4 flex items-center gap-3"
        style={{ borderColor: "rgba(168, 85, 247, 0.24)" }}
      >
        <ShieldCheck size={18} style={{ color: "#C4B5FD", flexShrink: 0 }} />
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          You have full control over what AGEIS remembers. Pin high-signal goals or edit/delete any entry at any time.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div
          className="flex flex-wrap p-1 rounded-xl text-xs font-medium w-fit"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
        >
          {(["all", "preference", "goal", "note", "context"] as CategoryFilter[]).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg capitalize ${
                category === c ? "bg-primary text-white" : ""
              }`}
              style={{ color: category === c ? "#FAF5FF" : "var(--text-secondary)" }}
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
          <Brain size={28} style={{ color: "#C4B5FD" }} />
          <h3>No matching memories</h3>
          <p>Add a new preference, goal, or note to guide your AGEIS assistant.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div key={m.id} className="card card-hover p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                      style={{
                        background: "rgba(168, 85, 247, 0.16)",
                        color: "#C4B5FD",
                      }}
                    >
                      {m.category}
                    </span>
                    {m.pinned && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                        style={{
                          background: "rgba(139, 92, 246, 0.2)",
                          color: "#DDD6FE",
                        }}
                      >
                        <Pin size={10} />
                        Pinned
                      </span>
                    )}
                  </div>
                  <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                    {m.updatedAt}
                  </span>
                </div>
                <h2 className="text-sm font-semibold mb-1.5" style={{ color: "var(--text-primary)" }}>
                  {m.title}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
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
                    toast({ title: m.pinned ? "Unpinned" : "Pinned memory", variant: "info" });
                  }}
                  className="btn btn-ghost btn-xs"
                >
                  <Pin size={11} />
                  {m.pinned ? "Unpin" : "Pin"}
                </button>
                <button onClick={() => openEdit(m)} className="btn btn-ghost btn-xs">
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
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                {editing ? "Edit Memory" : "New Memory / Note"}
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
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input"
                  placeholder="e.g. Weekly deep work rule"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Category
                </label>
                <select
                  value={memCat}
                  onChange={(e) => setMemCat(e.target.value as WorkspaceMemory["category"])}
                  className="input text-xs"
                >
                  <option value="note">Note</option>
                  <option value="goal">Goal</option>
                  <option value="preference">Preference</option>
                  <option value="context">Context</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Content
                </label>
                <textarea
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: "var(--text-secondary)" }}>
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="accent-[#A855F7]"
                />
                Pin to top of Memory Insights
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-ghost btn-sm">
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
