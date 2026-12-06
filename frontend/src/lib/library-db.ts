/**
 * Real browser IndexedDB storage for NOVA Personal Library.
 * Stores real uploaded PDF/DOCX/text Blob binaries, notes, and hierarchical folders.
 */

export type LibraryCategory =
  "notes" | "pdfs" | "syllabus" | "study" | "projects" | "goals";

export const LIBRARY_CATEGORIES: Array<{
  id: LibraryCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "notes",
    label: "Notes",
    shortLabel: "Notes",
    description: "Markdown & structured study or meeting notes",
  },
  {
    id: "pdfs",
    label: "PDFs & Documents",
    shortLabel: "PDFs",
    description: "Uploaded PDF, DOCX, and reference files",
  },
  {
    id: "syllabus",
    label: "Academic Syllabus",
    shortLabel: "Syllabus",
    description: "Course outlines, curricula, and exam schedules",
  },
  {
    id: "study",
    label: "Study Material",
    shortLabel: "Study Material",
    description: "Lecture decks, summaries, and practice guides",
  },
  {
    id: "projects",
    label: "Projects & Research",
    shortLabel: "Projects",
    description: "Project specs, research papers, and drafts",
  },
  {
    id: "goals",
    label: "Personal Goals & References",
    shortLabel: "Goals & Refs",
    description: "Roadmaps, reading lists, and reference sheets",
  },
];

export interface LibraryFolder {
  id: string;
  name: string;
  category: LibraryCategory;
  parentId: string | null;
  createdAt: string;
}

export interface LibraryItem {
  id: string;
  kind: "file" | "note";
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: LibraryCategory;
  folderId: string | null;
  tags: string[];
  contentText: string;
  blob?: Blob;
  createdAt: string;
  updatedAt: string;
}

const DB_NAME = "nova_personal_library_db";
const DB_VERSION = 1;
const STORE_ITEMS = "items";
const STORE_FOLDERS = "folders";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("Failed to open library DB"));
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("IndexedDB request error"));
  });
}

/**
 * Best-effort client-side text extraction for uploaded files so NOVA AI
 * can summarize and answer questions about TXT, MD, and uncompressed/deflated DOCX.
 */
export async function extractReadableText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (
    file.type.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".json")
  ) {
    try {
      return (await file.text()).slice(0, 40000);
    } catch {
      return "";
    }
  }

  if (lower.endsWith(".docx")) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const xmlText = await extractDocxDocumentXml(buf);
      if (xmlText) {
        const stripped = xmlText
          .replace(/<\/w:p>/g, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+\n/g, "\n")
          .replace(/[ \t]{2,}/g, " ")
          .trim();
        return stripped.slice(0, 40000);
      }
    } catch {
      // Fallback gracefully for complex DOCX files
    }
  }

  return "";
}

/** Minimal ZIP local-file-header scanner to read `word/document.xml` in browser. */
async function extractDocxDocumentXml(bytes: Uint8Array): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  const decoder = new TextDecoder("utf-8", { fatal: false });

  while (offset + 30 <= bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;

    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) break;

    const fileName = decoder.decode(
      bytes.subarray(nameStart, nameStart + nameLen)
    );
    if (fileName === "word/document.xml") {
      const slice = bytes.subarray(dataStart, dataEnd);
      if (compression === 0) {
        return decoder.decode(slice);
      }
      if (compression === 8 && typeof DecompressionStream !== "undefined") {
        const ds = new DecompressionStream("deflate-raw");
        const stream = new Blob([new Uint8Array(slice)])
          .stream()
          .pipeThrough(ds);
        return await new Response(stream).text();
      }
      return "";
    }

    offset = dataEnd;
  }
  return "";
}

export async function listLibraryItems(): Promise<LibraryItem[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, "readonly");
  const items = await reqToPromise<LibraryItem[]>(
    tx.objectStore(STORE_ITEMS).getAll()
  );
  return items.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function listLibraryFolders(): Promise<LibraryFolder[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_FOLDERS, "readonly");
  const folders = await reqToPromise<LibraryFolder[]>(
    tx.objectStore(STORE_FOLDERS).getAll()
  );
  return folders.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createLibraryFolder(input: {
  name: string;
  category: LibraryCategory;
  parentId?: string | null;
}): Promise<LibraryFolder> {
  const db = await openDb();
  const folder: LibraryFolder = {
    id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    category: input.category,
    parentId: input.parentId ?? null,
    createdAt: new Date().toISOString(),
  };
  const tx = db.transaction(STORE_FOLDERS, "readwrite");
  await reqToPromise(tx.objectStore(STORE_FOLDERS).put(folder));
  return folder;
}

export async function deleteLibraryFolder(folderId: string): Promise<void> {
  const db = await openDb();
  const items = await listLibraryItems();
  const folders = await listLibraryFolders();

  const tx = db.transaction([STORE_FOLDERS, STORE_ITEMS], "readwrite");
  const folderStore = tx.objectStore(STORE_FOLDERS);
  const itemStore = tx.objectStore(STORE_ITEMS);

  folderStore.delete(folderId);
  for (const f of folders) {
    if (f.parentId === folderId) {
      folderStore.put({ ...f, parentId: null });
    }
  }
  for (const item of items) {
    if (item.folderId === folderId) {
      itemStore.put({ ...item, folderId: null });
    }
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete folder"));
  });
}

export async function uploadLibraryFile(
  file: File,
  category?: LibraryCategory,
  folderId: string | null = null
): Promise<LibraryItem> {
  const db = await openDb();
  const lower = file.name.toLowerCase();
  const inferredCategory: LibraryCategory =
    category ??
    (lower.includes("syllabus")
      ? "syllabus"
      : lower.endsWith(".pdf") ||
          lower.endsWith(".docx") ||
          lower.endsWith(".doc")
        ? "pdfs"
        : "study");

  const contentText = await extractReadableText(file);
  const now = new Date().toISOString();
  const item: LibraryItem = {
    id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "file",
    title: file.name.replace(/\.[^.]+$/, ""),
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    category: inferredCategory,
    folderId,
    tags: [lower.split(".").pop() || "file"],
    contentText,
    blob: file,
    createdAt: now,
    updatedAt: now,
  };

  const tx = db.transaction(STORE_ITEMS, "readwrite");
  await reqToPromise(tx.objectStore(STORE_ITEMS).put(item));
  return item;
}

export async function saveLibraryNote(input: {
  id?: string;
  title: string;
  contentText: string;
  category: LibraryCategory;
  folderId?: string | null;
  tags?: string[];
}): Promise<LibraryItem> {
  const db = await openDb();
  const now = new Date().toISOString();
  const safeName = `${
    input.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "note"
  }.md`;

  const noteBlob = new Blob([input.contentText], { type: "text/markdown" });

  let existing: LibraryItem | undefined;
  if (input.id) {
    const readTx = db.transaction(STORE_ITEMS, "readonly");
    existing = await reqToPromise<LibraryItem | undefined>(
      readTx.objectStore(STORE_ITEMS).get(input.id)
    );
  }

  const item: LibraryItem = {
    id:
      existing?.id ??
      `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "note",
    title: input.title.trim(),
    fileName: safeName,
    mimeType: "text/markdown",
    sizeBytes: noteBlob.size,
    category: input.category,
    folderId: input.folderId ?? existing?.folderId ?? null,
    tags: input.tags ?? existing?.tags ?? ["note"],
    contentText: input.contentText,
    blob: noteBlob,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const tx = db.transaction(STORE_ITEMS, "readwrite");
  await reqToPromise(tx.objectStore(STORE_ITEMS).put(item));
  return item;
}

export async function updateLibraryItem(
  id: string,
  patch: Partial<
    Pick<
      LibraryItem,
      "title" | "fileName" | "category" | "folderId" | "tags" | "contentText"
    >
  >
): Promise<LibraryItem | null> {
  const db = await openDb();
  const readTx = db.transaction(STORE_ITEMS, "readonly");
  const existing = await reqToPromise<LibraryItem | undefined>(
    readTx.objectStore(STORE_ITEMS).get(id)
  );
  if (!existing) return null;

  const updated: LibraryItem = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (existing.kind === "note" && patch.contentText !== undefined) {
    updated.blob = new Blob([patch.contentText], { type: "text/markdown" });
    updated.sizeBytes = updated.blob.size;
  }

  const tx = db.transaction(STORE_ITEMS, "readwrite");
  await reqToPromise(tx.objectStore(STORE_ITEMS).put(updated));
  return updated;
}

export async function deleteLibraryItem(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, "readwrite");
  await reqToPromise(tx.objectStore(STORE_ITEMS).delete(id));
}
