"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  FlaskConical,
  Globe,
  Mic,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Workflow,
  X,
} from "lucide-react";
import {
  createTask,
  deleteTask,
  updateTask,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import {
  useWorkspace,
  type NovaAgentId,
  type TaskCategory,
} from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type TimelineFilter = "today" | "upcoming";

const TASK_CATEGORIES: TaskCategory[] = [
  "Work",
  "Study",
  "Personal",
  "Meeting",
  "Project",
  "General",
];

function todayLocalDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toLocalDateStr(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toLocalTimeInput(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function formatDisplayTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatPlannerTime(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(":");
  const h = Number(hRaw ?? 0);
  const m = Number(mRaw ?? 0);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function HomeDashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    backendState,
    backendMessage,
    tasks,
    tasksLoading,
    tasksError,
    refreshTasks,
    libraryItems,
    uploadFilesToLibrary,
    memories,
    plannerEvents,
    automations,
    executions,
    runAutomation,
    notifications,
    markAllNotificationsRead,
    profilePrefs,
    setPendingChatPrompt,
    getTaskCategory,
    setTaskCategory,
    agentStatuses,
    toggleAgentStatus,
  } = useWorkspace();

  // Dynamic time-based greeting & clock
  const [greeting, setGreeting] = useState("Good Morning");
  const [nowMs, setNowMs] = useState<number>(0);
  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setNowMs(d.getTime());
      const hour = d.getHours();
      if (hour < 12) setGreeting("Good Morning");
      else if (hour < 17) setGreeting("Good Afternoon");
      else setGreeting("Good Evening");
    };
    const t = setTimeout(updateClock, 0);
    return () => clearTimeout(t);
  }, []);

  const userName =
    profilePrefs.displayName.trim() || user?.email?.split("@")[0] || "There";

  // AI Assistant Prompt Bar state
  const [promptInput, setPromptInput] = useState("");

  // Mission Timeline state & Add/Edit Task modal state
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>("today");
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formDeadlineDate, setFormDeadlineDate] = useState(todayLocalDateStr);
  const [formDeadlineTime, setFormDeadlineTime] = useState("10:00");
  const [formPriority, setFormPriority] = useState<TaskPriority>("medium");
  const [formCategory, setFormCategory] = useState<TaskCategory>("Work");
  const [savingTask, setSavingTask] = useState(false);

  // Quick Workflow Runner modal state
  const [workflowModalOpen, setWorkflowModalOpen] = useState(false);
  const [runningWorkflowId, setRunningWorkflowId] = useState<string | null>(
    null
  );

  // Quick Access file upload input
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAssistantPromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (trimmed) {
      setPendingChatPrompt(trimmed);
      setPromptInput("");
    }
    router.push("/dashboard/chat");
  };

  // ── 2. NOVA AI Agents ─────────────────────────────────────────
  const activeMemoryCount = useMemo(
    () => memories.filter((m) => m.activeInContext).length,
    [memories]
  );

  const novaAgents: Array<{
    id: NovaAgentId;
    name: string;
    subtitle: string;
    href: string;
    Icon: typeof Code2;
  }> = [
    {
      id: "coding",
      name: "Coding Agent",
      subtitle: "Prompt lab & code assistant",
      href: "/dashboard/sandbox",
      Icon: Code2,
    },
    {
      id: "research",
      name: "Research Agent",
      subtitle: `${libraryItems.length} library doc${libraryItems.length === 1 ? "" : "s"}`,
      href: "/dashboard/library",
      Icon: Search,
    },
    {
      id: "memory",
      name: "Memory Agent",
      subtitle: `${activeMemoryCount} active memor${activeMemoryCount === 1 ? "y" : "ies"}`,
      href: "/dashboard/memory",
      Icon: Brain,
    },
    {
      id: "browser",
      name: "Browser Agent",
      subtitle: "Live AI assistant & actions",
      href: "/dashboard/chat",
      Icon: Globe,
    },
  ];

  // ── 3. Mission Timeline (Today's schedule + DB tasks) ─────────
  const todayKey = todayLocalDateStr();

  const timelineEntries = useMemo(() => {
    type TimelineEntry =
      | {
          kind: "task";
          id: string;
          sortMs: number;
          timeLabel: string;
          dateLabel: string;
          title: string;
          category: TaskCategory;
          done: boolean;
          overdue: boolean;
          task: Task;
        }
      | {
          kind: "event";
          id: string;
          sortMs: number;
          timeLabel: string;
          dateLabel: string;
          title: string;
          category: string;
          done: boolean;
          overdue: false;
        };

    const entries: TimelineEntry[] = [];

    for (const task of tasks) {
      const taskDate = task.due_at ? toLocalDateStr(task.due_at) : null;
      const isDueTodayOrEarlier = !taskDate || taskDate <= todayKey;
      if (timelineFilter === "today" && !isDueTodayOrEarlier) {
        continue;
      }

      const isDone = task.status === "done";
      const isOverdue =
        !isDone &&
        Boolean(task.due_at) &&
        nowMs > 0 &&
        new Date(task.due_at as string).getTime() < nowMs;

      entries.push({
        kind: "task",
        id: `task-${task.id}`,
        sortMs: task.due_at
          ? new Date(task.due_at).getTime()
          : new Date(task.created_at).getTime(),
        timeLabel: task.due_at ? formatDisplayTime(task.due_at) : "Anytime",
        dateLabel:
          taskDate && taskDate !== todayKey
            ? new Date(task.due_at as string).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })
            : "Today",
        title: task.title,
        category: getTaskCategory(task),
        done: isDone,
        overdue: isOverdue,
        task,
      });
    }

    for (const ev of plannerEvents) {
      if (timelineFilter === "today" && ev.date !== todayKey) {
        continue;
      }
      if (timelineFilter === "upcoming" && ev.date < todayKey) {
        continue;
      }
      const evMs = new Date(`${ev.date}T${ev.startTime}:00`).getTime();
      entries.push({
        kind: "event",
        id: `evt-${ev.id}`,
        sortMs: evMs,
        timeLabel: formatPlannerTime(ev.startTime),
        dateLabel:
          ev.date === todayKey
            ? "Today"
            : new Date(`${ev.date}T00:00:00`).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              }),
        title: ev.title,
        category: ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1),
        done: false,
        overdue: false,
      });
    }

    return entries.sort((a, b) => a.sortMs - b.sortMs);
  }, [tasks, plannerEvents, timelineFilter, todayKey, nowMs, getTaskCategory]);

  // ── 4. Live Intelligence Feed (Right Column, Top) ─────────────
  const feedItems = useMemo(() => {
    const items: Array<{
      id: string;
      badge: string;
      badgeBg: string;
      badgeColor: string;
      title: string;
      detail: string;
      time: string;
      href: string;
    }> = [];

    const overdueTasks = tasks.filter(
      (t) =>
        t.status !== "done" &&
        t.status !== "cancelled" &&
        t.due_at &&
        nowMs > 0 &&
        new Date(t.due_at).getTime() < nowMs
    );
    for (const t of overdueTasks.slice(0, 2)) {
      items.push({
        id: `overdue-${t.id}`,
        badge: "Overdue",
        badgeBg: "#FFF1F2",
        badgeColor: "#BE123C",
        title: t.title,
        detail: `Due ${formatDisplayTime(t.due_at as string)} · Needs reschedule`,
        time: "Alert",
        href: "/dashboard/tasks",
      });
    }

    const pendingReviews = tasks.filter(
      (t) =>
        t.status !== "done" &&
        t.status !== "cancelled" &&
        (t.priority === "urgent" || t.priority === "high")
    );
    for (const t of pendingReviews.slice(0, 2)) {
      if (overdueTasks.some((o) => o.id === t.id)) continue;
      items.push({
        id: `review-${t.id}`,
        badge: "Pending Review",
        badgeBg: "#FFFBEB",
        badgeColor: "#B45309",
        title: t.title,
        detail: `${t.priority.toUpperCase()} priority task waiting for completion`,
        time: t.due_at ? formatDisplayTime(t.due_at) : "Today",
        href: "/dashboard/tasks",
      });
    }

    for (const ev of plannerEvents
      .filter((e) => e.date >= todayKey)
      .slice(0, 2)) {
      items.push({
        id: `meeting-${ev.id}`,
        badge: ev.kind === "exam" ? "Deadline" : "Schedule",
        badgeBg: "#EDE9FE",
        badgeColor: "#6D28D9",
        title: ev.title,
        detail: `${ev.date === todayKey ? "Today" : ev.date} · ${formatPlannerTime(ev.startTime)}`,
        time: formatPlannerTime(ev.startTime),
        href: "/dashboard/planner",
      });
    }

    for (const exec of executions.slice(0, 1)) {
      items.push({
        id: `exec-${exec.id}`,
        badge: exec.status === "success" ? "Workflow" : "Workflow Alert",
        badgeBg: exec.status === "success" ? "#ECFDF5" : "#FFF1F2",
        badgeColor: exec.status === "success" ? "#059669" : "#BE123C",
        title: exec.automationName,
        detail: exec.summary,
        time: exec.ranAt,
        href: "/dashboard/automations",
      });
    }

    for (const n of notifications.filter((item) => !item.read).slice(0, 2)) {
      items.push({
        id: `notif-${n.id}`,
        badge: "Update",
        badgeBg: "#F3EEFF",
        badgeColor: "#6D28D9",
        title: n.title,
        detail: n.detail,
        time: n.time,
        href: n.href ?? "/dashboard/chat",
      });
    }

    items.push({
      id: "sys-status",
      badge: "System",
      badgeBg: backendState === "connected" ? "#ECFDF5" : "#FFF1F2",
      badgeColor: backendState === "connected" ? "#059669" : "#BE123C",
      title:
        backendState === "connected"
          ? "NOVA Core Online"
          : backendState === "offline"
            ? "Backend Offline"
            : "Checking System Status",
      detail: backendMessage,
      time: "Live",
      href: "/dashboard/settings",
    });

    return items.slice(0, 6);
  }, [
    tasks,
    plannerEvents,
    executions,
    notifications,
    backendState,
    backendMessage,
    nowMs,
    todayKey,
  ]);

  // ── Task CRUD Handlers ────────────────────────────────────────
  const openAddTask = () => {
    setEditingTask(null);
    setFormTitle("");
    setFormDesc("");
    setFormDeadlineDate(todayLocalDateStr());
    setFormDeadlineTime("10:00");
    setFormPriority("medium");
    setFormCategory("Work");
    setTaskModalOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description ?? "");
    setFormDeadlineDate(
      task.due_at ? toLocalDateStr(task.due_at) : todayLocalDateStr()
    );
    setFormDeadlineTime(task.due_at ? toLocalTimeInput(task.due_at) : "10:00");
    setFormPriority(task.priority);
    setFormCategory(getTaskCategory(task));
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setSavingTask(true);

    try {
      let dueIso: string | null = null;
      if (formDeadlineDate) {
        const timePart = formDeadlineTime || "09:00";
        dueIso = new Date(`${formDeadlineDate}T${timePart}:00`).toISOString();
      } else if (formDeadlineTime) {
        dueIso = new Date(
          `${todayLocalDateStr()}T${formDeadlineTime}:00`
        ).toISOString();
      }

      if (editingTask) {
        const updated = await updateTask(editingTask.id, {
          title: formTitle.trim(),
          description: formDesc.trim() || null,
          priority: formPriority,
          due_at: dueIso,
        });
        setTaskCategory(updated.id, formCategory);
        toast({
          title: "Task updated",
          description: formTitle.trim(),
          variant: "success",
        });
      } else {
        const created = await createTask({
          title: formTitle.trim(),
          description: formDesc.trim() || null,
          priority: formPriority,
          due_at: dueIso,
          source: "user",
        });
        setTaskCategory(created.id, formCategory);
        if (formDeadlineDate && formDeadlineDate > todayKey) {
          setTimelineFilter("upcoming");
        }
        toast({
          title: "Task added to Mission Timeline & Tasks",
          description: formTitle.trim(),
          variant: "success",
        });
      }

      await refreshTasks();
      setTaskModalOpen(false);
    } catch (err) {
      toast({
        title: "Task save failed",
        description:
          err instanceof Error
            ? err.message
            : "Make sure backend API is running.",
        variant: "error",
      });
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTask = async (task: Task) => {
    const nextStatus: TaskStatus = task.status === "done" ? "todo" : "done";
    try {
      await updateTask(task.id, { status: nextStatus });
      await refreshTasks();
      toast({
        title: nextStatus === "done" ? "Task completed" : "Task reopened",
        description: task.title,
        variant: nextStatus === "done" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "Could not update task",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "error",
      });
    }
  };

  const handleDeleteTask = async (task: Task) => {
    try {
      await deleteTask(task.id);
      await refreshTasks();
      toast({
        title: "Task deleted",
        description: task.title,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Could not delete task",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "error",
      });
    }
  };

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    try {
      const saved = await uploadFilesToLibrary(files, "pdfs");
      toast({
        title: `Uploaded ${saved.length} file${saved.length > 1 ? "s" : ""}`,
        description: "Saved to your Personal Library.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Upload failed",
        description: "Could not store file in browser library storage.",
        variant: "error",
      });
    } finally {
      e.target.value = "";
    }
  };

  const handleRunWorkflow = async (wfId: string, wfName: string) => {
    setRunningWorkflowId(wfId);
    const exec = await runAutomation(wfId);
    setRunningWorkflowId(null);
    toast({
      title:
        exec.status === "success"
          ? `Workflow ran: ${wfName}`
          : `Workflow failed: ${wfName}`,
      description: exec.errorDetail ?? exec.summary,
      variant: exec.status === "success" ? "success" : "error",
    });
  };

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 fade-in">
      {/* Hidden file input for Quick Access -> Upload Files */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.txt,.md"
        onChange={(e) => void handleDirectUpload(e)}
        className="hidden"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ══ LEFT / CENTRAL MAIN CONTENT (lg:col-span-8) ══════════ */}
        <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          {/* 1. Greeting */}
          <section aria-label="Greeting" className="pt-1">
            <h1
              suppressHydrationWarning
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {greeting}, {userName}!
            </h1>
            <p
              className="text-sm mt-1"
              style={{ color: "var(--text-secondary)" }}
            >
              Stay organized, launch your AI agents, and track today&apos;s
              mission timeline.
            </p>
          </section>

          {/* 2. Taller AI Assistant Prompt Bar (aligned with NOVA AI Agents panel width) */}
          <section aria-label="AI Assistant Prompt Bar">
            <form
              onSubmit={handleAssistantPromptSubmit}
              className="card px-5 py-4 min-h-[82px] flex items-center gap-3.5 transition-all"
              style={{
                borderColor: "rgba(124, 58, 237, 0.22)",
                boxShadow: "0 6px 24px rgba(109, 40, 217, 0.08)",
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "#F3EEFF", color: "#7C3AED" }}
              >
                <Sparkles size={19} />
              </div>

              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask anything to get started..."
                aria-label="Ask anything to get started"
                className="flex-1 min-w-0 bg-transparent text-sm sm:text-base outline-none py-2"
                style={{ color: "var(--text-primary)" }}
              />

              <button
                type="submit"
                aria-label="Send to NOVA AI Assistant"
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-[1.03] cursor-pointer"
                style={{
                  background: "#7C3AED",
                  color: "#FFFFFF",
                  boxShadow: "0 4px 14px rgba(124, 58, 237, 0.28)",
                }}
              >
                <Send size={17} />
              </button>
            </form>
          </section>

          {/* 3. NOVA AI Agents */}
          <section aria-label="NOVA AI Agents" className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  NOVA AI Agents
                </h2>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Specialized assistants ready for coding, research, memory, and
                  chat
                </p>
              </div>
              <Link
                href="/dashboard/sandbox"
                className="text-xs font-semibold flex items-center gap-1 shrink-0 hover:underline"
                style={{ color: "#7C3AED" }}
              >
                View All
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {novaAgents.map(({ id, name, subtitle, href, Icon }) => {
                const status = agentStatuses[id];
                const isActive = status === "active";

                return (
                  <div
                    key={id}
                    className="panel-secondary card-hover p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={href}
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: "#FFFFFF", color: "#7C3AED" }}
                        aria-label={`Open ${name}`}
                      >
                        <Icon size={17} />
                      </Link>

                      <button
                        type="button"
                        onClick={() => toggleAgentStatus(id)}
                        title="Toggle Active / Standby"
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors"
                        style={{
                          background: isActive ? "#ECFDF5" : "#F3EEFF",
                          color: isActive ? "#059669" : "#6D28D9",
                          border: "1px solid",
                          borderColor: isActive
                            ? "rgba(5, 150, 105, 0.22)"
                            : "rgba(124, 58, 237, 0.18)",
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: isActive ? "#059669" : "#8B5CF6",
                          }}
                        />
                        {isActive ? "Active" : "Standby"}
                      </button>
                    </div>

                    <Link href={href} className="block min-w-0">
                      <div
                        className="text-xs font-bold truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {name}
                      </div>
                      <div
                        className="text-[11px] mt-0.5 truncate"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {subtitle}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Mission Timeline */}
          <section
            aria-label="Mission Timeline"
            className="card p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Mission Timeline
                </h2>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Today&apos;s schedule, priorities, and completion status
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex p-1 rounded-xl text-xs font-medium"
                  style={{
                    background: "#F7F4FF",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {(
                    [
                      { id: "today", label: "Today" },
                      { id: "upcoming", label: "Upcoming" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTimelineFilter(tab.id)}
                      className="px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                      style={{
                        background:
                          timelineFilter === tab.id ? "#7C3AED" : "transparent",
                        color:
                          timelineFilter === tab.id
                            ? "#FFFFFF"
                            : "var(--text-secondary)",
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openAddTask}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={14} />
                  Add Task
                </button>

                <Link
                  href="/dashboard/planner"
                  className="btn btn-ghost btn-sm"
                >
                  View Full Schedule
                </Link>
              </div>
            </div>

            {tasksError && (
              <div
                className="text-xs rounded-xl p-3 flex items-center gap-2"
                style={{
                  background: "#FFF1F2",
                  border: "1px solid #FECDD3",
                  color: "#BE123C",
                }}
              >
                <AlertCircle size={14} />
                <span>{tasksError}</span>
              </div>
            )}

            {tasksLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-14" />
                ))}
              </div>
            ) : timelineEntries.length === 0 ? (
              <div className="panel-secondary empty-state py-10">
                <Calendar size={26} style={{ color: "#7C3AED" }} />
                <h3>No items scheduled</h3>
                <p>
                  Click Add Task to schedule a task or open View Full Schedule
                  to plan your day.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {timelineEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="panel-secondary px-4 py-3 flex items-center justify-between gap-3"
                    style={{
                      background: entry.done ? "#FAF8FF" : "#FFFFFF",
                      borderColor: entry.overdue ? "#FDA4AF" : undefined,
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {entry.kind === "task" ? (
                        <input
                          type="checkbox"
                          checked={entry.done}
                          onChange={() => void handleToggleTask(entry.task)}
                          aria-label={`Mark ${entry.title} complete`}
                          className="w-4 h-4 rounded accent-[#7C3AED] cursor-pointer shrink-0"
                        />
                      ) : (
                        <span
                          className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: "#EDE9FE", color: "#7C3AED" }}
                        >
                          <Clock size={10} />
                        </span>
                      )}

                      <div className="w-20 shrink-0">
                        <div
                          className="text-xs font-semibold"
                          style={{
                            color: entry.overdue ? "#BE123C" : "#6D28D9",
                          }}
                        >
                          {entry.timeLabel}
                        </div>
                        {entry.dateLabel !== "Today" && (
                          <div
                            className="text-[10px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {entry.dateLabel}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium truncate ${
                            entry.done ? "line-through" : ""
                          }`}
                          style={{
                            color: entry.done
                              ? "var(--text-muted)"
                              : "var(--text-primary)",
                          }}
                        >
                          {entry.title}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "#F3EEFF", color: "#5B21B6" }}
                      >
                        {entry.category}
                      </span>

                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full hidden sm:inline-flex items-center gap-1"
                        style={{
                          background: entry.done
                            ? "#ECFDF5"
                            : entry.overdue
                              ? "#FFF1F2"
                              : "#F8FAFC",
                          color: entry.done
                            ? "#059669"
                            : entry.overdue
                              ? "#BE123C"
                              : "var(--text-secondary)",
                        }}
                      >
                        {entry.done ? (
                          <CheckCircle2 size={10} />
                        ) : (
                          <Clock size={10} />
                        )}
                        {entry.done
                          ? "Completed"
                          : entry.overdue
                            ? "Overdue"
                            : "Scheduled"}
                      </span>

                      {entry.kind === "task" && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditTask(entry.task)}
                            title="Edit task"
                            className="p-1.5 rounded-lg hover:bg-[#EDE9FE]"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTask(entry.task)}
                            title="Delete task"
                            className="p-1.5 rounded-lg hover:bg-[#FFF1F2]"
                            style={{ color: "var(--color-danger)" }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Quick Access (bottom of Central Dashboard area — 4 exact shortcuts) */}
          <section aria-label="Quick Access" className="card p-5 sm:p-6">
            <div className="mb-4">
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Quick Access
              </h2>
              <p
                className="text-xs mt-0.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Jump directly into your core NOVA workspace tools
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Link
                href="/dashboard/chat"
                className="panel-secondary card-hover p-4 flex flex-col gap-2.5"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Sparkles size={17} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  AI Assistant
                </div>
              </Link>

              <Link
                href="/dashboard/sandbox"
                className="panel-secondary card-hover p-4 flex flex-col gap-2.5"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <FlaskConical size={17} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Sandbox
                </div>
              </Link>

              <Link
                href="/dashboard/automations?new=1"
                className="panel-secondary card-hover p-4 flex flex-col gap-2.5"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Workflow size={17} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Create Automation
                </div>
              </Link>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="panel-secondary card-hover p-4 text-left flex flex-col gap-2.5 cursor-pointer"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Upload size={17} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Upload Files
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* ══ RIGHT COLUMN (lg:col-span-4): Live Intelligence Feed + Quick Commands ══ */}
        <aside
          aria-label="Workspace Intelligence and Commands"
          className="lg:col-span-4 flex flex-col gap-6 min-w-0"
        >
          {/* 1. Live Intelligence Feed */}
          <section
            aria-label="Live Intelligence Feed"
            className="card p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity size={16} style={{ color: "#7C3AED" }} />
                <h2
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Live Intelligence Feed
                </h2>
              </div>

              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  background: "#ECFDF5",
                  color: "#059669",
                  border: "1px solid rgba(5, 150, 105, 0.22)",
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full animate-pulse"
                  style={{ background: "#059669" }}
                />
                Live
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {feedItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="panel-secondary card-hover p-3.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        background: item.badgeBg,
                        color: item.badgeColor,
                      }}
                    >
                      {item.badge}
                    </span>
                    <span
                      className="text-[10px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {item.time}
                    </span>
                  </div>
                  <div
                    className="text-xs font-semibold truncate"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {item.title}
                  </div>
                  <div
                    className="text-[11px] line-clamp-2"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.detail}
                  </div>
                </Link>
              ))}
            </div>

            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-xs font-semibold self-end hover:underline cursor-pointer"
                style={{ color: "#7C3AED" }}
              >
                Mark feed alerts read
              </button>
            )}
          </section>

          {/* 2. Quick Commands (directly underneath Live Intelligence Feed) */}
          <section
            aria-label="Quick Commands"
            className="card p-5 flex flex-col gap-4"
          >
            <div>
              <h2
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Quick Commands
              </h2>
              <p
                className="text-xs mt-0.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Instant actions across tasks, calendar, voice, and workflows
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={openAddTask}
                className="panel-secondary card-hover p-3.5 text-left flex flex-col gap-2.5 cursor-pointer"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Plus size={16} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Start New Task
                </div>
              </button>

              <Link
                href="/dashboard/planner"
                className="panel-secondary card-hover p-3.5 flex flex-col gap-2.5"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Calendar size={16} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Open Calendar
                </div>
              </Link>

              <Link
                href="/dashboard/chat?voice=1"
                className="panel-secondary card-hover p-3.5 flex flex-col gap-2.5"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Mic size={16} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Start Voice Chat
                </div>
              </Link>

              <button
                type="button"
                onClick={() => setWorkflowModalOpen(true)}
                className="panel-secondary card-hover p-3.5 text-left flex flex-col gap-2.5 cursor-pointer"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: "#FFFFFF", color: "#7C3AED" }}
                >
                  <Play size={15} />
                </div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Run Workflow
                </div>
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* ── Working Add / Edit Task Modal (Mission Timeline & Tasks DB) ── */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {editingTask ? "Edit Task" : "Add New Task"}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="flex flex-col gap-3.5">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Review sprint deliverables"
                  className="input"
                />
              </div>

              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Optional details or acceptance notes"
                  className="input resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={formDeadlineDate}
                    onChange={(e) => setFormDeadlineDate(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Time
                  </label>
                  <input
                    type="time"
                    value={formDeadlineTime}
                    onChange={(e) => setFormDeadlineTime(e.target.value)}
                    className="input text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Priority
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) =>
                      setFormPriority(e.target.value as TaskPriority)
                    }
                    className="input text-xs"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as TaskCategory)
                    }
                    className="input text-xs"
                  >
                    {TASK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="btn btn-primary btn-sm"
                >
                  {savingTask
                    ? "Saving…"
                    : editingTask
                      ? "Save Changes"
                      : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Quick Workflow Runner Modal (Quick Commands -> Run Workflow) ── */}
      {workflowModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Workflow size={17} style={{ color: "#7C3AED" }} />
                <h3
                  className="text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Run Workflow
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWorkflowModalOpen(false)}
                aria-label="Close workflow runner"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto">
              {automations.map((wf) => (
                <div
                  key={wf.id}
                  className="panel-secondary p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {wf.name}
                    </div>
                    <div
                      className="text-[11px] truncate"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {wf.trigger} · Last: {wf.lastRunAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={runningWorkflowId === wf.id}
                    onClick={() => void handleRunWorkflow(wf.id, wf.name)}
                    className="btn btn-primary btn-xs shrink-0"
                  >
                    <Play size={11} />
                    {runningWorkflowId === wf.id ? "Running…" : "Run"}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-[rgba(124,58,237,0.12)]">
              <Link
                href="/dashboard/automations"
                onClick={() => setWorkflowModalOpen(false)}
                className="text-xs font-semibold hover:underline"
                style={{ color: "#7C3AED" }}
              >
                Manage All Automations
              </Link>
              <button
                type="button"
                onClick={() => setWorkflowModalOpen(false)}
                className="btn btn-ghost btn-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
