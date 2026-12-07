"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  checkHealth,
  checkReadiness,
  getTasks,
  listConversations,
  replanOverdue,
  type ConversationResponse,
  type Task,
} from "@/lib/api-client";
import {
  createLibraryFolder,
  deleteLibraryFolder,
  deleteLibraryItem,
  listLibraryFolders,
  listLibraryItems,
  saveLibraryNote,
  updateLibraryItem,
  uploadLibraryFile,
  type LibraryCategory,
  type LibraryFolder,
  type LibraryItem,
} from "@/lib/library-db";

export type BackendState = "checking" | "connected" | "offline";

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: "preference" | "goal" | "context" | "fact";
  pinned: boolean;
  activeInContext: boolean;
  updatedAt: string;
}

export interface PlannerEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  kind: "study" | "assignment" | "exam" | "project" | "reminder";
  notes?: string;
}

export interface AutomationExecution {
  id: string;
  automationId: string;
  automationName: string;
  status: "success" | "failed";
  ranAt: string;
  summary: string;
  errorDetail?: string;
}

export interface AutomationWorkflow {
  id: string;
  name: string;
  trigger: string;
  actionType: "replan_overdue" | "daily_brief" | "study_reminder" | "custom";
  description: string;
  steps: string[];
  active: boolean;
  lastStatus: "success" | "failed" | "never";
  lastRunAt: string;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  href?: string;
}

export interface UserProfilePrefs {
  displayName: string;
  roleTitle: string;
  timezone: string;
  accentDensity: "comfortable" | "compact";
  useMemoryInChat: boolean;
  allowLibraryAiContext: boolean;
}

export type TaskCategory =
  "Work" | "Study" | "Personal" | "Meeting" | "Project" | "General";

export type NovaAgentId = "coding" | "research" | "memory" | "browser";

export type NovaAgentStatus = "active" | "standby";

export interface LlmProviderInfo {
  id: "openai" | "gemini" | "claude" | "groq" | "ollama";
  name: string;
  model: string;
  connectivity: "backend" | "local" | "demo";
  statusLabel: string;
  description: string;
}

interface WorkspaceContextValue {
  backendState: BackendState;
  backendMessage: string;
  refreshHealth: () => Promise<void>;

  tasks: Task[];
  tasksLoading: boolean;
  tasksError: string | null;
  refreshTasks: () => Promise<void>;

  conversations: ConversationResponse[];
  refreshConversations: () => Promise<void>;

  libraryItems: LibraryItem[];
  libraryFolders: LibraryFolder[];
  libraryLoading: boolean;
  refreshLibrary: () => Promise<void>;
  uploadFilesToLibrary: (
    files: File[],
    category?: LibraryCategory,
    folderId?: string | null
  ) => Promise<LibraryItem[]>;
  saveNoteToLibrary: (input: {
    id?: string;
    title: string;
    contentText: string;
    category: LibraryCategory;
    folderId?: string | null;
    tags?: string[];
  }) => Promise<LibraryItem>;
  renameOrMoveLibraryItem: (
    id: string,
    patch: Partial<
      Pick<
        LibraryItem,
        "title" | "fileName" | "category" | "folderId" | "tags" | "contentText"
      >
    >
  ) => Promise<void>;
  removeLibraryItem: (id: string) => Promise<void>;
  addLibraryFolder: (input: {
    name: string;
    category: LibraryCategory;
    parentId?: string | null;
  }) => Promise<LibraryFolder>;
  removeLibraryFolder: (id: string) => Promise<void>;

  memories: MemoryItem[];
  addMemory: (m: Omit<MemoryItem, "id" | "updatedAt">) => void;
  updateMemory: (id: string, patch: Partial<MemoryItem>) => void;
  deleteMemory: (id: string) => void;

  plannerEvents: PlannerEvent[];
  addPlannerEvent: (e: Omit<PlannerEvent, "id">) => void;
  deletePlannerEvent: (id: string) => void;

  automations: AutomationWorkflow[];
  executions: AutomationExecution[];
  addAutomation: (
    a: Omit<AutomationWorkflow, "id" | "lastStatus" | "lastRunAt">
  ) => void;
  toggleAutomation: (id: string) => void;
  runAutomation: (id: string) => Promise<AutomationExecution>;

  notifications: WorkspaceNotification[];
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  profilePrefs: UserProfilePrefs;
  updateProfilePrefs: (patch: Partial<UserProfilePrefs>) => void;

  providers: LlmProviderInfo[];
  selectedProvider: string;
  setSelectedProvider: (id: string) => void;

  pendingChatPrompt: string | null;
  setPendingChatPrompt: (prompt: string | null) => void;

  taskCategories: Record<string, TaskCategory>;
  setTaskCategory: (taskId: string, category: TaskCategory) => void;
  getTaskCategory: (task: Task) => TaskCategory;

  agentStatuses: Record<NovaAgentId, NovaAgentStatus>;
  toggleAgentStatus: (id: NovaAgentId) => void;
}

const STORAGE_KEY = "nova_workspace_state_v1";

const DEFAULT_AGENT_STATUSES: Record<NovaAgentId, NovaAgentStatus> = {
  coding: "active",
  research: "active",
  memory: "active",
  browser: "standby",
};

export function inferTaskCategory(
  task: Pick<Task, "title" | "description">
): TaskCategory {
  const text = `${task.title} ${task.description ?? ""}`.toLowerCase();
  if (/(meet|call|sync|standup|interview|zoom)/.test(text)) return "Meeting";
  if (
    /(exam|study|read|syllabus|lecture|course|quiz|homework|assignment|lab)/.test(
      text
    )
  ) {
    return "Study";
  }
  if (
    /(project|build|deploy|release|feature|design|sprint|code|api)/.test(text)
  ) {
    return "Project";
  }
  if (/(review|report|client|email|work|office|draft|submit)/.test(text)) {
    return "Work";
  }
  if (/(home|grocer|gym|health|doctor|family|personal|buy)/.test(text)) {
    return "Personal";
  }
  return "General";
}

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: "mem-1",
    title: "Morning deep study block",
    content:
      "Prefer 9:00 AM to 11:30 AM for complex coursework, coding, and writing without interruptions.",
    category: "preference",
    pinned: true,
    activeInContext: true,
    updatedAt: "Today",
  },
  {
    id: "mem-2",
    title: "Semester academic & project goal",
    content:
      "Complete weekly assignment reviews by Friday 5 PM and summarize syllabus readings in Personal Library.",
    category: "goal",
    pinned: true,
    activeInContext: true,
    updatedAt: "Yesterday",
  },
  {
    id: "mem-3",
    title: "Structured NOVA AI answers",
    content:
      "Respond concisely with bulleted action items, clear priority order, and estimated time blocks.",
    category: "context",
    pinned: false,
    activeInContext: true,
    updatedAt: "2 days ago",
  },
];

const DEFAULT_PLANNER_EVENTS: PlannerEvent[] = [
  {
    id: "evt-1",
    title: "Deep Study: Core Concepts & Notes",
    date: todayISO(0),
    startTime: "09:30",
    endTime: "11:00",
    kind: "study",
    notes: "Review uploaded syllabus topics in Personal Library.",
  },
  {
    id: "evt-2",
    title: "Assignment Progress Check-in",
    date: todayISO(1),
    startTime: "16:00",
    endTime: "17:00",
    kind: "assignment",
    notes: "Verify deliverables and update task checklist.",
  },
  {
    id: "evt-3",
    title: "Midterm Preparation Block",
    date: todayISO(3),
    startTime: "14:00",
    endTime: "16:00",
    kind: "exam",
  },
];

const DEFAULT_AUTOMATIONS: AutomationWorkflow[] = [
  {
    id: "auto-overdue",
    name: "Reschedule Overdue Tasks",
    trigger: "Manual or Daily · 08:30",
    actionType: "replan_overdue",
    description:
      "Calls the backend /tasks/replan endpoint to reschedule overdue tasks to upcoming open slots.",
    steps: [
      "Fetch overdue tasks",
      "Compute schedule slots",
      "Update due dates",
    ],
    active: true,
    lastStatus: "never",
    lastRunAt: "Not run yet",
  },
  {
    id: "auto-brief",
    name: "Daily Study & Deadline Summary",
    trigger: "Daily · 08:00",
    actionType: "daily_brief",
    description:
      "Aggregates today's tasks and upcoming planner deadlines into a quick workspace notification.",
    steps: [
      "Scan today's tasks",
      "Check upcoming exams & assignments",
      "Post summary alert",
    ],
    active: true,
    lastStatus: "success",
    lastRunAt: "Today, 08:00",
  },
  {
    id: "auto-study",
    name: "Evening Goal Review Reminder",
    trigger: "Weekdays · 19:00",
    actionType: "study_reminder",
    description:
      "Checks pending high-priority items and reminds you to review Memory goals.",
    steps: [
      "Inspect high-priority tasks",
      "Check active goals",
      "Queue reminder",
    ],
    active: false,
    lastStatus: "never",
    lastRunAt: "Paused",
  },
];

const DEFAULT_NOTIFICATIONS: WorkspaceNotification[] = [
  {
    id: "notif-1",
    title: "NOVA AI is ready in the top bar",
    detail: "Ask NOVA anything from any page using the top navigation input.",
    time: "Just now",
    read: false,
    href: "/dashboard/chat",
  },
  {
    id: "notif-2",
    title: "Personal Library ready for PDF & DOCX",
    detail:
      "Upload course syllabus or study documents and summarize with NOVA AI.",
    time: "Today",
    read: false,
    href: "/dashboard/library",
  },
];

const DEFAULT_PROFILE_PREFS: UserProfilePrefs = {
  displayName: "",
  roleTitle: "Personal Workspace",
  timezone: "Local Time",
  accentDensity: "comfortable",
  useMemoryInChat: true,
  allowLibraryAiContext: true,
};

const DEFAULT_PROVIDERS: LlmProviderInfo[] = [
  {
    id: "gemini",
    name: "Gemini",
    model: "gemini-2.5-flash",
    connectivity: "backend",
    statusLabel: "Backend Adapter",
    description:
      "Configured on backend via LLM_PROVIDER=gemini and GEMINI_API_KEY.",
  },
  {
    id: "groq",
    name: "Groq",
    model: "llama-3.3-70b-versatile",
    connectivity: "backend",
    statusLabel: "Backend Adapter",
    description:
      "Configured on backend via LLM_PROVIDER=groq and GROQ_API_KEY.",
  },
  {
    id: "ollama",
    name: "Ollama",
    model: "llama3.2:latest",
    connectivity: "local",
    statusLabel: "Local Endpoint",
    description: "Local inference on localhost:11434 via LLM_PROVIDER=ollama.",
  },
  {
    id: "openai",
    name: "OpenAI",
    model: "gpt-4o-mini",
    connectivity: "demo",
    statusLabel: "Display Preset",
    description:
      "Preview preset; backend currently routes via Gemini, Groq, Ollama, or Mock.",
  },
  {
    id: "claude",
    name: "Claude",
    model: "claude-3-5-sonnet",
    connectivity: "demo",
    statusLabel: "Display Preset",
    description:
      "Preview preset; backend currently routes via Gemini, Groq, Ollama, or Mock.",
  },
];

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [backendState, setBackendState] = useState<BackendState>("checking");
  const [backendMessage, setBackendMessage] = useState(
    "Checking NOVA backend…"
  );

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState<boolean>(true);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const [conversations, setConversations] = useState<ConversationResponse[]>(
    []
  );

  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [libraryFolders, setLibraryFolders] = useState<LibraryFolder[]>([]);
  const [libraryLoading, setLibraryLoading] = useState<boolean>(true);

  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [plannerEvents, setPlannerEvents] = useState<PlannerEvent[]>(
    DEFAULT_PLANNER_EVENTS
  );
  const [automations, setAutomations] =
    useState<AutomationWorkflow[]>(DEFAULT_AUTOMATIONS);
  const [executions, setExecutions] = useState<AutomationExecution[]>([]);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(
    DEFAULT_NOTIFICATIONS
  );
  const [profilePrefs, setProfilePrefs] = useState<UserProfilePrefs>(
    DEFAULT_PROFILE_PREFS
  );
  const [selectedProvider, setSelectedProvider] = useState<string>("gemini");
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(
    null
  );
  const [taskCategories, setTaskCategories] = useState<
    Record<string, TaskCategory>
  >({});
  const [agentStatuses, setAgentStatuses] = useState<
    Record<NovaAgentId, NovaAgentStatus>
  >(DEFAULT_AGENT_STATUSES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<{
            memories: MemoryItem[];
            plannerEvents: PlannerEvent[];
            automations: AutomationWorkflow[];
            executions: AutomationExecution[];
            notifications: WorkspaceNotification[];
            profilePrefs: UserProfilePrefs;
            selectedProvider: string;
            taskCategories: Record<string, TaskCategory>;
            agentStatuses: Record<NovaAgentId, NovaAgentStatus>;
          }>;
          if (parsed.memories) setMemories(parsed.memories);
          if (parsed.plannerEvents) setPlannerEvents(parsed.plannerEvents);
          if (parsed.automations) setAutomations(parsed.automations);
          if (parsed.executions) setExecutions(parsed.executions);
          if (parsed.notifications) setNotifications(parsed.notifications);
          if (parsed.profilePrefs) setProfilePrefs(parsed.profilePrefs);
          if (parsed.selectedProvider)
            setSelectedProvider(parsed.selectedProvider);
          if (parsed.taskCategories) setTaskCategories(parsed.taskCategories);
          if (parsed.agentStatuses) {
            setAgentStatuses({
              ...DEFAULT_AGENT_STATUSES,
              ...parsed.agentStatuses,
            });
          }
        }
      } catch {
        // ignore invalid storage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          memories,
          plannerEvents,
          automations,
          executions,
          notifications,
          profilePrefs,
          selectedProvider,
          taskCategories,
          agentStatuses,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    hydrated,
    memories,
    plannerEvents,
    automations,
    executions,
    notifications,
    profilePrefs,
    selectedProvider,
    taskCategories,
    agentStatuses,
  ]);

  const refreshHealth = useCallback(async () => {
    try {
      const health = await checkHealth();
      try {
        const ready = await checkReadiness();
        const dbOk = ready.checks?.database === "ok";
        setBackendState("connected");
        setBackendMessage(
          dbOk
            ? `API ${health.status} · Database connected`
            : `API ${health.status} · DB ${ready.checks?.database ?? "checking"}`
        );
      } catch {
        setBackendState("connected");
        setBackendMessage(`API ${health.status}`);
      }
    } catch {
      setBackendState("offline");
      setBackendMessage("Backend API unreachable");
    }
  }, []);

  const refreshTasks = useCallback(async () => {
    setTasksLoading(true);
    setTasksError(null);
    try {
      const list = await getTasks({ root_only: true });
      setTasks(list);
    } catch (err) {
      setTasksError(
        err instanceof Error
          ? err.message
          : "Could not load tasks from backend."
      );
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const convs = await listConversations();
      setConversations(convs);
    } catch {
      // backend offline or unauthenticated
    }
  }, []);

  const refreshLibrary = useCallback(async () => {
    setLibraryLoading(true);
    try {
      const [items, folders] = await Promise.all([
        listLibraryItems(),
        listLibraryFolders(),
      ]);
      setLibraryItems(items);
      setLibraryFolders(folders);
    } catch {
      // IndexedDB unavailable
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    const boot = setTimeout(() => {
      void refreshHealth();
      void refreshTasks();
      void refreshConversations();
      void refreshLibrary();
    }, 0);
    const id = setInterval(() => void refreshHealth(), 30000);
    return () => {
      clearTimeout(boot);
      clearInterval(id);
    };
  }, [refreshHealth, refreshTasks, refreshConversations, refreshLibrary]);

  const uploadFilesToLibrary = useCallback(
    async (
      files: File[],
      category?: LibraryCategory,
      folderId: string | null = null
    ) => {
      const uploaded: LibraryItem[] = [];
      for (const file of files) {
        const item = await uploadLibraryFile(file, category, folderId);
        uploaded.push(item);
      }
      await refreshLibrary();
      return uploaded;
    },
    [refreshLibrary]
  );

  const saveNoteToLibrary = useCallback(
    async (input: {
      id?: string;
      title: string;
      contentText: string;
      category: LibraryCategory;
      folderId?: string | null;
      tags?: string[];
    }) => {
      const saved = await saveLibraryNote(input);
      await refreshLibrary();
      return saved;
    },
    [refreshLibrary]
  );

  const renameOrMoveLibraryItem = useCallback(
    async (
      id: string,
      patch: Partial<
        Pick<
          LibraryItem,
          | "title"
          | "fileName"
          | "category"
          | "folderId"
          | "tags"
          | "contentText"
        >
      >
    ) => {
      await updateLibraryItem(id, patch);
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const removeLibraryItem = useCallback(
    async (id: string) => {
      await deleteLibraryItem(id);
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const addLibraryFolder = useCallback(
    async (input: {
      name: string;
      category: LibraryCategory;
      parentId?: string | null;
    }) => {
      const folder = await createLibraryFolder(input);
      await refreshLibrary();
      return folder;
    },
    [refreshLibrary]
  );

  const removeLibraryFolder = useCallback(
    async (id: string) => {
      await deleteLibraryFolder(id);
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const addMemory = useCallback((m: Omit<MemoryItem, "id" | "updatedAt">) => {
    setMemories((prev) => [
      { ...m, id: `mem-${Date.now()}`, updatedAt: "Just now" },
      ...prev,
    ]);
  }, []);

  const updateMemory = useCallback((id: string, patch: Partial<MemoryItem>) => {
    setMemories((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, ...patch, updatedAt: "Just now" } : m
      )
    );
  }, []);

  const deleteMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addPlannerEvent = useCallback((e: Omit<PlannerEvent, "id">) => {
    setPlannerEvents((prev) => [...prev, { ...e, id: `evt-${Date.now()}` }]);
  }, []);

  const deletePlannerEvent = useCallback((id: string) => {
    setPlannerEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const addAutomation = useCallback(
    (a: Omit<AutomationWorkflow, "id" | "lastStatus" | "lastRunAt">) => {
      setAutomations((prev) => [
        {
          ...a,
          id: `auto-${Date.now()}`,
          lastStatus: "never",
          lastRunAt: "Not run yet",
        },
        ...prev,
      ]);
    },
    []
  );

  const toggleAutomation = useCallback((id: string) => {
    setAutomations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  }, []);

  const runAutomation = useCallback(
    async (id: string): Promise<AutomationExecution> => {
      const target = automations.find((a) => a.id === id);
      const ranAt = new Date().toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      });

      let status: "success" | "failed" = "success";
      let summary = "Workflow executed cleanly.";
      let errorDetail: string | undefined;

      if (target?.actionType === "replan_overdue") {
        try {
          const res = await replanOverdue();
          await refreshTasks();
          summary = `Rescheduled ${res.replanned_count} overdue task(s) via /tasks/replan.`;
        } catch (err) {
          status = "failed";
          errorDetail =
            err instanceof Error
              ? err.message
              : "Failed to reach /tasks/replan.";
          summary = "Could not complete backend replan.";
        }
      } else if (target?.actionType === "daily_brief") {
        const open = tasks.filter((t) => t.status !== "done").length;
        const upcoming = plannerEvents.length;
        summary = `Compiled brief: ${open} open tasks and ${upcoming} planner items.`;
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            title: "Daily Study & Deadline Summary",
            detail: summary,
            time: "Just now",
            read: false,
            href: "/dashboard/tasks",
          },
          ...prev,
        ]);
      } else {
        summary = `Completed ${target?.steps.length ?? 1} workflow step(s).`;
      }

      const execution: AutomationExecution = {
        id: `exec-${Date.now()}`,
        automationId: id,
        automationName: target?.name ?? "Automation",
        status,
        ranAt,
        summary,
        errorDetail,
      };

      setExecutions((prev) => [execution, ...prev.slice(0, 24)]);
      setAutomations((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, lastStatus: status, lastRunAt: ranAt } : a
        )
      );
      return execution;
    },
    [automations, plannerEvents.length, refreshTasks, tasks]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const updateProfilePrefs = useCallback((patch: Partial<UserProfilePrefs>) => {
    setProfilePrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const setTaskCategory = useCallback(
    (taskId: string, category: TaskCategory) => {
      setTaskCategories((prev) => ({ ...prev, [taskId]: category }));
    },
    []
  );

  const getTaskCategory = useCallback(
    (task: Task): TaskCategory =>
      taskCategories[task.id] ?? inferTaskCategory(task),
    [taskCategories]
  );

  const toggleAgentStatus = useCallback((id: NovaAgentId) => {
    setAgentStatuses((prev) => ({
      ...prev,
      [id]: prev[id] === "active" ? "standby" : "active",
    }));
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        backendState,
        backendMessage,
        refreshHealth,
        tasks,
        tasksLoading,
        tasksError,
        refreshTasks,
        conversations,
        refreshConversations,
        libraryItems,
        libraryFolders,
        libraryLoading,
        refreshLibrary,
        uploadFilesToLibrary,
        saveNoteToLibrary,
        renameOrMoveLibraryItem,
        removeLibraryItem,
        addLibraryFolder,
        removeLibraryFolder,
        memories,
        addMemory,
        updateMemory,
        deleteMemory,
        plannerEvents,
        addPlannerEvent,
        deletePlannerEvent,
        automations,
        executions,
        addAutomation,
        toggleAutomation,
        runAutomation,
        notifications,
        markAllNotificationsRead,
        clearNotifications,
        profilePrefs,
        updateProfilePrefs,
        providers: DEFAULT_PROVIDERS,
        selectedProvider,
        setSelectedProvider,
        pendingChatPrompt,
        setPendingChatPrompt,
        taskCategories,
        setTaskCategory,
        getTaskCategory,
        agentStatuses,
        toggleAgentStatus,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx)
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
