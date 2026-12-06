"use client";

import TaskManager from "@/components/tasks/task-manager";

export default function TasksPage() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-5xl mx-auto mb-5">
        <h1 className="text-xl font-bold text-gradient" id="tasks-section">
          Tasks &amp; Deadlines
        </h1>
        <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
          Track all, pending, completed, and overdue tasks with natural language
          quick-add and goal planning.
        </p>
      </div>
      <TaskManager />
    </div>
  );
}
