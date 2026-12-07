"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BookOpen,
  Download,
  FileText,
  Folder,
  FolderPlus,
  MessageSquare,
  NotebookPen,
  Pencil,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { streamChat } from "@/lib/api-client";
import {
  LIBRARY_CATEGORIES,
  type LibraryCategory,
  type LibraryItem,
} from "@/lib/library-db";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function LibraryPageInner() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") as LibraryCategory | null;

  const {
    libraryItems,
    libraryFolders,
    libraryLoading,
    uploadFilesToLibrary,
    saveNoteToLibrary,
    renameOrMoveLibraryItem,
    removeLibraryItem,
    addLibraryFolder,
    removeLibraryFolder,
  } = useWorkspace();
  const { toast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<
    "all" | LibraryCategory
  >(
    initialCat && LIBRARY_CATEGORIES.some((c) => c.id === initialCat)
      ? initialCat
      : "all"
  );
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Upload input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Note modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>();
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteCategory, setNoteCategory] = useState<LibraryCategory>("notes");
  const [noteTags, setNoteTags] = useState("");

  // Folder modal
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderCategory, setFolderCategory] =
    useState<LibraryCategory>("study");
  const [folderParentId, setFolderParentId] = useState<string>("");

  // Rename / Organise modal
  const [organiseItem, setOrganiseItem] = useState<LibraryItem | null>(null);
  const [orgTitle, setOrgTitle] = useState("");
  const [orgCategory, setOrgCategory] = useState<LibraryCategory>("pdfs");
  const [orgFolderId, setOrgFolderId] = useState<string>("");

  // AI Summarize & Document Q&A state
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiStreaming, setAiStreaming] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  const visibleFolders = useMemo(() => {
    return libraryFolders.filter(
      (f) =>
        (selectedCategory === "all" || f.category === selectedCategory) &&
        f.parentId === activeFolderId
    );
  }, [libraryFolders, selectedCategory, activeFolderId]);

  const activeFolder = useMemo(
    () => libraryFolders.find((f) => f.id === activeFolderId) ?? null,
    [libraryFolders, activeFolderId]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return libraryItems.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (!q && activeFolderId !== null && item.folderId !== activeFolderId) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        item.contentText.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [libraryItems, selectedCategory, activeFolderId, search]);

  const activeItem = useMemo(
    () =>
      filteredItems.find((i) => i.id === selectedItemId) ??
      filteredItems[0] ??
      null,
    [filteredItems, selectedItemId]
  );

  const previewBlobUrl = useMemo(
    () => (activeItem?.blob ? URL.createObjectURL(activeItem.blob) : null),
    [activeItem]
  );

  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const cat = selectedCategory === "all" ? undefined : selectedCategory;
      const saved = await uploadFilesToLibrary(files, cat, activeFolderId);
      if (saved[0]) setSelectedItemId(saved[0].id);
      toast({
        title: `Uploaded ${saved.length} file${saved.length > 1 ? "s" : ""}`,
        description: "Stored in Personal Library IndexedDB.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Upload failed",
        description: "Could not read or store the selected file.",
        variant: "error",
      });
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    const saved = await saveNoteToLibrary({
      id: editingNoteId,
      title: noteTitle.trim(),
      contentText: noteContent,
      category: noteCategory,
      folderId: activeFolderId,
      tags: noteTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setSelectedItemId(saved.id);
    setNoteModalOpen(false);
    toast({
      title: editingNoteId ? "Note updated" : "Note created",
      description: saved.title,
      variant: "success",
    });
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await addLibraryFolder({
      name: folderName.trim(),
      category: folderCategory,
      parentId: folderParentId || null,
    });
    toast({
      title: "Folder created",
      description: folderName.trim(),
      variant: "success",
    });
    setFolderName("");
    setFolderModalOpen(false);
  };

  const handleDownload = (item: LibraryItem) => {
    const blob =
      item.blob ?? new Blob([item.contentText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleOrganiseSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organiseItem || !orgTitle.trim()) return;
    const ext = organiseItem.fileName.includes(".")
      ? `.${organiseItem.fileName.split(".").pop()}`
      : "";
    await renameOrMoveLibraryItem(organiseItem.id, {
      title: orgTitle.trim(),
      fileName: `${orgTitle.trim()}${ext}`,
      category: orgCategory,
      folderId: orgFolderId || null,
    });
    toast({ title: "File organized", variant: "success" });
    setOrganiseItem(null);
  };

  const runDocumentAi = async (promptText: string) => {
    if (!activeItem || aiStreaming) return;
    setAiError(null);
    setAiResponse("");
    setAiStreaming(true);

    const isPdf =
      activeItem.fileName.toLowerCase().endsWith(".pdf") ||
      activeItem.mimeType === "application/pdf";

    let pdfBase64: string | undefined;
    if (
      isPdf &&
      !activeItem.contentText &&
      activeItem.blob &&
      activeItem.blob.size <= 4 * 1024 * 1024
    ) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve(typeof reader.result === "string" ? reader.result : "");
          reader.onerror = () =>
            reject(reader.error ?? new Error("Failed to read PDF"));
          reader.readAsDataURL(activeItem.blob as Blob);
        });
        const idx = dataUrl.indexOf(",");
        pdfBase64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
      } catch {
        // fallback cleanly to metadata note
      }
    }

    const docContext = activeItem.contentText
      ? activeItem.contentText.slice(0, 6000)
      : pdfBase64
        ? `(Attached PDF binary: ${activeItem.fileName}, ${formatBytes(activeItem.sizeBytes)})`
        : `(No plain text extracted from binary ${activeItem.fileName}; type: ${activeItem.mimeType}, size: ${formatBytes(activeItem.sizeBytes)}.)`;

    const fullPrompt = [
      `Document Title: ${activeItem.title} (${activeItem.fileName})`,
      `Category: ${activeItem.category}`,
      `Document Content:`,
      docContext,
      ``,
      `User Request: ${promptText}`,
    ].join("\n");

    aiAbortRef.current = streamChat(
      fullPrompt,
      null,
      (chunk) => setAiResponse((prev) => prev + chunk),
      () => setAiStreaming(false),
      (detail) => {
        setAiStreaming(false);
        setAiError(detail);
      },
      pdfBase64
        ? {
            attachments: [
              {
                name: activeItem.fileName,
                content: "",
                mime_type: "application/pdf",
                data_base64: pdfBase64,
              },
            ],
          }
        : undefined
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.txt,.md,.csv"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          void handleUploadFiles(files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Personal Library</h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Store PDFs, DOCX files, academic syllabi, study materials, and notes
            in organized folders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setFolderCategory(
                selectedCategory === "all" ? "study" : selectedCategory
              );
              setFolderParentId(activeFolderId ?? "");
              setFolderModalOpen(true);
            }}
            className="btn btn-ghost btn-sm"
          >
            <FolderPlus size={14} />
            New Folder
          </button>

          <button
            onClick={() => {
              setEditingNoteId(undefined);
              setNoteTitle("");
              setNoteContent("");
              setNoteCategory(
                selectedCategory === "all" ? "notes" : selectedCategory
              );
              setNoteTags("");
              setNoteModalOpen(true);
            }}
            className="btn btn-soft btn-sm"
          >
            <NotebookPen size={14} />
            Create Note
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn btn-primary btn-sm"
          >
            <Upload size={14} />
            Upload PDF / DOCX
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            setSelectedCategory("all");
            setActiveFolderId(null);
          }}
          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
          style={{
            background: selectedCategory === "all" ? "#7C3AED" : "#FFFFFF",
            color:
              selectedCategory === "all" ? "#FFFFFF" : "var(--text-secondary)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          All ({libraryItems.length})
        </button>
        {LIBRARY_CATEGORIES.map((cat) => {
          const count = libraryItems.filter(
            (i) => i.category === cat.id
          ).length;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                setActiveFolderId(null);
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
              style={{
                background: active ? "#7C3AED" : "#FFFFFF",
                color: active ? "#FFFFFF" : "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Search + Folder Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setActiveFolderId(null)}
            className="font-semibold hover:underline"
            style={{ color: "#6D28D9" }}
          >
            Root
          </button>
          {activeFolder && (
            <>
              <span style={{ color: "var(--text-muted)" }}>/</span>
              <span
                className="font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {activeFolder.name}
              </span>
            </>
          )}
        </div>

        <div className="relative sm:w-72">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files, notes, or tags..."
            className="input pl-8 py-2 text-xs"
          />
        </div>
      </div>

      {/* Main Two-Column Library Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Folders & File List */}
        <div
          className="lg:col-span-5 flex flex-col gap-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const files = Array.from(e.dataTransfer.files);
            void handleUploadFiles(files);
          }}
        >
          {/* Folders */}
          {visibleFolders.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {visibleFolders.map((fld) => (
                <div
                  key={fld.id}
                  className="card p-3 flex items-center justify-between gap-2"
                >
                  <button
                    onClick={() => setActiveFolderId(fld.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <Folder
                      size={16}
                      style={{ color: "#7C3AED", flexShrink: 0 }}
                    />
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {fld.name}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      void removeLibraryFolder(fld.id);
                      toast({ title: "Folder removed", variant: "info" });
                    }}
                    title="Delete folder"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* File & Note List */}
          {libraryLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-16" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="card empty-state">
              <BookOpen size={28} style={{ color: "#7C3AED" }} />
              <h3>No documents or notes yet</h3>
              <p>
                Drag &amp; drop PDF or DOCX files here, click Upload PDF / DOCX,
                or create a new note.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredItems.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedItemId(item.id);
                      setAiResponse("");
                      setAiError(null);
                    }}
                    className="card card-hover p-4 text-left flex items-start justify-between gap-3"
                    style={{
                      borderColor: isSelected
                        ? "#7C3AED"
                        : "var(--border-subtle)",
                      background: isSelected ? "#F5F1FF" : "#FFFFFF",
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          background: "#EDE9FE",
                          color: "#6D28D9",
                        }}
                      >
                        <FileText size={16} />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {item.title}
                        </div>
                        <div
                          className="text-[11px] truncate mt-0.5"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {item.fileName} · {formatBytes(item.sizeBytes)}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full shrink-0"
                      style={{ background: "#EDE9FE", color: "#6D28D9" }}
                    >
                      {item.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Preview + Actions + NOVA AI Document Q&A */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {activeItem ? (
            <>
              <div className="card p-5 flex flex-col gap-4">
                <div
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full"
                        style={{ background: "#EDE9FE", color: "#6D28D9" }}
                      >
                        {activeItem.category}
                      </span>
                      <span
                        className="text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatBytes(activeItem.sizeBytes)}
                      </span>
                    </div>
                    <h2
                      className="text-lg font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {activeItem.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeItem.kind === "note" && (
                      <button
                        onClick={() => {
                          setEditingNoteId(activeItem.id);
                          setNoteTitle(activeItem.title);
                          setNoteContent(activeItem.contentText);
                          setNoteCategory(activeItem.category);
                          setNoteTags(activeItem.tags.join(", "));
                          setNoteModalOpen(true);
                        }}
                        className="btn btn-soft btn-xs"
                      >
                        <Pencil size={12} />
                        Edit Note
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setOrganiseItem(activeItem);
                        setOrgTitle(activeItem.title);
                        setOrgCategory(activeItem.category);
                        setOrgFolderId(activeItem.folderId ?? "");
                      }}
                      className="btn btn-ghost btn-xs"
                    >
                      Rename / Move
                    </button>

                    <button
                      onClick={() => handleDownload(activeItem)}
                      className="btn btn-ghost btn-xs"
                    >
                      <Download size={12} />
                      Download
                    </button>

                    <button
                      onClick={() => {
                        void removeLibraryItem(activeItem.id);
                        setSelectedItemId(null);
                        toast({
                          title: "Deleted from Library",
                          variant: "info",
                        });
                      }}
                      className="btn btn-danger btn-xs"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Real Document Preview */}
                {activeItem.mimeType === "application/pdf" && previewBlobUrl ? (
                  <iframe
                    src={previewBlobUrl}
                    title={activeItem.title}
                    className="w-full h-[360px] rounded-xl border"
                    style={{ borderColor: "var(--border-subtle)" }}
                  />
                ) : activeItem.contentText ? (
                  <div
                    className="panel-secondary p-4 max-h-[340px] overflow-y-auto text-sm leading-relaxed"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {activeItem.contentText}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="panel-secondary p-6 text-center">
                    <p
                      className="text-xs font-medium mb-2"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Binary file stored: {activeItem.fileName}
                    </p>
                    <p
                      className="text-xs mb-3"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Use Download to open this file locally, or attach plain
                      text/DOCX/notes for inline preview.
                    </p>
                    <button
                      onClick={() => handleDownload(activeItem)}
                      className="btn btn-primary btn-xs"
                    >
                      <Download size={12} />
                      Download Original File
                    </button>
                  </div>
                )}
              </div>

              {/* AI Summarization & Document Q&A */}
              <div className="card p-5 flex flex-col gap-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} style={{ color: "#7C3AED" }} />
                    <h3
                      className="text-sm font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Ask NOVA AI about this document
                    </h3>
                  </div>

                  <button
                    onClick={() =>
                      runDocumentAi(
                        "Provide a clear, structured summary with key takeaways and action items."
                      )
                    }
                    disabled={aiStreaming}
                    className="btn btn-soft btn-xs"
                  >
                    <Sparkles size={12} />
                    {aiStreaming ? "Summarizing…" : "Summarize Document"}
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!aiQuestion.trim()) return;
                    runDocumentAi(aiQuestion.trim());
                    setAiQuestion("");
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder={`Ask a question about "${activeItem.title}"...`}
                    className="input flex-1 text-xs"
                    disabled={aiStreaming}
                  />
                  <button
                    type="submit"
                    disabled={aiStreaming || !aiQuestion.trim()}
                    className="btn btn-primary btn-xs px-3"
                  >
                    <Send size={12} />
                    Ask
                  </button>
                </form>

                {aiError && (
                  <p
                    className="text-xs"
                    style={{ color: "var(--color-danger)" }}
                  >
                    {aiError} (Connect backend /chat/stream for live AI document
                    Q&amp;A.)
                  </p>
                )}

                {aiResponse && (
                  <div
                    className="panel-secondary p-4 text-xs leading-relaxed"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <div
                      className="flex items-center gap-1.5 font-semibold mb-2"
                      style={{ color: "#6D28D9" }}
                    >
                      <MessageSquare size={12} />
                      NOVA AI Analysis
                    </div>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {aiResponse}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="card empty-state min-h-[380px]">
              <BookOpen size={30} style={{ color: "#7C3AED" }} />
              <h3>Select a file or note</h3>
              <p>
                Upload a PDF or DOCX, or create a note to preview, download,
                organize into folders, and summarize with NOVA AI.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Note Modal */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-lg w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {editingNoteId ? "Edit Note" : "Create New Note"}
              </h3>
              <button
                onClick={() => setNoteModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveNote} className="flex flex-col gap-3.5">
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
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Category
                  </label>
                  <select
                    value={noteCategory}
                    onChange={(e) =>
                      setNoteCategory(e.target.value as LibraryCategory)
                    }
                    className="input text-xs"
                  >
                    {LIBRARY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={noteTags}
                    onChange={(e) => setNoteTags(e.target.value)}
                    placeholder="exam, lecture-3"
                    className="input text-xs"
                  />
                </div>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Content (Markdown supported)
                </label>
                <textarea
                  rows={6}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  {editingNoteId ? "Save Changes" : "Save Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {folderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Create Folder / Subfolder
              </h3>
              <button
                onClick={() => setFolderModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form
              onSubmit={handleCreateFolder}
              className="flex flex-col gap-3.5"
            >
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Folder Name
                </label>
                <input
                  type="text"
                  required
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="e.g. Week 4 Lectures"
                  className="input"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Category
                </label>
                <select
                  value={folderCategory}
                  onChange={(e) =>
                    setFolderCategory(e.target.value as LibraryCategory)
                  }
                  className="input text-xs"
                >
                  {LIBRARY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Parent Folder (optional)
                </label>
                <select
                  value={folderParentId}
                  onChange={(e) => setFolderParentId(e.target.value)}
                  className="input text-xs"
                >
                  <option value="">Top-level (Root)</option>
                  {libraryFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename / Move File Modal */}
      {organiseItem && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Rename &amp; Organize
              </h3>
              <button
                onClick={() => setOrganiseItem(null)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form
              onSubmit={handleOrganiseSave}
              className="flex flex-col gap-3.5"
            >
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
                  value={orgTitle}
                  onChange={(e) => setOrgTitle(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Category
                </label>
                <select
                  value={orgCategory}
                  onChange={(e) =>
                    setOrgCategory(e.target.value as LibraryCategory)
                  }
                  className="input text-xs"
                >
                  {LIBRARY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Folder
                </label>
                <select
                  value={orgFolderId}
                  onChange={(e) => setOrgFolderId(e.target.value)}
                  className="input text-xs"
                >
                  <option value="">Root (No Folder)</option>
                  {libraryFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOrganiseItem(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PersonalLibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs" style={{ color: "var(--text-secondary)" }}>
          Loading Personal Library…
        </div>
      }
    >
      <LibraryPageInner />
    </Suspense>
  );
}
