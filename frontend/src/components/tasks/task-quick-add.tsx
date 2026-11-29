"use client";

import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import { parseQuickAdd, createTask, Task, TaskPriority, QuickAddDraft } from "@/lib/api-client";

interface TaskQuickAddProps {
  onTaskCreated: (task: Task) => void;
}

export default function TaskQuickAdd({ onTaskCreated }: TaskQuickAddProps) {
  const [input, setInput] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [draft, setDraft] = useState<QuickAddDraft | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setError(null);
    setIsParsing(true);
    try {
      const parsedDraft = await parseQuickAdd(input);
      setDraft(parsedDraft);
    } catch {
      // Provide local smart fallback draft if backend is offline
      const lower = input.toLowerCase();
      const priority: TaskPriority = lower.includes("#urgent")
        ? "urgent"
        : lower.includes("#high")
        ? "high"
        : lower.includes("#low")
        ? "low"
        : "medium";
      const estMatch = input.match(/(\d+)\s*m\b/i);
      setDraft({
        title: input.replace(/#(urgent|high|medium|low)/gi, "").trim(),
        description: null,
        priority,
        due_at: lower.includes("tomorrow")
          ? new Date(Date.now() + 24 * 3600 * 1000).toISOString()
          : null,
        estimate_minutes: estMatch ? parseInt(estMatch[1], 10) : null,
        recurrence_rule: null,
      });
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirmAdd = async () => {
    if (!draft || !draft.title.trim()) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const newTask = await createTask({
        title: draft.title,
        description: draft.description,
        priority: draft.priority,
        due_at: draft.due_at,
        estimate_minutes: draft.estimate_minutes,
        recurrence_rule: draft.recurrence_rule,
        source: "user",
      });
      onTaskCreated(newTask);
      setDraft(null);
      setInput("");
    } catch {
      // Local demo task creation if backend unavailable
      const demoTask: Task = {
        id: `local-${Date.now()}`,
        user_id: "demo",
        parent_task_id: null,
        title: draft.title,
        description: draft.description,
        status: "todo",
        priority: draft.priority,
        due_at: draft.due_at,
        completed_at: null,
        estimate_minutes: draft.estimate_minutes,
        recurrence_rule: draft.recurrence_rule,
        source: "user",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        subtasks: [],
      };
      onTaskCreated(demoTask);
      setDraft(null);
      setInput("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="card p-4 flex flex-col gap-3">
      <form onSubmit={handleParse} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Natural language task (e.g. 'Submit report by tomorrow 5pm #urgent est 45m')..."
          className="input flex-1"
          disabled={isParsing || isSubmitting}
        />
        <button
          type="submit"
          disabled={isParsing || !input.trim()}
          className="btn btn-primary shrink-0"
        >
          <Sparkles size={14} />
          <span>{isParsing ? "Parsing..." : "Draft Task"}</span>
        </button>
      </form>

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

      {draft && (
        <div
          className="mt-1 p-4 rounded-xl flex flex-col gap-3 fade-in"
          style={{
            background: "rgba(16, 11, 28, 0.72)",
            border: "1px solid rgba(168, 85, 247, 0.35)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "#C4B5FD" }}>
              AI Draft Preview (Review &amp; Confirm)
            </span>
            <button
              onClick={() => setDraft(null)}
              aria-label="Discard draft"
              style={{ color: "var(--text-muted)" }}
            >
              <X size={15} />
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="input font-medium"
              placeholder="Task Title"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block mb-1" style={{ color: "var(--text-secondary)" }}>
                  Priority
                </label>
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    setDraft({ ...draft, priority: e.target.value as TaskPriority })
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
                <label className="block mb-1" style={{ color: "var(--text-secondary)" }}>
                  Estimate (mins)
                </label>
                <input
                  type="number"
                  value={draft.estimate_minutes ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      estimate_minutes: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                  placeholder="Minutes"
                  className="input py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: "var(--text-secondary)" }}>
                  Recurrence
                </label>
                <input
                  type="text"
                  value={draft.recurrence_rule ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, recurrence_rule: e.target.value || null })
                  }
                  placeholder="e.g. FREQ=DAILY"
                  className="input py-1.5 text-xs"
                />
              </div>
            </div>

            {draft.due_at && (
              <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Due:{" "}
                <span style={{ color: "var(--text-primary)" }}>
                  {new Date(draft.due_at).toLocaleString()}
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => setDraft(null)} className="btn btn-ghost btn-xs">
              Discard
            </button>
            <button
              onClick={handleConfirmAdd}
              disabled={isSubmitting || !draft.title.trim()}
              className="btn btn-primary btn-xs"
            >
              {isSubmitting ? "Adding..." : "Confirm & Create Task"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
