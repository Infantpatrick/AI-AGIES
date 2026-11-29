"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Clock,
  Pencil,
  Plus,
  Repeat,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import {
  getTasks,
  updateTask,
  deleteTask,
  createTask,
  replanOverdue,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/api-client";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";
import TaskQuickAdd from "@/components/tasks/task-quick-add";
import TaskGoalPlanner from "@/components/tasks/task-goal-planner";

type ViewTab = "all" | "today" | "upcoming" | "overdue";

export default function TaskManager() {
  const { refreshTasks: syncWorkspaceTasks, tasks: fallbackTasks } = useWorkspace();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeView, setActiveView] = useState<ViewTab>("all");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGoalPlanner, setShowGoalPlanner] = useState(false);
  const [isReplanning, setIsReplanning] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [newSubtaskTitle, setNewSubtaskTitle] = useState<Record<string, string>>({});

  // Edit / Create Task Modal
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editStatus, setEditStatus] = useState<TaskStatus>("todo");
  const [editEstimate, setEditEstimate] = useState<string>("");

  const reloadTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getTasks({
        view: activeView,
        search: search.trim() || undefined,
        root_only: true,
      });
      setTasks(data);
    } catch {
      // Fallback to workspace demo list when backend is offline
      const q = search.trim().toLowerCase();
      setTasks(
        fallbackTasks.filter((t) => !q || t.title.toLowerCase().includes(q))
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeView, search, fallbackTasks]);

  useEffect(() => {
    let mounted = true;
    getTasks({
      view: activeView,
      search: search.trim() || undefined,
      root_only: true,
    })
      .then((data) => {
        if (mounted) {
          setTasks(data);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          const q = search.trim().toLowerCase();
          setTasks(
            fallbackTasks.filter((t) => !q || t.title.toLowerCase().includes(q))
          );
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [activeView, search, fallbackTasks]);

  const handleToggleTaskStatus = async (task: Task) => {
    const newStatus: TaskStatus = task.status === "done" ? "todo" : "done";
    try {
      const updated = await updateTask(task.id, { status: newStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, ...updated } : t))
      );
      if (task.recurrence_rule && newStatus === "done") {
        await reloadTasks();
      }
      void syncWorkspaceTasks();
    } catch {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t))
      );
    }
    toast({
      title: newStatus === "done" ? "Task completed" : "Task reopened",
      description: task.title,
      variant: newStatus === "done" ? "success" : "info",
    });
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask(taskId);
      void syncWorkspaceTasks();
    } catch {
      // offline fallback
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    toast({ title: "Task removed", variant: "info" });
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description ?? "");
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditEstimate(task.estimate_minutes ? String(task.estimate_minutes) : "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    const payload = {
      title: editTitle.trim(),
      description: editDesc.trim() || null,
      priority: editPriority,
      status: editStatus,
      estimate_minutes: editEstimate ? parseInt(editEstimate, 10) : null,
    };

    try {
      const updated = await updateTask(editingTask.id, payload);
      setTasks((prev) =>
        prev.map((t) => (t.id === editingTask.id ? { ...t, ...updated } : t))
      );
      void syncWorkspaceTasks();
    } catch {
      setTasks((prev) =>
        prev.map((t) => (t.id === editingTask.id ? { ...t, ...payload } : t))
      );
    }
    toast({ title: "Task updated", description: payload.title, variant: "success" });
    setEditingTask(null);
  };

  const handleToggleSubtask = async (
    parentTaskId: string,
    subtaskId: string,
    currentStatus: TaskStatus
  ) => {
    const newStatus: TaskStatus = currentStatus === "done" ? "todo" : "done";
    try {
      await updateTask(subtaskId, { status: newStatus });
    } catch {
      // local fallback
    }
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== parentTaskId) return task;
        return {
          ...task,
          subtasks: task.subtasks.map((sub) =>
            sub.id === subtaskId ? { ...sub, status: newStatus } : sub
          ),
        };
      })
    );
  };

  const handleAddSubtask = async (parentTaskId: string) => {
    const title = newSubtaskTitle[parentTaskId]?.trim();
    if (!title) return;

    try {
      const newSub = await createTask({ title, parent_task_id: parentTaskId });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === parentTaskId
            ? { ...t, subtasks: [...(t.subtasks || []), newSub] }
            : t
        )
      );
    } catch {
      const nowIso = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) =>
          t.id === parentTaskId
            ? {
                ...t,
                subtasks: [
                  ...(t.subtasks || []),
                  {
                    id: `sub-${Date.now()}`,
                    user_id: "demo",
                    parent_task_id: parentTaskId,
                    title,
                    description: null,
                    status: "todo",
                    priority: "medium",
                    due_at: null,
                    completed_at: null,
                    estimate_minutes: null,
                    recurrence_rule: null,
                    source: "user",
                    created_at: nowIso,
                    updated_at: nowIso,
                  },
                ],
              }
            : t
        )
      );
    }
    setNewSubtaskTitle((prev) => ({ ...prev, [parentTaskId]: "" }));
  };

  const handleReplanOverdue = async () => {
    setIsReplanning(true);
    setError(null);
    try {
      await replanOverdue();
      await reloadTasks();
      toast({ title: "Overdue tasks rescheduled", variant: "success" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to replan overdue tasks");
    } finally {
      setIsReplanning(false);
    }
  };

  const toggleExpand = (taskId: string) => {
    setExpandedTasks((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  return (
    <div className="flex flex-col gap-5 w-full max-w-5xl mx-auto fade-in">
      <TaskQuickAdd
        onTaskCreated={(newTask) => {
          setTasks((prev) => [newTask, ...prev]);
          void syncWorkspaceTasks();
          toast({ title: "Task created", description: newTask.title, variant: "success" });
        }}
      />

      {/* Control Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div
          className="flex p-1 rounded-xl text-xs font-medium w-fit"
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {(["all", "today", "upcoming", "overdue"] as ViewTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveView(tab)}
              className={`px-3.5 py-1.5 rounded-lg capitalize transition-all ${
                activeView === tab ? "bg-primary text-white shadow-sm" : ""
              }`}
              style={{
                color: activeView === tab ? "#FAF5FF" : "var(--text-secondary)",
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
              placeholder="Search tasks..."
              className="input pl-8 py-1.5 text-xs w-44 sm:w-52"
            />
          </div>

          {activeView === "overdue" && (
            <button
              onClick={handleReplanOverdue}
              disabled={isReplanning || tasks.length === 0}
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--color-warning)" }}
            >
              <Clock size={13} />
              {isReplanning ? "Replanning..." : "Re-plan Overdue"}
            </button>
          )}

          <button
            onClick={() => setShowGoalPlanner(true)}
            className="btn btn-primary btn-sm"
          >
            <Target size={14} />
            <span>Plan Goal</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="text-xs rounded-xl p-3"
          style={{
            color: "var(--color-danger)",
            background: "rgba(251, 113, 133, 0.1)",
            border: "1px solid rgba(251, 113, 133, 0.25)",
          }}
        >
          {error}
        </div>
      )}

      {/* Task List */}
      <div className="flex flex-col gap-3">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-16 rounded-2xl" />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="card empty-state">
            <Target size={28} style={{ color: "#C4B5FD" }} />
            <h3>No tasks found</h3>
            <p>
              {activeView === "all"
                ? "Add a task using natural language above or break down a goal."
                : `No tasks currently in ${activeView} view.`}
            </p>
          </div>
        ) : (
          tasks.map((task) => {
            const isDone = task.status === "done";
            const isOverdue =
              !isDone && task.due_at && new Date(task.due_at) < new Date();
            const isExpanded = !!expandedTasks[task.id];
            const subtaskCount = task.subtasks?.length || 0;
            const completedSubtasks =
              task.subtasks?.filter((s) => s.status === "done").length || 0;

            return (
              <div
                key={task.id}
                className="card card-hover p-4 transition-all"
                style={{
                  opacity: isDone ? 0.68 : 1,
                  borderColor: isOverdue
                    ? "rgba(251, 113, 133, 0.4)"
                    : undefined,
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => handleToggleTaskStatus(task)}
                      className="w-4 h-4 rounded accent-[#A855F7] cursor-pointer mt-0.5 sm:mt-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-sm font-medium truncate ${
                          isDone ? "line-through" : ""
                        }`}
                        style={{
                          color: isDone ? "var(--text-muted)" : "var(--text-primary)",
                        }}
                      >
                        {task.title}
                      </span>
                      {task.description && (
                        <span className="text-xs truncate mt-0.5" style={{ color: "var(--text-secondary)" }}>
                          {task.description}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className={`badge badge-${task.priority}`}>
                      {task.priority}
                    </span>

                    {task.estimate_minutes && (
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full"
                        style={{
                          background: "rgba(41, 29, 64, 0.85)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {task.estimate_minutes}m
                      </span>
                    )}

                    {task.due_at && (
                      <span
                        className="text-[11px] px-2.5 py-0.5 rounded-full"
                        style={{
                          background: isOverdue
                            ? "rgba(251, 113, 133, 0.14)"
                            : "rgba(41, 29, 64, 0.85)",
                          color: isOverdue ? "var(--color-danger)" : "#C4B5FD",
                        }}
                      >
                        {new Date(task.due_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    )}

                    {task.recurrence_rule && (
                      <span title={task.recurrence_rule} style={{ color: "#C4B5FD" }}>
                        <Repeat size={13} />
                      </span>
                    )}

                    <button
                      onClick={() => toggleExpand(task.id)}
                      className="btn btn-ghost btn-xs"
                    >
                      Subtasks ({completedSubtasks}/{subtaskCount})
                    </button>

                    <button
                      onClick={() => openEditModal(task)}
                      title="Edit Task"
                      className="p-1.5 rounded-lg hover:bg-[#291D40]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Pencil size={13} />
                    </button>

                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      title="Delete Task"
                      className="p-1.5 rounded-lg hover:bg-[#291D40]"
                      style={{ color: "var(--color-danger)" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    className="mt-3 pt-3 pl-7 flex flex-col gap-2"
                    style={{ borderTop: "1px solid var(--border-subtle)" }}
                  >
                    {task.subtasks && task.subtasks.length > 0 ? (
                      <div className="space-y-1.5">
                        {task.subtasks.map((sub) => (
                          <div key={sub.id} className="flex items-center gap-2 text-xs py-0.5">
                            <input
                              type="checkbox"
                              checked={sub.status === "done"}
                              onChange={() =>
                                handleToggleSubtask(task.id, sub.id, sub.status)
                              }
                              className="w-3.5 h-3.5 rounded accent-[#A855F7] cursor-pointer"
                            />
                            <span
                              className={sub.status === "done" ? "line-through" : ""}
                              style={{
                                color:
                                  sub.status === "done"
                                    ? "var(--text-muted)"
                                    : "var(--text-primary)",
                              }}
                            >
                              {sub.title}
                            </span>
                            {sub.estimate_minutes && (
                              <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                                ({sub.estimate_minutes}m)
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs italic" style={{ color: "var(--text-muted)" }}>
                        No subtasks yet.
                      </p>
                    )}

                    <div className="flex gap-2 mt-1">
                      <input
                        type="text"
                        value={newSubtaskTitle[task.id] || ""}
                        onChange={(e) =>
                          setNewSubtaskTitle((prev) => ({
                            ...prev,
                            [task.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddSubtask(task.id);
                        }}
                        placeholder="Add a subtask..."
                        className="input py-1.5 text-xs flex-1"
                      />
                      <button
                        onClick={() => handleAddSubtask(task.id)}
                        disabled={!newSubtaskTitle[task.id]?.trim()}
                        className="btn btn-primary btn-xs"
                      >
                        <Plus size={12} />
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {showGoalPlanner && (
        <TaskGoalPlanner
          onTasksCreated={(newGoals) => {
            setTasks((prev) => [...newGoals, ...prev]);
            void syncWorkspaceTasks();
            toast({ title: "Goal plan added to tasks", variant: "success" });
          }}
          onClose={() => setShowGoalPlanner(false)}
        />
      )}

      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Edit Task
              </h3>
              <button
                onClick={() => setEditingTask(null)}
                aria-label="Close edit modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Priority
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="input py-1.5 text-xs"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="input py-1.5 text-xs"
                  >
                    <option value="todo">To do</option>
                    <option value="in_progress">In progress</option>
                    <option value="done">Done</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Est. (m)
                  </label>
                  <input
                    type="number"
                    value={editEstimate}
                    onChange={(e) => setEditEstimate(e.target.value)}
                    className="input py-1.5 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
