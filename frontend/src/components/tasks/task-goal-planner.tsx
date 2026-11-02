"use client";

import { useState } from "react";
import { planGoal, createTask, Task, GoalPlanStep } from "@/lib/api-client";

interface TaskGoalPlannerProps {
  onTasksCreated: (tasks: Task[]) => void;
  onClose: () => void;
}

export default function TaskGoalPlanner({ onTasksCreated, onClose }: TaskGoalPlannerProps) {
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate goal plan");
    } finally {
      setIsPlanning(false);
    }
  };

  const handleConfirmPlan = async () => {
    if (steps.length === 0) return;

    setError(null);
    setIsSubmitting(true);
    try {
      // 1. Create root parent task for the goal
      const parentTask = await createTask({
        title: `Goal: ${goal}`,
        estimate_minutes: totalEstimate,
        due_at: deadline ? new Date(deadline).toISOString() : null,
        priority: "high",
        source: "ai_suggested",
      });

      // 2. Create subtasks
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create goal tasks");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="glass max-w-xl w-full rounded-2xl p-6 border border-border flex flex-col gap-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <span>🎯</span>
              <span>Goal-to-Action Planner</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Break down large objectives into structured, scheduled subtasks.
            </p>
          </div>
          <button onClick={onClose} className="text-muted hover:text-foreground text-sm">
            ✕
          </button>
        </div>

        {/* Goal input form */}
        <form onSubmit={handleGeneratePlan} className="flex flex-col gap-3">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              What is your primary goal?
            </label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Write literature review chapter for thesis"
              className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/60"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted block mb-1">
                Target Deadline
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted block mb-1">
                Total Estimate (hours)
              </label>
              <input
                type="number"
                value={totalEstimate / 60}
                onChange={(e) => setTotalEstimate(Math.max(1, parseFloat(e.target.value || "1")) * 60)}
                step="0.5"
                min="0.5"
                className="w-full bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-foreground"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPlanning || !goal.trim()}
            className="mt-1 bg-primary hover:bg-primary-hover text-white text-xs font-semibold py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {isPlanning ? "Decomposing Goal..." : "Generate Action Plan"}
          </button>
        </form>

        {error && (
          <div className="text-xs text-red-400 bg-red-950/40 border border-red-800/40 rounded-lg p-3">
            {error}
          </div>
        )}

        {/* Steps breakdown list */}
        {steps.length > 0 && (
          <div className="flex flex-col gap-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              Proposed Subtask Roadmap ({steps.length} Steps)
            </h3>
            <div className="space-y-2">
              {steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-surface border border-border/60 rounded-lg flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      {idx + 1}. {step.title}
                    </span>
                    <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">
                      {step.priority} • {step.estimate_minutes}m
                    </span>
                  </div>
                  {step.description && (
                    <p className="text-xs text-muted">{step.description}</p>
                  )}
                  {step.due_at && (
                    <div className="text-[11px] text-muted/70">
                      Target Date: {new Date(step.due_at).toLocaleDateString()}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPlan}
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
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

