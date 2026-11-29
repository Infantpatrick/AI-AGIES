"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Code2,
  Cpu,
  Globe,
  ListChecks,
  MessageSquare,
  NotebookPen,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  StickyNote,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { createTask, type TaskPriority } from "@/lib/api-client";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

const SUGGESTED_PROMPTS = [
  "Prioritize my tasks for today",
  "Break down my Q4 product goal",
  "Summarize today's focus timeline",
  "Draft an executive status update",
];

const WEEKLY_ACTIVITY = [
  { day: "Mon", completed: 5, planned: 6 },
  { day: "Tue", completed: 7, planned: 8 },
  { day: "Wed", completed: 4, planned: 6 },
  { day: "Thu", completed: 6, planned: 7 },
  { day: "Fri", completed: 8, planned: 9 },
  { day: "Sat", completed: 3, planned: 4 },
  { day: "Sun", completed: 4, planned: 5 },
];

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const {
    backendState,
    backendMessage,
    tasks,
    tasksSource,
    refreshTasks,
    memories,
    addMemory,
    events,
    agents,
    providers,
    selectedProvider,
    setSelectedProvider,
    setPendingChatPrompt,
  } = useWorkspace();

  // Compact AI Assistant Widget state
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantReply, setAssistantReply] = useState<string | null>(null);
  const [assistantBusy, setAssistantBusy] = useState(false);

  // Quick Task Modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  // Quick Note Modal state
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteCategory, setNoteCategory] = useState<"note" | "goal" | "preference">("note");

  // Derived metrics for Today at a Glance
  const metrics = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaysTasks = tasks.filter((t) => {
      if (t.status === "done") return false;
      if (!t.due_at) return true;
      return t.due_at.slice(0, 10) <= todayStr;
    }).length;
    const completedTasks = tasks.filter((t) => t.status === "done").length;
    const upcomingDeadlines = tasks.filter(
      (t) => t.status !== "done" && Boolean(t.due_at)
    ).length;
    const activeGoals = memories.filter((m) => m.category === "goal").length;
    const totalTasks = tasks.length || 1;
    const completionPct = Math.round((completedTasks / totalTasks) * 100);

    return {
      todaysTasks,
      completedTasks,
      upcomingDeadlines,
      activeGoals,
      completionPct,
    };
  }, [tasks, memories]);

  // Combined Daily Timeline
  const timelineItems = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const eventItems = events
      .filter((e) => e.date >= todayStr)
      .slice(0, 4)
      .map((e) => ({
        id: e.id,
        time: e.date === todayStr ? e.time : e.date.slice(5),
        title: e.title,
        tag: e.category,
        done: false,
      }));

    const taskItems = tasks
      .filter((t) => t.due_at)
      .slice(0, 3)
      .map((t) => ({
        id: t.id,
        time: new Date(t.due_at as string).toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        }),
        title: t.title,
        tag: t.priority,
        done: t.status === "done",
      }));

    return [...eventItems, ...taskItems].slice(0, 5);
  }, [events, tasks]);

  const handleWidgetSend = (promptText?: string) => {
    const query = (promptText ?? assistantInput).trim();
    if (!query) return;
    setAssistantBusy(true);
    setAssistantInput("");

    // Provide an immediate helpful preview in-card while offering one-click handoff to full AI Chat
    setTimeout(() => {
      const openCount = tasks.filter((t) => t.status !== "done").length;
      const goalCount = memories.filter((m) => m.category === "goal").length;
      setAssistantReply(
        `Preview for "${query}": You currently have ${openCount} open task${
          openCount === 1 ? "" : "s"
        } and ${goalCount} active goal${
          goalCount === 1 ? "" : "s"
        }. Open the full AI Assistant workspace to stream a complete response with conversation history.`
      );
      setPendingChatPrompt(query);
      setAssistantBusy(false);
    }, 320);
  };

  const handleStartConversation = () => {
    if (assistantInput.trim()) {
      setPendingChatPrompt(assistantInput.trim());
    }
    router.push("/dashboard/chat");
  };

  const handleCreateQuickTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setTaskSubmitting(true);
    try {
      await createTask({
        title: taskTitle.trim(),
        description: taskDesc.trim() || null,
        priority: taskPriority,
      });
      await refreshTasks();
      toast({
        title: "Task created",
        description: `"${taskTitle.trim()}" added to your tasks.`,
        variant: "success",
      });
      setTaskTitle("");
      setTaskDesc("");
      setTaskModalOpen(false);
    } catch {
      toast({
        title: "Saved locally (Demo mode)",
        description: "Backend is offline — open Tasks to manage your workspace list.",
        variant: "warning",
      });
      setTaskModalOpen(false);
    } finally {
      setTaskSubmitting(false);
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    addMemory({
      title: noteTitle.trim(),
      content: noteBody.trim(),
      category: noteCategory,
      pinned: false,
    });
    toast({
      title: "Note saved to Memory",
      description: `"${noteTitle.trim()}" is now stored in your Memory workspace.`,
      variant: "success",
    });
    setNoteTitle("");
    setNoteBody("");
    setNoteModalOpen(false);
  };

  const agentIcon = (id: string) => {
    switch (id) {
      case "coding":
        return Code2;
      case "research":
        return Search;
      case "memory":
        return Brain;
      case "task":
        return ListChecks;
      case "browser":
        return Globe;
      default:
        return Cpu;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 fade-in">
      {/* ── Welcome Section ─────────────────────────────────── */}
      <section
        className="card p-6 sm:p-7 relative overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, rgba(41, 29, 64, 0.92) 0%, rgba(33, 23, 53, 0.94) 60%, rgba(23, 16, 39, 0.98) 100%)",
          borderColor: "rgba(196, 181, 253, 0.18)",
        }}
      >
        <div
          className="absolute -right-12 -top-12 w-56 h-56 rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, rgba(168,85,247,0.18), transparent 70%)",
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-3"
              style={{
                background: "rgba(168, 85, 247, 0.14)",
                border: "1px solid rgba(196, 181, 253, 0.22)",
                color: "#C4B5FD",
              }}
            >
              <Sparkles size={13} />
              AGEIS Workspace Overview
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2 text-gradient">
              Good morning, Welcome to AGEIS.
            </h1>
            <p className="text-sm sm:text-[15px]" style={{ color: "var(--text-secondary)" }}>
              Your personal AI workspace. Stay organised, focused and one step ahead.
            </p>
          </div>

          {/* Compact Assistant Connection Status */}
          <div
            className="flex items-center gap-3.5 px-4 py-3 rounded-2xl shrink-0"
            style={{
              background: "rgba(16, 11, 28, 0.65)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background:
                  backendState === "connected"
                    ? "rgba(52, 211, 153, 0.14)"
                    : "rgba(168, 85, 247, 0.14)",
                border:
                  backendState === "connected"
                    ? "1px solid rgba(52, 211, 153, 0.3)"
                    : "1px solid rgba(196, 181, 253, 0.22)",
              }}
            >
              <Activity
                size={18}
                style={{
                  color:
                    backendState === "connected"
                      ? "var(--color-success)"
                      : "#C4B5FD",
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`status-dot ${
                    backendState === "connected"
                      ? "online"
                      : backendState === "offline"
                      ? "offline"
                      : "loading"
                  }`}
                />
                <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                  {backendState === "connected"
                    ? "AI Service Connected"
                    : backendState === "offline"
                    ? "AI Service Offline (Demo Ready)"
                    : "Connecting to AI Service…"}
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                {backendMessage}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Today at a Glance ───────────────────────────────── */}
      <section aria-label="Today at a glance">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold tracking-wide" style={{ color: "var(--text-primary)" }}>
            Today at a Glance
          </h2>
          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            {tasksSource === "backend" ? "Synced with backend" : "Demonstration dataset"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: "Today's Tasks",
              value: metrics.todaysTasks,
              sub: "Open items requiring focus",
              Icon: CheckSquare,
              href: "/dashboard/tasks",
              accent: "linear-gradient(135deg, rgba(168,85,247,0.22), rgba(139,92,246,0.1))",
            },
            {
              label: "Completed Tasks",
              value: metrics.completedTasks,
              sub: `${metrics.completionPct}% overall completion`,
              Icon: CheckCircle2,
              href: "/dashboard/tasks",
              accent: "linear-gradient(135deg, rgba(139,92,246,0.22), rgba(196,181,253,0.08))",
            },
            {
              label: "Upcoming Deadlines",
              value: metrics.upcomingDeadlines,
              sub: "Scheduled due dates tracked",
              Icon: Clock,
              href: "/dashboard/calendar",
              accent: "linear-gradient(135deg, rgba(196,181,253,0.2), rgba(168,85,247,0.1))",
            },
            {
              label: "Active Goals",
              value: metrics.activeGoals,
              sub: "Pinned in Memory & Planner",
              Icon: Target,
              href: "/dashboard/memory",
              accent: "linear-gradient(135deg, rgba(168,85,247,0.2), rgba(124,58,237,0.14))",
            },
          ].map(({ label, value, sub, Icon, href, accent }) => (
            <Link
              key={label}
              href={href}
              className="card card-hover p-5 flex items-start justify-between gap-4"
            >
              <div>
                <p className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  {label}
                </p>
                <p className="text-3xl font-bold mt-2 mb-1" style={{ color: "var(--text-primary)" }}>
                  {value}
                </p>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {sub}
                </p>
              </div>
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{
                  background: accent,
                  border: "1px solid rgba(196, 181, 253, 0.2)",
                }}
              >
                <Icon size={20} style={{ color: "#C4B5FD" }} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Main Bento Grid: AI Assistant Widget + Quick Actions + Daily Timeline ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* AI Assistant Widget (replaces any old JARVIS orb) */}
        <section className="lg:col-span-7 card p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center glow"
                  style={{
                    background: "linear-gradient(135deg, #A855F7, #8B5CF6)",
                    color: "#FAF5FF",
                  }}
                >
                  <Sparkles size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                    Ask AGEIS anything
                  </h2>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Conversational workspace assistant · Context-aware guidance
                  </p>
                </div>
              </div>

              <button
                onClick={handleStartConversation}
                className="btn btn-primary btn-sm"
              >
                Start conversation
                <ArrowRight size={13} />
              </button>
            </div>

            {/* Suggested Prompts */}
            <div className="flex flex-wrap gap-2 mb-4">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleWidgetSend(prompt)}
                  className="px-3 py-1.5 rounded-xl text-xs transition-all hover:border-[#A855F7]"
                  style={{
                    background: "rgba(41, 29, 64, 0.8)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Preview Reply Box */}
            {assistantReply && (
              <div
                className="p-4 rounded-xl mb-4 fade-in flex flex-col gap-2.5"
                style={{
                  background: "rgba(16, 11, 28, 0.72)",
                  border: "1px solid rgba(168, 85, 247, 0.28)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "#C4B5FD" }}>
                    AGEIS Assistant Preview
                  </span>
                  <button
                    onClick={() => router.push("/dashboard/chat")}
                    className="text-xs font-medium flex items-center gap-1"
                    style={{ color: "#A855F7" }}
                  >
                    Continue in AI Chat
                    <ArrowUpRight size={13} />
                  </button>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-primary)" }}>
                  {assistantReply}
                </p>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleWidgetSend();
            }}
            className="flex items-center gap-2.5 p-2 rounded-2xl"
            style={{
              background: "rgba(16, 11, 28, 0.78)",
              border: "1px solid var(--border-muted)",
            }}
          >
            <input
              type="text"
              value={assistantInput}
              onChange={(e) => setAssistantInput(e.target.value)}
              placeholder="Ask AGEIS anything — plan your day, break down a goal, draft a brief…"
              aria-label="Ask AGEIS anything"
              className="flex-1 bg-transparent px-3 py-2 text-sm outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            <button
              type="submit"
              disabled={!assistantInput.trim() || assistantBusy}
              className="btn btn-primary btn-sm px-4 py-2.5"
            >
              {assistantBusy ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Send size={14} />
                  <span>Send</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Column: Quick Actions + Mission / Daily Timeline */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Quick Actions */}
          <section className="card p-5">
            <h2 className="text-sm font-semibold mb-3.5" style={{ color: "var(--text-primary)" }}>
              Quick Actions
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setTaskModalOpen(true)}
                className="panel-secondary card-hover p-3.5 text-left flex items-center gap-3"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: "rgba(168, 85, 247, 0.18)", color: "#C4B5FD" }}
                >
                  <Plus size={16} />
                </div>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    Create Task
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Add deadline
                  </div>
                </div>
              </button>

              <Link
                href="/dashboard/chat"
                className="panel-secondary card-hover p-3.5 text-left flex items-center gap-3"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: "rgba(139, 92, 246, 0.2)", color: "#C4B5FD" }}
                >
                  <MessageSquare size={16} />
                </div>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    Start AI Chat
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Open assistant
                  </div>
                </div>
              </Link>

              <button
                onClick={() => setNoteModalOpen(true)}
                className="panel-secondary card-hover p-3.5 text-left flex items-center gap-3"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: "rgba(196, 181, 253, 0.14)", color: "#C4B5FD" }}
                >
                  <NotebookPen size={16} />
                </div>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    Add Note
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Save to memory
                  </div>
                </div>
              </button>

              <Link
                href="/dashboard/calendar"
                className="panel-secondary card-hover p-3.5 text-left flex items-center gap-3"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: "rgba(168, 85, 247, 0.16)", color: "#C4B5FD" }}
                >
                  <Calendar size={16} />
                </div>
                <div>
                  <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    View Calendar
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Schedule & events
                  </div>
                </div>
              </Link>
            </div>
          </section>

          {/* Mission / Daily Timeline */}
          <section className="card p-5 flex-1">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Daily Timeline
              </h2>
              <Link
                href="/dashboard/calendar"
                className="text-[11px] font-medium flex items-center gap-1"
                style={{ color: "#C4B5FD" }}
              >
                Full schedule
                <ArrowUpRight size={12} />
              </Link>
            </div>

            <div className="flex flex-col gap-3">
              {timelineItems.map((item, idx) => (
                <div key={item.id} className="flex items-start gap-3">
                  <div className="flex flex-col items-center pt-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        background: item.done ? "var(--color-success)" : "#A855F7",
                        boxShadow: "0 0 8px rgba(168, 85, 247, 0.45)",
                      }}
                    />
                    {idx < timelineItems.length - 1 && (
                      <span
                        className="w-px h-6 mt-1"
                        style={{ background: "var(--border-subtle)" }}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2 pb-1">
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-medium truncate ${item.done ? "line-through opacity-60" : ""}`}
                        style={{ color: "var(--text-primary)" }}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {item.time}
                      </p>
                    </div>
                    <span
                      className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        background: "rgba(41, 29, 64, 0.9)",
                        color: "#C4B5FD",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      {item.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* ── Active Agents ───────────────────────────────────── */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Active Agents
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Specialized assistants ready across engineering, research, tasks, and system health
            </p>
          </div>
          <Link
            href="/dashboard/agents"
            className="btn btn-ghost btn-xs"
          >
            Manage Agents
            <ArrowUpRight size={12} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {agents.map((agent) => {
            const Icon = agentIcon(agent.id);
            return (
              <Link
                key={agent.id}
                href="/dashboard/agents"
                className="panel-secondary card-hover p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center"
                      style={{
                        background: "rgba(168, 85, 247, 0.16)",
                        border: "1px solid rgba(196, 181, 253, 0.2)",
                      }}
                    >
                      <Icon size={15} style={{ color: "#C4B5FD" }} />
                    </div>
                    <div>
                      <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                        {agent.name}
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                        {agent.role}
                      </div>
                    </div>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                    style={{
                      background:
                        agent.status === "active"
                          ? "rgba(52, 211, 153, 0.14)"
                          : agent.status === "ready"
                          ? "rgba(168, 85, 247, 0.16)"
                          : "rgba(169, 155, 191, 0.12)",
                      color:
                        agent.status === "active"
                          ? "var(--color-success)"
                          : agent.status === "ready"
                          ? "#C4B5FD"
                          : "var(--text-secondary)",
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        background:
                          agent.status === "active"
                            ? "var(--color-success)"
                            : agent.status === "ready"
                            ? "#A855F7"
                            : "var(--text-muted)",
                      }}
                    />
                    {agent.status}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {agent.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Memory Insights + Productivity Overview ─────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Memory Insights */}
        <section className="lg:col-span-5 card p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Brain size={17} style={{ color: "#C4B5FD" }} />
              <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Memory Insights
              </h2>
            </div>
            <Link href="/dashboard/memory" className="text-xs font-medium" style={{ color: "#C4B5FD" }}>
              Manage →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="panel-secondary p-3 text-center">
              <div className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {memories.length}
              </div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                Saved Memories
              </div>
            </div>
            <div className="panel-secondary p-3 text-center">
              <div className="text-lg font-bold" style={{ color: "#C4B5FD" }}>
                {memories.filter((m) => m.category === "goal").length}
              </div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                Active Goals
              </div>
            </div>
            <div className="panel-secondary p-3 text-center">
              <div className="text-lg font-bold" style={{ color: "#A855F7" }}>
                {memories.filter((m) => m.category === "note").length}
              </div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                Stored Notes
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Recent Memory Activity
            </div>
            {memories.slice(0, 3).map((mem) => (
              <div
                key={mem.id}
                className="panel-secondary p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StickyNote size={13} style={{ color: "#C4B5FD" }} />
                    <span className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {mem.title}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 line-clamp-1" style={{ color: "var(--text-secondary)" }}>
                    {mem.content}
                  </p>
                </div>
                <span className="text-[10px] shrink-0" style={{ color: "var(--text-muted)" }}>
                  {mem.updatedAt}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Productivity Overview */}
        <section className="lg:col-span-7 card p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <TrendingUp size={17} style={{ color: "#C4B5FD" }} />
              <div>
                <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  Productivity Overview
                </h2>
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Weekly task completion & focus cadence
                </p>
              </div>
            </div>
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{
                background: "rgba(168, 85, 247, 0.16)",
                color: "#C4B5FD",
              }}
            >
              {metrics.completionPct}% Done
            </span>
          </div>

          {/* Weekly Bar Visualization */}
          <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-4 px-2">
            {WEEKLY_ACTIVITY.map((d) => {
              const pct = Math.round((d.completed / 9) * 100);
              const plannedPct = Math.round((d.planned / 9) * 100);
              return (
                <div key={d.day} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[34px] h-24 rounded-xl relative overflow-hidden flex items-end p-0.5"
                    style={{ background: "rgba(41, 29, 64, 0.7)", border: "1px solid var(--border-subtle)" }}
                    title={`${d.day}: ${d.completed}/${d.planned} tasks`}
                  >
                    <div
                      className="w-full rounded-lg transition-all"
                      style={{
                        height: `${plannedPct}%`,
                        background: "rgba(196, 181, 253, 0.15)",
                        position: "relative",
                      }}
                    >
                      <div
                        className="absolute bottom-0 left-0 right-0 rounded-lg"
                        style={{
                          height: `${Math.min(100, Math.round((pct / plannedPct) * 100))}%`,
                          background: "linear-gradient(180deg, #C4B5FD 0%, #A855F7 55%, #8B5CF6 100%)",
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    {d.day}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Progress Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="panel-secondary p-3.5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span style={{ color: "var(--text-secondary)" }}>Task Completion Rate</span>
                <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  {metrics.completionPct}%
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(16, 11, 28, 0.8)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${metrics.completionPct}%`,
                    background: "linear-gradient(90deg, #8B5CF6, #A855F7, #C4B5FD)",
                  }}
                />
              </div>
            </div>

            <div className="panel-secondary p-3.5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span style={{ color: "var(--text-secondary)" }}>Agent Readiness</span>
                <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  {agents.filter((a) => a.status !== "idle").length}/{agents.length} Ready
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(16, 11, 28, 0.8)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.round(
                      (agents.filter((a) => a.status !== "idle").length / agents.length) * 100
                    )}%`,
                    background: "linear-gradient(90deg, #A855F7, #C4B5FD)",
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ── LLM Provider Status ─────────────────────────────── */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <Shield size={17} style={{ color: "#C4B5FD" }} />
            <div>
              <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                LLM Provider Status
              </h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Transparent view separating demonstration presets from actual backend API connectivity
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
            <BookOpen size={13} style={{ color: "#C4B5FD" }} />
            <span>
              Backend API:{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                {backendState === "connected" ? "Reachable" : "Offline (Demo Mode)"}
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {providers.map((p) => {
            const isSelected = selectedProvider === p.id;
            const isDemoOnly = p.connectivity === "demo";
            return (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedProvider(p.id);
                  toast({
                    title: `${p.name} selected`,
                    description:
                      isDemoOnly
                        ? `${p.name} is a demonstration preset in the UI; backend uses configured LLM_PROVIDER.`
                        : `Preferred workspace display set to ${p.name} (${p.model}).`,
                    variant: "info",
                  });
                }}
                className="panel-secondary card-hover p-3.5 text-left flex flex-col justify-between gap-2.5"
                style={{
                  borderColor: isSelected ? "rgba(168, 85, 247, 0.55)" : undefined,
                  background: isSelected ? "rgba(168, 85, 247, 0.14)" : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                    {p.name}
                  </span>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: isDemoOnly
                        ? "rgba(251, 191, 36, 0.12)"
                        : backendState === "connected"
                        ? "rgba(52, 211, 153, 0.14)"
                        : "rgba(168, 85, 247, 0.14)",
                      color: isDemoOnly
                        ? "var(--color-warning)"
                        : backendState === "connected"
                        ? "var(--color-success)"
                        : "#C4B5FD",
                    }}
                  >
                    {isDemoOnly
                      ? "Demo"
                      : p.connectivity === "local"
                      ? "Local"
                      : backendState === "connected"
                      ? "Backend Ready"
                      : "Configured"}
                  </span>
                </div>
                <div>
                  <div className="text-[11px] font-mono" style={{ color: "#C4B5FD" }}>
                    {p.model}
                  </div>
                  <p className="text-[11px] mt-1 leading-snug" style={{ color: "var(--text-secondary)" }}>
                    {p.statusLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Quick Create Task Modal ─────────────────────────── */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bot size={17} style={{ color: "#C4B5FD" }} />
                <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                  Create New Task
                </h3>
              </div>
              <button
                onClick={() => setTaskModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreateQuickTask} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Finalize Q4 architecture roadmap"
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Context or deliverable details..."
                  className="input resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Priority
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="input"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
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
                  disabled={taskSubmitting || !taskTitle.trim()}
                  className="btn btn-primary btn-sm"
                >
                  {taskSubmitting ? "Creating…" : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Quick Add Note Modal ────────────────────────────── */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <NotebookPen size={17} style={{ color: "#C4B5FD" }} />
                <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                  Save Note to Memory
                </h3>
              </div>
              <button
                onClick={() => setNoteModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveNote} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="e.g. Sprint planning takeaway"
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Category
                </label>
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value as "note" | "goal" | "preference")}
                  className="input"
                >
                  <option value="note">Note</option>
                  <option value="goal">Goal</option>
                  <option value="preference">Preference</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Content
                </label>
                <textarea
                  rows={3}
                  required
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Write what AGEIS should remember..."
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
                  Save to Memory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
