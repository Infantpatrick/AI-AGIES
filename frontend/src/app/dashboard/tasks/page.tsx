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
          Capture tasks in natural language, decompose goals into subtasks, and manage due dates.
        </p>
      </div>
      <TaskManager />
    </div>
  );
}
