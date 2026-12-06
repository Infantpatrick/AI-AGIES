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
import { useWorkspace, type TaskCategory } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";
import TaskQuickAdd from "@/components/tasks/task-quick-add";
import TaskGoalPlanner from "@/components/tasks/task-goal-planner";

type StatusTab = "all" | "pending" | "completed" | "overdue";

export default function TaskManager() {
  const {
    refreshTasks: syncWorkspaceTasks,
    getTaskCategory,
    setTaskCategory,
  } = useWorkspace();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGoalPlanner, setShowGoalPlanner] = useState(false);
  const [isReplanning, setIsReplanning] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>(
    {}
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState<
    Record<string, string>
  >({});

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editStatus, setEditStatus] = useState<TaskStatus>("todo");
  const [editDueAt, setEditDueAt] = useState("");
  const [editEstimate, setEditEstimate] = useState("");
  const [editCategory, setEditCategory] = useState<TaskCategory>("General");

  const reloadTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getTasks({
        view: statusTab === "overdue" ? "overdue" : "all",
        priority: priorityFilter === "all" ? undefined : priorityFilter,
        search: search.trim() || undefined,
        root_only: true,
      });
      setTasks(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setIsLoading(false);
    }
  }, [statusTab, priorityFilter, search]);

  useEffect(() => {
    let mounted = true;
    getTasks({
      view: statusTab === "overdue" ? "overdue" : "all",
      priority: priorityFilter === "all" ? undefined : priorityFilter,
      search: search.trim() || undefined,
      root_only: true,
    })
      .then((data) => {
        if (mounted) {
          setTasks(data);
          setIsLoading(false);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load tasks");
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [statusTab, priorityFilter, search]);

  const visibleTasks = tasks.filter((t) => {
    if (statusTab === "pending") {
      return t.status !== "done" && t.status !== "cancelled";
    }
    if (statusTab === "completed") {
      return t.status === "done";
    }
    return true;
  });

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
      toast({
        title: newStatus === "done" ? "Task completed" : "Task reopened",
        description: task.title,
        variant: newStatus === "done" ? "success" : "info",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      void syncWorkspaceTasks();
      toast({ title: "Task deleted", variant: "info" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    }
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setEditTitle("");
    setEditDesc("");
    setEditPriority("medium");
    setEditStatus("todo");
    setEditDueAt("");
    setEditEstimate("");
    setEditCategory("General");
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description ?? "");
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditDueAt(
      task.due_at ? new Date(task.due_at).toISOString().slice(0, 16) : ""
    );
    setEditEstimate(task.estimate_minutes ? String(task.estimate_minutes) : "");
    setEditCategory(getTaskCategory(task));
    setModalOpen(true);
  };

  const handleSaveTaskModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    const dueIso = editDueAt ? new Date(editDueAt).toISOString() : null;
    const est = editEstimate ? parseInt(editEstimate, 10) : null;

    try {
      if (editingTask) {
        const updated = await updateTask(editingTask.id, {
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          priority: editPriority,
          status: editStatus,
          due_at: dueIso,
          estimate_minutes: est,
        });
        setTasks((prev) =>
          prev.map((t) => (t.id === editingTask.id ? { ...t, ...updated } : t))
        );
        setTaskCategory(editingTask.id, editCategory);
        toast({ title: "Task updated", variant: "success" });
      } else {
        const created = await createTask({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          priority: editPriority,
          status: editStatus,
          due_at: dueIso,
          estimate_minutes: est,
          source: "user",
        });
        setTaskCategory(created.id, editCategory);
        setTasks((prev) => [created, ...prev]);
        toast({ title: "Task created", variant: "success" });
      }
      void syncWorkspaceTasks();
      setModalOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save task");
    }
  };

  const handleToggleSubtask = async (
    parentTaskId: string,
    subtaskId: string,
    currentStatus: TaskStatus
  ) => {
    const newStatus: TaskStatus = currentStatus === "done" ? "todo" : "done";
    try {
      await updateTask(subtaskId, { status: newStatus });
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update subtask");
    }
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
      setNewSubtaskTitle((prev) => ({ ...prev, [parentTaskId]: "" }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add subtask");
    }
  };

  const handleReplanOverdue = async () => {
    setIsReplanning(true);
    setError(null);
    try {
      await replanOverdue();
      await reloadTasks();
      void syncWorkspaceTasks();
      toast({ title: "Overdue tasks rescheduled", variant: "success" });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to replan overdue tasks"
      );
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
          toast({
            title: "Task created",
            description: newTask.title,
            variant: "success",
          });
        }}
      />

      {/* Control Bar: All / Pending / Completed / Overdue + Priority + Search + Actions */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div
          className="flex flex-wrap p-1 rounded-xl text-xs font-semibold w-fit"
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {(["all", "pending", "completed", "overdue"] as StatusTab[]).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => setStatusTab(tab)}
                className="px-3.5 py-1.5 rounded-lg capitalize transition-all"
                style={{
                  background: statusTab === tab ? "#7C3AED" : "transparent",
                  color:
                    statusTab === tab ? "#FFFFFF" : "var(--text-secondary)",
                }}
              >
                {tab}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "all" | TaskPriority)
            }
            aria-label="Filter by priority"
            className="input py-1.5 text-xs w-32"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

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
              className="input pl-8 py-1.5 text-xs w-44 sm:w-48"
            />
          </div>

          {statusTab === "overdue" && (
            <button
              onClick={handleReplanOverdue}
              disabled={isReplanning || visibleTasks.length === 0}
              className="btn btn-soft btn-sm"
            >
              <Clock size={13} />
              {isReplanning ? "Replanning..." : "Re-plan Overdue"}
            </button>
          )}

          <button
            onClick={() => setShowGoalPlanner(true)}
            className="btn btn-ghost btn-sm"
          >
            <Target size={14} style={{ color: "#7C3AED" }} />
            <span>Plan Goal</span>
          </button>

          <button onClick={openCreateModal} className="btn btn-primary btn-sm">
            <Plus size={14} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="text-xs rounded-xl p-3"
          style={{
            color: "#BE123C",
            background: "#FFF1F2",
            border: "1px solid #FECDD3",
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
              <div key={i} className="skeleton h-16" />
            ))}
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="card empty-state">
            <Target size={28} style={{ color: "#7C3AED" }} />
            <h3>No tasks found</h3>
            <p>
              Use the natural language Quick-Add bar, Add Task button, or Plan
              Goal to get started.
            </p>
          </div>
        ) : (
          visibleTasks.map((task) => {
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
                  opacity: isDone ? 0.72 : 1,
                  borderColor: isOverdue ? "#FDA4AF" : undefined,
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => void handleToggleTaskStatus(task)}
                      className="w-4 h-4 rounded accent-[#7C3AED] cursor-pointer mt-0.5 sm:mt-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-sm font-semibold truncate ${
                          isDone ? "line-through" : ""
                        }`}
                        style={{
                          color: isDone
                            ? "var(--text-muted)"
                            : "var(--text-primary)",
                        }}
                      >
                        {task.title}
                      </span>
                      {task.description && (
                        <span
                          className="text-xs truncate mt-0.5"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {task.description}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        background: "#F5F3FF",
                        color: "#5B21B6",
                        border: "1px solid rgba(124, 58, 237, 0.16)",
                      }}
                    >
                      {getTaskCategory(task)}
                    </span>

                    <span className={`badge badge-${task.priority}`}>
                      {task.priority}
                    </span>

                    {task.source === "ai_suggested" && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "#EDE9FE", color: "#6D28D9" }}
                      >
                        NOVA Plan
                      </span>
                    )}

                    {task.estimate_minutes && (
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full"
                        style={{
                          background: "#F7F4FF",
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
                          background: isOverdue ? "#FFF1F2" : "#F7F4FF",
                          color: isOverdue ? "#BE123C" : "#6D28D9",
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
                      <span
                        title={task.recurrence_rule}
                        style={{ color: "#7C3AED" }}
                      >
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
                      className="p-1.5 rounded-lg hover:bg-[#EDE9FE]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Pencil size={13} />
                    </button>

                    <button
                      onClick={() => void handleDeleteTask(task.id)}
                      title="Delete Task"
                      className="p-1.5 rounded-lg hover:bg-[#FFF1F2]"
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
                          <div
                            key={sub.id}
                            className="flex items-center gap-2 text-xs py-0.5"
                          >
                            <input
                              type="checkbox"
                              checked={sub.status === "done"}
                              onChange={() =>
                                void handleToggleSubtask(
                                  task.id,
                                  sub.id,
                                  sub.status
                                )
                              }
                              className="w-3.5 h-3.5 rounded accent-[#7C3AED] cursor-pointer"
                            />
                            <span
                              className={
                                sub.status === "done" ? "line-through" : ""
                              }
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
                              <span
                                className="text-[10px]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                ({sub.estimate_minutes}m)
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p
                        className="text-xs italic"
                        style={{ color: "var(--text-muted)" }}
                      >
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
                          if (e.key === "Enter") void handleAddSubtask(task.id);
                        }}
                        placeholder="Add a subtask..."
                        className="input py-1.5 text-xs flex-1"
                      />
                      <button
                        onClick={() => void handleAddSubtask(task.id)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {editingTask ? "Edit Task" : "Create Task"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form
              onSubmit={handleSaveTaskModal}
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
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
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
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Priority
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(e.target.value as TaskPriority)
                    }
                    className="input py-1.5 text-xs"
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
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as TaskStatus)
                    }
                    className="input py-1.5 text-xs"
                  >
                    <option value="todo">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as TaskCategory)
                    }
                    className="input py-1.5 text-xs"
                  >
                    <option value="Work">Work</option>
                    <option value="Study">Study</option>
                    <option value="Personal">Personal</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Project">Project</option>
                    <option value="General">General</option>
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Deadline
                  </label>
                  <input
                    type="datetime-local"
                    value={editDueAt}
                    onChange={(e) => setEditDueAt(e.target.value)}
                    className="input text-xs"
                  />
                </div>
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
                  {editingTask ? "Save Changes" : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
