"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getTasks,
  updateTask,
  deleteTask,
  createTask,
  replanOverdue,
  Task,
  TaskStatus,
} from "@/lib/api-client";
import TaskQuickAdd from "@/components/tasks/task-quick-add";
import TaskGoalPlanner from "@/components/tasks/task-goal-planner";

type ViewTab = "all" | "today" | "upcoming" | "overdue";

export default function TaskManager() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeView, setActiveView] = useState<ViewTab>("all");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGoalPlanner, setShowGoalPlanner] = useState(false);
  const [isReplanning, setIsReplanning] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [newSubtaskTitle, setNewSubtaskTitle] = useState<Record<string, string>>({});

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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setIsLoading(false);
    }
  }, [activeView, search]);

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
      .catch((err: unknown) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load tasks");
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [activeView, search]);

  const handleToggleTaskStatus = async (task: Task) => {
    const newStatus: TaskStatus = task.status === "done" ? "todo" : "done";
    try {
      const updated = await updateTask(task.id, { status: newStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, ...updated } : t))
      );
      // Reload if recurring to show newly spawned task
      if (task.recurrence_rule && newStatus === "done") {
        await reloadTasks();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    }
  };

  const handleToggleSubtask = async (parentTaskId: string, subtaskId: string, currentStatus: TaskStatus) => {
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
      const newSub = await createTask({
        title,
        parent_task_id: parentTaskId,
      });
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
    <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto">
      {/* Quick Add Bar */}
      <TaskQuickAdd
        onTaskCreated={(newTask) => {
          setTasks((prev) => [newTask, ...prev]);
        }}
      />

      {/* Control Bar: Tabs, Search & Goal Planner button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* View Tabs */}
        <div className="flex bg-surface border border-border p-1 rounded-xl text-xs font-medium">
          {(["all", "today", "upcoming", "overdue"] as ViewTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveView(tab)}
              className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                activeView === tab
                  ? "bg-primary text-white shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Actions & Search */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="bg-surface border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted/60 w-36 sm:w-48 focus:outline-none focus:border-primary/60"
          />

          {activeView === "overdue" && (
            <button
              onClick={handleReplanOverdue}
              disabled={isReplanning || tasks.length === 0}
              className="bg-amber-600/20 text-amber-300 border border-amber-600/40 hover:bg-amber-600/30 text-xs px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              {isReplanning ? "Replanning..." : "⏰ Re-plan Overdue"}
            </button>
          )}

          <button
            onClick={() => setShowGoalPlanner(true)}
            className="bg-surface hover:bg-surface-hover border border-border text-foreground text-xs px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center gap-1"
          >
            <span>🎯</span>
            <span>Plan Goal</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-400 bg-red-950/40 border border-red-800/40 rounded-lg p-3">
          {error}
        </div>
      )}

      {/* Task List Container */}
      <div className="flex flex-col gap-2.5">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 glass rounded-xl animate-pulse bg-surface/50 border border-border/40"
              />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="glass rounded-xl p-8 text-center flex flex-col items-center justify-center gap-2 text-muted">
            <span className="text-3xl">📝</span>
            <p className="text-sm font-medium">No tasks found</p>
            <p className="text-xs text-muted/70">
              {activeView === "all"
                ? "Add a task using natural language above to get started."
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
                className={`glass rounded-xl p-3.5 transition-all border ${
                  isDone
                    ? "opacity-60 border-border/40"
                    : isOverdue
                    ? "border-red-500/40 bg-red-950/10"
                    : "border-border/60 hover:border-primary/40"
                }`}
              >
                {/* Main Task Row */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => handleToggleTaskStatus(task)}
                      className="w-4 h-4 rounded border-border text-primary focus:ring-0 cursor-pointer"
                    />

                    <div className="flex flex-col min-w-0">
                      <span
                        className={`text-sm font-medium truncate ${
                          isDone
                            ? "line-through text-muted"
                            : "text-foreground"
                        }`}
                      >
                        {task.title}
                      </span>

                      {task.description && (
                        <span className="text-xs text-muted truncate">
                          {task.description}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Metadata Badges & Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Priority Badge */}
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                        task.priority === "urgent"
                          ? "bg-red-500/10 text-red-400 border-red-500/20"
                          : task.priority === "high"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : task.priority === "low"
                          ? "bg-gray-500/10 text-gray-400 border-gray-500/20"
                          : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                      }`}
                    >
                      {task.priority}
                    </span>

                    {/* Due Date Badge */}
                    {task.due_at && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          isOverdue
                            ? "bg-red-900/30 text-red-300 font-semibold"
                            : "text-muted bg-surface"
                        }`}
                      >
                        {new Date(task.due_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    )}

                    {/* Recurrence Indicator */}
                    {task.recurrence_rule && (
                      <span className="text-xs text-primary" title={task.recurrence_rule}>
                        🔄
                      </span>
                    )}

                    {/* Subtask Button */}
                    <button
                      onClick={() => toggleExpand(task.id)}
                      className="text-xs text-muted hover:text-foreground px-2 py-1 rounded bg-surface border border-border"
                    >
                      Subtasks ({completedSubtasks}/{subtaskCount})
                    </button>

                    {/* Delete Action */}
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-muted hover:text-red-400 text-xs px-1.5 py-1"
                      title="Delete Task"
                    >
                      🗑
                    </button>
                  </div>
                </div>

                {/* Subtasks Accordion Panel */}
                {isExpanded && (
                  <div className="mt-3 pt-3 border-t border-border/40 pl-6 flex flex-col gap-2">
                    {task.subtasks && task.subtasks.length > 0 ? (
                      <div className="space-y-1.5">
                        {task.subtasks.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex items-center gap-2 text-xs text-foreground py-0.5"
                          >
                            <input
                              type="checkbox"
                              checked={sub.status === "done"}
                              onChange={() =>
                                handleToggleSubtask(task.id, sub.id, sub.status)
                              }
                              className="w-3.5 h-3.5 rounded border-border text-primary cursor-pointer"
                            />
                            <span
                              className={
                                sub.status === "done"
                                  ? "line-through text-muted"
                                  : "text-foreground"
                              }
                            >
                              {sub.title}
                            </span>
                            {sub.estimate_minutes && (
                              <span className="text-[10px] text-muted">
                                ({sub.estimate_minutes}m)
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted italic">No subtasks yet.</p>
                    )}

                    {/* Inline Add Subtask Input */}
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
                        className="bg-surface border border-border rounded px-2.5 py-1 text-xs text-foreground flex-1 focus:outline-none"
                      />
                      <button
                        onClick={() => handleAddSubtask(task.id)}
                        disabled={!newSubtaskTitle[task.id]?.trim()}
                        className="bg-primary/20 hover:bg-primary/30 text-primary font-medium text-xs px-3 py-1 rounded transition-colors disabled:opacity-40"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Goal Planner Modal */}
      {showGoalPlanner && (
        <TaskGoalPlanner
          onTasksCreated={(newGoals) => {
            setTasks((prev) => [...newGoals, ...prev]);
          }}
          onClose={() => setShowGoalPlanner(false)}
        />
      )}
    </div>
  );
}
