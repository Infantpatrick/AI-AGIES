"use client";

import { useState } from "react";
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to parse task");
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="glass rounded-xl p-4 flex flex-col gap-3">
      {/* Input bar */}
      <form onSubmit={handleParse} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Natural language task (e.g. 'Submit report by tomorrow 5pm #urgent est 45m')..."
          className="flex-1 bg-surface border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-primary/60 transition-colors"
          disabled={isParsing || isSubmitting}
        />
        <button
          type="submit"
          disabled={isParsing || !input.trim()}
          className="bg-primary hover:bg-primary-hover text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5"
        >
          {isParsing ? (
            <span>Parsing...</span>
          ) : (
            <>
              <span>⚡</span>
              <span>Draft Task</span>
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="text-xs text-red-400 bg-red-950/40 border border-red-800/40 rounded-lg p-2.5">
          {error}
        </div>
      )}

      {/* Draft Confirmation Card (Consent-First) */}
      {draft && (
        <div className="mt-2 p-3 bg-surface border border-primary/40 rounded-lg flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              AI Draft Preview (Review & Confirm)
            </span>
            <button
              onClick={() => setDraft(null)}
              className="text-muted hover:text-foreground text-xs"
            >
              Cancel
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="bg-background border border-border rounded px-2.5 py-1.5 text-sm font-medium text-foreground"
              placeholder="Task Title"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-muted block mb-1">Priority</label>
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    setDraft({ ...draft, priority: e.target.value as TaskPriority })
                  }
                  className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="text-muted block mb-1">Estimate (mins)</label>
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
                  className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
                />
              </div>

              <div>
                <label className="text-muted block mb-1">Recurrence</label>
                <input
                  type="text"
                  value={draft.recurrence_rule ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, recurrence_rule: e.target.value || null })
                  }
                  placeholder="e.g. FREQ=DAILY"
                  className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
                />
              </div>
            </div>

            {draft.due_at && (
              <div className="text-xs text-muted">
                Due: <span className="text-foreground">{new Date(draft.due_at).toLocaleString()}</span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => setDraft(null)}
              className="px-3 py-1.5 text-xs text-muted hover:text-foreground rounded transition-colors"
            >
              Discard
            </button>
            <button
              onClick={handleConfirmAdd}
              disabled={isSubmitting || !draft.title.trim()}
              className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold px-4 py-1.5 rounded transition-colors disabled:opacity-50"
            >
              {isSubmitting ? "Adding..." : "Confirm & Create Task"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

