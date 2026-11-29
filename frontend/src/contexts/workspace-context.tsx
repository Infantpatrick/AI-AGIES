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
  type ConversationResponse,
  type Task,
} from "@/lib/api-client";

export type BackendState = "checking" | "connected" | "offline";

export interface WorkspaceMemory {
  id: string;
  title: string;
  content: string;
  category: "preference" | "goal" | "note" | "context";
  pinned: boolean;
  updatedAt: string;
}

export interface WorkspaceEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  category: "focus" | "meeting" | "deadline" | "review";
  notes?: string;
}

export interface WorkspaceDoc {
  id: string;
  title: string;
  folder: string;
  type: "markdown" | "spec" | "research" | "notes";
  content: string;
  tags: string[];
  updatedAt: string;
}

export interface WorkspaceAgent {
  id: string;
  name: string;
  role: string;
  description: string;
  status: "active" | "ready" | "idle";
  capabilities: string[];
  runsToday: number;
}

export interface WorkspaceTool {
  id: string;
  name: string;
  category: "Productivity" | "Developer" | "Knowledge" | "Automation";
  description: string;
  enabled: boolean;
  mode: "Built-in" | "Demonstration";
}

export interface WorkspaceWorkflow {
  id: string;
  name: string;
  trigger: string;
  description: string;
  steps: string[];
  enabled: boolean;
  lastRun: string;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  href?: string;
}

export interface LlmProviderInfo {
  id: "openai" | "gemini" | "claude" | "groq" | "ollama";
  name: string;
  model: string;
  connectivity: "demo" | "local" | "backend";
  statusLabel: string;
  description: string;
}

interface WorkspaceContextValue {
  backendState: BackendState;
  backendMessage: string;
  refreshHealth: () => Promise<void>;

  tasks: Task[];
  tasksSource: "backend" | "demo";
  refreshTasks: () => Promise<void>;

  conversations: ConversationResponse[];
  refreshConversations: () => Promise<void>;

  memories: WorkspaceMemory[];
  addMemory: (m: Omit<WorkspaceMemory, "id" | "updatedAt">) => void;
  updateMemory: (id: string, patch: Partial<WorkspaceMemory>) => void;
  deleteMemory: (id: string) => void;

  events: WorkspaceEvent[];
  addEvent: (e: Omit<WorkspaceEvent, "id">) => void;
  deleteEvent: (id: string) => void;

  docs: WorkspaceDoc[];
  addDoc: (d: Omit<WorkspaceDoc, "id" | "updatedAt">) => void;
  deleteDoc: (id: string) => void;

  agents: WorkspaceAgent[];
  toggleAgentStatus: (id: string) => void;

  tools: WorkspaceTool[];
  toggleTool: (id: string) => void;

  workflows: WorkspaceWorkflow[];
  addWorkflow: (w: Omit<WorkspaceWorkflow, "id" | "lastRun">) => void;
  toggleWorkflow: (id: string) => void;
  runWorkflowDemo: (id: string) => void;

  notifications: WorkspaceNotification[];
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  providers: LlmProviderInfo[];
  selectedProvider: string;
  setSelectedProvider: (id: string) => void;

  pendingChatPrompt: string | null;
  setPendingChatPrompt: (prompt: string | null) => void;
}

const STORAGE_KEY = "ageis_workspace_v2";

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_AGENTS: WorkspaceAgent[] = [
  {
    id: "coding",
    name: "Coding Agent",
    role: "Engineering & Architecture",
    description: "Refactors components, reviews pull requests, and drafts typed API integrations.",
    status: "active",
    capabilities: ["TypeScript & React", "FastAPI Review", "Test Authoring"],
    runsToday: 4,
  },
  {
    id: "research",
    name: "Research Agent",
    role: "Synthesis & Briefings",
    description: "Distills technical specifications, papers, and notes into executive summaries.",
    status: "ready",
    capabilities: ["Deep Summaries", "Source Comparison", "Literature Briefs"],
    runsToday: 2,
  },
  {
    id: "memory",
    name: "Memory Agent",
    role: "Context & Recall",
    description: "Organizes user-approved preferences, long-term goals, and workspace facts.",
    status: "active",
    capabilities: ["Preference Recall", "Goal Tracking", "Note Indexing"],
    runsToday: 6,
  },
  {
    id: "task",
    name: "Task Agent",
    role: "Planning & Prioritization",
    description: "Parses natural language into structured tasks, estimates, and goal roadmaps.",
    status: "active",
    capabilities: ["NL Quick-Add", "Goal Decomposition", "Deadline Replanning"],
    runsToday: 5,
  },
  {
    id: "browser",
    name: "Browser Agent",
    role: "Web Workflows",
    description: "Automates multi-step web checks, UI verification, and structured capture.",
    status: "idle",
    capabilities: ["UI Inspection", "Form Automation", "Link Triage"],
    runsToday: 1,
  },
  {
    id: "system",
    name: "System Agent",
    role: "Health & Telemetry",
    description: "Monitors backend API readiness, local model endpoints, and session security.",
    status: "ready",
    capabilities: ["Health Probes", "Session Audit", "Provider Diagnostics"],
    runsToday: 3,
  },
];

const DEFAULT_MEMORIES: WorkspaceMemory[] = [
  {
    id: "mem-1",
    title: "Deep work mornings",
    content: "Prefer 9:00–11:30 AM blocked for focused coding and architectural writing with no meetings.",
    category: "preference",
    pinned: true,
    updatedAt: "Today, 08:30",
  },
  {
    id: "mem-2",
    title: "Q4 Product Milestone",
    content: "Ship AGEIS purple workspace redesign, verify responsive layouts, and complete RAG Phase 5 spec.",
    category: "goal",
    pinned: true,
    updatedAt: "Yesterday",
  },
  {
    id: "mem-3",
    title: "Concise executive style",
    content: "Keep daily briefs structured with action items first, followed by risks and time estimates.",
    category: "context",
    pinned: false,
    updatedAt: "2 days ago",
  },
  {
    id: "mem-4",
    title: "Weekly architecture review note",
    content: "Evaluate Ollama local embeddings alongside FastAPI async repository pattern before Phase 5.",
    category: "note",
    pinned: false,
    updatedAt: "3 days ago",
  },
];

const DEFAULT_EVENTS: WorkspaceEvent[] = [
  {
    id: "evt-1",
    title: "Deep Focus: System Architecture",
    date: todayISO(0),
    time: "09:30",
    category: "focus",
    notes: "Review API schemas and frontend workspace layout.",
  },
  {
    id: "evt-2",
    title: "Product Sync & Roadmap Review",
    date: todayISO(0),
    time: "14:00",
    category: "meeting",
    notes: "Align on Q4 priorities and task deadlines.",
  },
  {
    id: "evt-3",
    title: "Sprint Deliverable Cutoff",
    date: todayISO(1),
    time: "17:00",
    category: "deadline",
  },
  {
    id: "evt-4",
    title: "Weekly Reflection & Goal Re-plan",
    date: todayISO(3),
    time: "10:00",
    category: "review",
  },
];

const DEFAULT_DOCS: WorkspaceDoc[] = [
  {
    id: "doc-1",
    title: "AGEIS System Architecture Overview",
    folder: "Engineering",
    type: "spec",
    content:
      "AGEIS combines a FastAPI async backend (JWT HttpOnly auth, SQLAlchemy, SSE streaming chat, natural language task parsing) with a Next.js App Router workspace.",
    tags: ["architecture", "fastapi", "nextjs"],
    updatedAt: "Today",
  },
  {
    id: "doc-2",
    title: "Personal Productivity Principles",
    folder: "Playbooks",
    type: "notes",
    content:
      "1. Capture tasks in natural language immediately.\n2. Break large goals into 30–60 minute executable steps.\n3. Review deadlines every afternoon at 4 PM.",
    tags: ["workflow", "focus"],
    updatedAt: "Yesterday",
  },
  {
    id: "doc-3",
    title: "RAG Pipeline Preparation Notes",
    folder: "Research",
    type: "research",
    content:
      "Chunk size target: 512 tokens with 64-token overlap. Metadata filters should preserve document folder, tags, and user isolation.",
    tags: ["rag", "embeddings", "phase-5"],
    updatedAt: "Nov 24",
  },
];

const DEFAULT_TOOLS: WorkspaceTool[] = [
  {
    id: "tool-nl-tasks",
    name: "Natural Language Task Parser",
    category: "Productivity",
    description: "Extracts title, priority, estimate, recurrence, and due time from plain English.",
    enabled: true,
    mode: "Built-in",
  },
  {
    id: "tool-goal-planner",
    name: "Goal-to-Action Decomposer",
    category: "Productivity",
    description: "Breaks complex goals into scheduled subtasks with effort estimates.",
    enabled: true,
    mode: "Built-in",
  },
  {
    id: "tool-sse-chat",
    name: "SSE Streaming Engine",
    category: "Automation",
    description: "Real-time token streaming for conversational AI responses.",
    enabled: true,
    mode: "Built-in",
  },
  {
    id: "tool-kb-search",
    name: "Knowledge Indexer",
    category: "Knowledge",
    description: "Indexes personal workspace briefs and notes for fast retrieval.",
    enabled: true,
    mode: "Demonstration",
  },
  {
    id: "tool-code-review",
    name: "Diff & Code Analyzer",
    category: "Developer",
    description: "Summarizes code changes and highlights potential edge cases.",
    enabled: false,
    mode: "Demonstration",
  },
  {
    id: "tool-cal-sync",
    name: "Calendar Timeblocker",
    category: "Productivity",
    description: "Suggests deep-work blocks around upcoming deadlines.",
    enabled: true,
    mode: "Demonstration",
  },
];

const DEFAULT_WORKFLOWS: WorkspaceWorkflow[] = [
  {
    id: "wf-morning",
    name: "Morning Executive Brief",
    trigger: "Daily · 08:30 AM",
    description: "Summarizes today's tasks, overdue deadlines, and pinned goals into a brief.",
    steps: ["Fetch today's tasks", "Check calendar blocks", "Generate focus summary"],
    enabled: true,
    lastRun: "Today, 08:30",
  },
  {
    id: "wf-overdue",
    name: "Smart Deadline Re-planner",
    trigger: "Manual or Friday 16:00",
    description: "Reviews overdue tasks and proposes realistic rescheduled slots.",
    steps: ["Scan overdue items", "Estimate remaining effort", "Propose updated schedule"],
    enabled: true,
    lastRun: "Yesterday",
  },
  {
    id: "wf-weekly",
    name: "Weekly Memory Consolidation",
    trigger: "Sundays · 18:00",
    description: "Distills completed goals and notes into clean long-term workspace memories.",
    steps: ["Collect weekly notes", "Deduplicate insights", "Update Memory store"],
    enabled: false,
    lastRun: "Nov 21",
  },
];

const DEFAULT_NOTIFICATIONS: WorkspaceNotification[] = [
  {
    id: "notif-1",
    title: "Daily focus brief ready",
    detail: "Review your priorities and scheduled timeline for today.",
    time: "12m ago",
    read: false,
    href: "/dashboard",
  },
  {
    id: "notif-2",
    title: "Goal planner available",
    detail: "Break down multi-step objectives into scheduled subtasks in Tasks.",
    time: "1h ago",
    read: false,
    href: "/dashboard/tasks",
  },
  {
    id: "notif-3",
    title: "Workspace privacy check passed",
    detail: "HttpOnly session cookies and CSRF protection are active.",
    time: "Today",
    read: true,
    href: "/dashboard/settings",
  },
];

const DEFAULT_PROVIDERS: LlmProviderInfo[] = [
  {
    id: "openai",
    name: "OpenAI",
    model: "gpt-4o-mini",
    connectivity: "demo",
    statusLabel: "Demo / Not Configured",
    description: "Cloud reasoning & structured outputs (demonstration toggle in frontend).",
  },
  {
    id: "gemini",
    name: "Gemini",
    model: "gemini-1.5-flash",
    connectivity: "backend",
    statusLabel: "Backend Supported",
    description: "Configured via backend GEMINI_API_KEY and LLM_PROVIDER=gemini.",
  },
  {
    id: "claude",
    name: "Claude",
    model: "claude-3-5-sonnet",
    connectivity: "demo",
    statusLabel: "Demo / Not Configured",
    description: "Anthropic workspace adapter preview (demonstration status).",
  },
  {
    id: "groq",
    name: "Groq",
    model: "llama-3.3-70b-versatile",
    connectivity: "backend",
    statusLabel: "Backend Supported",
    description: "Low-latency inference via backend GROQ_API_KEY and LLM_PROVIDER=groq.",
  },
  {
    id: "ollama",
    name: "Ollama",
    model: "llama3.2:latest",
    connectivity: "local",
    statusLabel: "Local Endpoint",
    description: "Private local inference at localhost:11434 via LLM_PROVIDER=ollama.",
  },
];

const DEMO_TASKS: Task[] = [
  {
    id: "demo-task-1",
    user_id: "demo",
    parent_task_id: null,
    title: "Finalize Q4 product strategy brief",
    description: "Align engineering milestones and customer feedback highlights.",
    status: "in_progress",
    priority: "urgent",
    due_at: new Date(Date.now() + 3 * 3600 * 1000).toISOString(),
    completed_at: null,
    estimate_minutes: 60,
    recurrence_rule: null,
    source: "user",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    subtasks: [
      {
        id: "demo-sub-1",
        user_id: "demo",
        parent_task_id: "demo-task-1",
        title: "Review metric targets",
        description: null,
        status: "done",
        priority: "medium",
        due_at: null,
        completed_at: new Date().toISOString(),
        estimate_minutes: 15,
        recurrence_rule: null,
        source: "user",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "demo-sub-2",
        user_id: "demo",
        parent_task_id: "demo-task-1",
        title: "Draft executive summary",
        description: null,
        status: "todo",
        priority: "high",
        due_at: null,
        completed_at: null,
        estimate_minutes: 30,
        recurrence_rule: null,
        source: "ai_suggested",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
  },
  {
    id: "demo-task-2",
    user_id: "demo",
    parent_task_id: null,
    title: "Prepare Phase 5 knowledge base ingestion plan",
    description: "Verify chunking parameters and document tagging UX.",
    status: "todo",
    priority: "high",
    due_at: new Date(Date.now() + 26 * 3600 * 1000).toISOString(),
    completed_at: null,
    estimate_minutes: 45,
    recurrence_rule: null,
    source: "ai_suggested",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    subtasks: [],
  },
  {
    id: "demo-task-3",
    user_id: "demo",
    parent_task_id: null,
    title: "Morning inbox & priority triage",
    description: "Clear urgent messages and lock top 3 priorities.",
    status: "done",
    priority: "medium",
    due_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
    estimate_minutes: 20,
    recurrence_rule: "FREQ=DAILY",
    source: "user",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    subtasks: [],
  },
];

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [backendState, setBackendState] = useState<BackendState>("checking");
  const [backendMessage, setBackendMessage] = useState("Checking AI service...");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksSource, setTasksSource] = useState<"backend" | "demo">("demo");
  const [conversations, setConversations] = useState<ConversationResponse[]>([]);

  const [memories, setMemories] = useState<WorkspaceMemory[]>(DEFAULT_MEMORIES);
  const [events, setEvents] = useState<WorkspaceEvent[]>(DEFAULT_EVENTS);
  const [docs, setDocs] = useState<WorkspaceDoc[]>(DEFAULT_DOCS);
  const [agents, setAgents] = useState<WorkspaceAgent[]>(DEFAULT_AGENTS);
  const [tools, setTools] = useState<WorkspaceTool[]>(DEFAULT_TOOLS);
  const [workflows, setWorkflows] = useState<WorkspaceWorkflow[]>(DEFAULT_WORKFLOWS);
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(DEFAULT_NOTIFICATIONS);
  const [selectedProvider, setSelectedProvider] = useState<string>("gemini");
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate client-side workspace store
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<{
            memories: WorkspaceMemory[];
            events: WorkspaceEvent[];
            docs: WorkspaceDoc[];
            agents: WorkspaceAgent[];
            tools: WorkspaceTool[];
            workflows: WorkspaceWorkflow[];
            notifications: WorkspaceNotification[];
            selectedProvider: string;
          }>;
          if (parsed.memories) setMemories(parsed.memories);
          if (parsed.events) setEvents(parsed.events);
          if (parsed.docs) setDocs(parsed.docs);
          if (parsed.agents) setAgents(parsed.agents);
          if (parsed.tools) setTools(parsed.tools);
          if (parsed.workflows) setWorkflows(parsed.workflows);
          if (parsed.notifications) setNotifications(parsed.notifications);
          if (parsed.selectedProvider) setSelectedProvider(parsed.selectedProvider);
        }
      } catch {
        // ignore malformed local storage
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Persist workspace store
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          memories,
          events,
          docs,
          agents,
          tools,
          workflows,
          notifications,
          selectedProvider,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [
    hydrated,
    memories,
    events,
    docs,
    agents,
    tools,
    workflows,
    notifications,
    selectedProvider,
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
            ? `API ${health.status} · Database ready`
            : `API ${health.status} · Database ${ready.checks?.database ?? "checking"}`
        );
      } catch {
        setBackendState("connected");
        setBackendMessage(`API ${health.status}`);
      }
    } catch {
      setBackendState("offline");
      setBackendMessage("Backend disconnected · Demo workspace active");
    }
  }, []);

  const refreshTasks = useCallback(async () => {
    try {
      const list = await getTasks({ root_only: true });
      setTasks(list);
      setTasksSource("backend");
    } catch {
      setTasks((prev) => (prev.length > 0 ? prev : DEMO_TASKS));
      setTasksSource("demo");
    }
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const convs = await listConversations();
      setConversations(convs);
    } catch {
      // keep existing conversations
    }
  }, []);

  useEffect(() => {
    const boot = setTimeout(() => {
      void refreshHealth();
      void refreshTasks();
      void refreshConversations();
    }, 0);
    const id = setInterval(() => void refreshHealth(), 30000);
    return () => {
      clearTimeout(boot);
      clearInterval(id);
    };
  }, [refreshHealth, refreshTasks, refreshConversations]);

  const addMemory = useCallback((m: Omit<WorkspaceMemory, "id" | "updatedAt">) => {
    setMemories((prev) => [
      {
        ...m,
        id: `mem-${Date.now()}`,
        updatedAt: "Just now",
      },
      ...prev,
    ]);
  }, []);

  const updateMemory = useCallback((id: string, patch: Partial<WorkspaceMemory>) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: "Just now" } : m))
    );
  }, []);

  const deleteMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addEvent = useCallback((e: Omit<WorkspaceEvent, "id">) => {
    setEvents((prev) => [...prev, { ...e, id: `evt-${Date.now()}` }]);
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const addDoc = useCallback((d: Omit<WorkspaceDoc, "id" | "updatedAt">) => {
    setDocs((prev) => [
      {
        ...d,
        id: `doc-${Date.now()}`,
        updatedAt: "Just now",
      },
      ...prev,
    ]);
  }, []);

  const deleteDoc = useCallback((id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const toggleAgentStatus = useCallback((id: string) => {
    setAgents((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const nextStatus =
          a.status === "active" ? "ready" : a.status === "ready" ? "idle" : "active";
        return { ...a, status: nextStatus };
      })
    );
  }, []);

  const toggleTool = useCallback((id: string) => {
    setTools((prev) =>
      prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t))
    );
  }, []);

  const addWorkflow = useCallback((w: Omit<WorkspaceWorkflow, "id" | "lastRun">) => {
    setWorkflows((prev) => [
      { ...w, id: `wf-${Date.now()}`, lastRun: "Never" },
      ...prev,
    ]);
  }, []);

  const toggleWorkflow = useCallback((id: string) => {
    setWorkflows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w))
    );
  }, []);

  const runWorkflowDemo = useCallback((id: string) => {
    setWorkflows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, lastRun: "Just now" } : w))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        backendState,
        backendMessage,
        refreshHealth,
        tasks,
        tasksSource,
        refreshTasks,
        conversations,
        refreshConversations,
        memories,
        addMemory,
        updateMemory,
        deleteMemory,
        events,
        addEvent,
        deleteEvent,
        docs,
        addDoc,
        deleteDoc,
        agents,
        toggleAgentStatus,
        tools,
        toggleTool,
        workflows,
        addWorkflow,
        toggleWorkflow,
        runWorkflowDemo,
        notifications,
        markAllNotificationsRead,
        clearNotifications,
        providers: DEFAULT_PROVIDERS,
        selectedProvider,
        setSelectedProvider,
        pendingChatPrompt,
        setPendingChatPrompt,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
