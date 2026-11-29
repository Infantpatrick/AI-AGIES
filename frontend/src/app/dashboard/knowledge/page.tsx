"use client";

import { useState } from "react";
import {
  BookOpen,
  FileText,
  Folder,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWorkspace, type WorkspaceDoc } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

export default function KnowledgePage() {
  const { docs, addDoc, deleteDoc } = useWorkspace();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(docs[0]?.id ?? null);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("Research");
  const [docType, setDocType] = useState<WorkspaceDoc["type"]>("markdown");
  const [tagsRaw, setTagsRaw] = useState("");
  const [content, setContent] = useState("");

  const filtered = docs.filter((d) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.folder.toLowerCase().includes(q) ||
      d.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const activeDoc =
    filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setTitle(file.name.replace(/\.(md|txt)$/i, ""));
    setContent(text.slice(0, 8000));
    setModalOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    addDoc({
      title: title.trim(),
      folder: folder.trim() || "General",
      type: docType,
      content: content.trim(),
      tags: tags.length ? tags : ["workspace"],
    });
    toast({ title: "Document added", description: title.trim(), variant: "success" });
    setTitle("");
    setContent("");
    setTagsRaw("");
    setModalOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Knowledge Base</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Organize reference specs, research notes, and briefs for your AI workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="btn btn-ghost btn-sm cursor-pointer">
            <Upload size={14} />
            Import .md/.txt
            <input
              type="file"
              accept=".md,.txt,text/plain,text/markdown"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>
          <button onClick={() => setModalOpen(true)} className="btn btn-primary btn-sm">
            <Plus size={14} />
            New Document
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Document List */}
        <div className="lg:col-span-5 flex flex-col gap-3">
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
              placeholder="Search documents, folders, tags..."
              className="input pl-8 py-2 text-xs"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="card empty-state">
              <BookOpen size={26} style={{ color: "#C4B5FD" }} />
              <h3>No documents found</h3>
              <p>Create or import a document to populate your knowledge base.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filtered.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedId(doc.id)}
                    className="card card-hover p-4 text-left flex flex-col gap-2"
                    style={{
                      borderColor: isSelected ? "rgba(168, 85, 247, 0.5)" : undefined,
                      background: isSelected ? "rgba(168, 85, 247, 0.12)" : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText size={14} style={{ color: "#C4B5FD", flexShrink: 0 }} />
                        <span className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                          {doc.title}
                        </span>
                      </div>
                      <span className="text-[10px] shrink-0" style={{ color: "var(--text-muted)" }}>
                        {doc.updatedAt}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                      <span className="flex items-center gap-1">
                        <Folder size={11} />
                        {doc.folder}
                      </span>
                      <span>·</span>
                      <span className="uppercase text-[10px]" style={{ color: "#C4B5FD" }}>
                        {doc.type}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Document Preview */}
        <div className="lg:col-span-7 card p-6 min-h-[360px] flex flex-col justify-between gap-4">
          {activeDoc ? (
            <>
              <div>
                <div
                  className="flex items-start justify-between gap-3 pb-4 mb-4"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                        style={{ background: "rgba(168, 85, 247, 0.16)", color: "#C4B5FD" }}
                      >
                        {activeDoc.folder}
                      </span>
                      <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                        Updated {activeDoc.updatedAt}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                      {activeDoc.title}
                    </h2>
                  </div>
                  <button
                    onClick={() => {
                      deleteDoc(activeDoc.id);
                      setSelectedId(null);
                      toast({ title: "Document removed", variant: "info" });
                    }}
                    className="btn btn-danger btn-xs"
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>

                <div
                  className="text-sm leading-relaxed whitespace-pre-wrap"
                  style={{ color: "var(--text-primary)" }}
                >
                  {activeDoc.content}
                </div>
              </div>

              <div
                className="pt-4 flex flex-wrap items-center gap-2"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <Tag size={12} style={{ color: "var(--text-muted)" }} />
                {activeDoc.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] px-2.5 py-0.5 rounded-full"
                    style={{
                      background: "rgba(41, 29, 64, 0.9)",
                      border: "1px solid var(--border-subtle)",
                      color: "#C4B5FD",
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-state my-auto">
              <BookOpen size={28} style={{ color: "#C4B5FD" }} />
              <h3>Select a document</h3>
              <p>Choose an entry on the left to inspect its contents and metadata.</p>
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-lg w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Add Knowledge Document
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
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
                  placeholder="e.g. API Security Checklist"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Folder
                  </label>
                  <input
                    type="text"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Type
                  </label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as WorkspaceDoc["type"])}
                    className="input text-xs"
                  >
                    <option value="markdown">Markdown</option>
                    <option value="spec">Spec</option>
                    <option value="research">Research</option>
                    <option value="notes">Notes</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="rag, planning, architecture"
                  className="input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Content
                </label>
                <textarea
                  rows={5}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-ghost btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
