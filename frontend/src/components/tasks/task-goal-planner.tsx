"use client";

import { useState } from "react";
import { Target, X } from "lucide-react";
import { planGoal, createTask, Task, GoalPlanStep } from "@/lib/api-client";

interface TaskGoalPlannerProps {
  onTasksCreated: (tasks: Task[]) => void;
  onClose: () => void;
}

export default function TaskGoalPlanner({
  onTasksCreated,
  onClose,
}: TaskGoalPlannerProps) {
  const [goal, setGoal] = useState("");
  const [deadline, setDeadline] = useState("");
  const [totalEstimate, setTotalEstimate] = useState<number>(240);
  const [isPlanning, setIsPlanning] = useState(false);
  const [steps, setSteps] = useState<GoalPlanStep[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;

    setError(null);
    setIsPlanning(true);
    try {
      const response = await planGoal(
        goal,
        deadline ? new Date(deadline).toISOString() : undefined,
        totalEstimate
      );
      setSteps(response.steps);
    } catch {
      // Fallback structured plan if backend is offline
      const perStep = Math.max(20, Math.round(totalEstimate / 3));
      setSteps([
        {
          title: `Define scope & milestones for ${goal.trim()}`,
          description: "Outline success criteria and gather required context.",
          estimate_minutes: perStep,
          due_at: deadline ? new Date(deadline).toISOString() : null,
          priority: "high",
        },
        {
          title: `Execute core deliverables`,
          description: "Complete primary implementation and verification checks.",
          estimate_minutes: perStep,
          due_at: deadline ? new Date(deadline).toISOString() : null,
          priority: "medium",
        },
        {
          title: `Final review & ship`,
          description: "Polish edge cases and archive summary in Memory.",
          estimate_minutes: perStep,
          due_at: deadline ? new Date(deadline).toISOString() : null,
          priority: "medium",
        },
      ]);
    } finally {
      setIsPlanning(false);
    }
  };

  const handleConfirmPlan = async () => {
    if (steps.length === 0) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const parentTask = await createTask({
        title: `Goal: ${goal}`,
        estimate_minutes: totalEstimate,
        due_at: deadline ? new Date(deadline).toISOString() : null,
        priority: "high",
        source: "ai_suggested",
      });

      const createdSubtasks: Task[] = [];
      for (const step of steps) {
        const sub = await createTask({
          parent_task_id: parentTask.id,
          title: step.title,
          description: step.description,
          estimate_minutes: step.estimate_minutes,
          due_at: step.due_at,
          priority: step.priority,
          source: "ai_suggested",
        });
        createdSubtasks.push(sub);
      }

      parentTask.subtasks = createdSubtasks;
      onTasksCreated([parentTask]);
      onClose();
    } catch {
      const parentId = `local-goal-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const parentTask: Task = {
        id: parentId,
        user_id: "demo",
        parent_task_id: null,
        title: `Goal: ${goal}`,
        description: "Decomposed action plan",
        status: "todo",
        priority: "high",
        due_at: deadline ? new Date(deadline).toISOString() : null,
        completed_at: null,
        estimate_minutes: totalEstimate,
        recurrence_rule: null,
        source: "ai_suggested",
        created_at: nowIso,
        updated_at: nowIso,
        subtasks: steps.map((step, i) => ({
          id: `${parentId}-sub-${i}`,
          user_id: "demo",
          parent_task_id: parentId,
          title: step.title,
          description: step.description,
          status: "todo",
          priority: step.priority,
          due_at: step.due_at,
          completed_at: null,
          estimate_minutes: step.estimate_minutes,
          recurrence_rule: null,
          source: "ai_suggested",
          created_at: nowIso,
          updated_at: nowIso,
        })),
      };
      onTasksCreated([parentTask]);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="card max-w-xl w-full p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto fade-in">
        <div
          className="flex items-center justify-between pb-3"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <Target size={18} style={{ color: "#C4B5FD" }} />
              <span>Goal-to-Action Planner</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Break down large objectives into structured, scheduled subtasks.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close goal planner"
            style={{ color: "var(--text-muted)" }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleGeneratePlan} className="flex flex-col gap-3">
          <div>
            <label className="text-xs font-semibold block mb-1.5" style={{ color: "var(--text-secondary)" }}>
              What is your primary goal?
            </label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Ship AGEIS Phase 5 RAG pipeline"
              className="input"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium block mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Target Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="input py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Total Estimate (hours)
              </label>
              <input
                type="number"
                value={totalEstimate / 60}
                onChange={(e) =>
                  setTotalEstimate(Math.max(1, parseFloat(e.target.value || "1")) * 60)
                }
                step="0.5"
                min="0.5"
                className="input py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPlanning || !goal.trim()}
            className="btn btn-primary btn-sm mt-1"
          >
            {isPlanning ? "Decomposing Goal..." : "Generate Action Plan"}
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

        {steps.length > 0 && (
          <div className="flex flex-col gap-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Proposed Subtask Roadmap ({steps.length} Steps)
            </h3>
            <div className="space-y-2">
              {steps.map((step, idx) => (
                <div key={idx} className="panel-secondary p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                      {idx + 1}. {step.title}
                    </span>
                    <span
                      className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        background: "rgba(168, 85, 247, 0.16)",
                        color: "#C4B5FD",
                      }}
                    >
                      {step.priority} · {step.estimate_minutes}m
                    </span>
                  </div>
                  {step.description && (
                    <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      {step.description}
                    </p>
                  )}
                  {step.due_at && (
                    <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Target Date: {new Date(step.due_at).toLocaleDateString()}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div
              className="flex justify-end gap-2 pt-3"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <button type="button" onClick={onClose} className="btn btn-ghost btn-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPlan}
                disabled={isSubmitting}
                className="btn btn-primary btn-xs"
              >
                {isSubmitting ? "Creating..." : "Confirm & Add All to Tasks"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
