"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Workflow,
  X,
} from "lucide-react";
import {
  useWorkspace,
  type AutomationWorkflow,
} from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

function AutomationsInner() {
  const searchParams = useSearchParams();
  const autoOpenNew = searchParams.get("new") === "1";

  const {
    automations,
    executions,
    addAutomation,
    toggleAutomation,
    runAutomation,
  } = useWorkspace();
  const { toast } = useToast();

  const [filter, setFilter] = useState<"all" | "active" | "paused">("all");
  const [runningId, setRunningId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(autoOpenNew);

  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("Daily · 09:00");
  const [actionType, setActionType] =
    useState<AutomationWorkflow["actionType"]>("daily_brief");
  const [description, setDescription] = useState("");
  const [stepsRaw, setStepsRaw] = useState(
    "Check open tasks\nCheck planner deadlines\nDeliver summary notification"
  );

  const filtered = automations.filter((a) =>
    filter === "all" ? true : filter === "active" ? a.active : !a.active
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const steps = stepsRaw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    addAutomation({
      name: name.trim(),
      trigger: trigger.trim() || "Manual",
      actionType,
      description: description.trim() || "Personal NOVA automation workflow.",
      steps: steps.length ? steps : ["Run step"],
      active: true,
    });
    toast({
      title: "Automation created",
      description: name.trim(),
      variant: "success",
    });
    setName("");
    setDescription("");
    setModalOpen(false);
  };

  const handleRun = async (wf: AutomationWorkflow) => {
    setRunningId(wf.id);
    const exec = await runAutomation(wf.id);
    setRunningId(null);
    toast({
      title:
        exec.status === "success"
          ? `Completed: ${wf.name}`
          : `Failed: ${wf.name}`,
      description: exec.errorDetail ?? exec.summary,
      variant: exec.status === "success" ? "success" : "error",
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient flex items-center gap-2">
            <Workflow size={20} style={{ color: "#7C3AED" }} />
            <span>Automations</span>
          </h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Create workflows, manage active or paused routines, and inspect
            execution history.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="flex p-1 rounded-xl text-xs font-semibold"
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {(["all", "active", "paused"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className="px-3 py-1.5 rounded-lg capitalize transition-all"
                style={{
                  background: filter === t ? "#7C3AED" : "transparent",
                  color: filter === t ? "#FFFFFF" : "var(--text-secondary)",
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            onClick={() => setModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} />
            Create Workflow
          </button>
        </div>
      </div>

      {/* Workflows Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((wf) => (
          <div
            key={wf.id}
            className="card card-hover p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2
                    className="text-sm font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {wf.name}
                  </h2>
                  <p
                    className="text-[11px] font-medium"
                    style={{ color: "#7C3AED" }}
                  >
                    {wf.trigger}
                  </p>
                </div>
                <span
                  className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    background: wf.active ? "#ECFDF5" : "#F8FAFC",
                    color: wf.active ? "#059669" : "#64748B",
                  }}
                >
                  {wf.active ? "Active" : "Paused"}
                </span>
              </div>

              <p
                className="text-xs leading-relaxed mb-3"
                style={{ color: "var(--text-secondary)" }}
              >
                {wf.description}
              </p>

              <div className="flex flex-col gap-1.5">
                {wf.steps.map((step, i) => (
                  <div
                    key={i}
                    className="panel-secondary px-2.5 py-1.5 text-[11px] flex items-center gap-2"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <span
                      className="font-bold text-[10px]"
                      style={{ color: "#7C3AED" }}
                    >
                      {i + 1}.
                    </span>
                    <span className="truncate">{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="pt-3 flex items-center justify-between gap-2"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <span
                className="text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                Last: {wf.lastRunAt}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => toggleAutomation(wf.id)}
                  className="btn btn-ghost btn-xs"
                  title={wf.active ? "Pause workflow" : "Activate workflow"}
                >
                  {wf.active ? <Pause size={12} /> : <Play size={12} />}
                  {wf.active ? "Pause" : "Resume"}
                </button>
                <button
                  onClick={() => void handleRun(wf)}
                  disabled={runningId === wf.id}
                  className="btn btn-primary btn-xs"
                >
                  <Play size={11} />
                  {runningId === wf.id ? "Running…" : "Run"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Execution History */}
      <section className="card p-6 flex flex-col gap-3">
        <h2
          className="text-base font-bold"
          style={{ color: "var(--text-primary)" }}
        >
          Execution History
        </h2>
        {executions.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            No manual executions recorded in this session yet. Click Run on any
            workflow above to see status and error details.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {executions.map((ex) => (
              <div
                key={ex.id}
                className="panel-secondary px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5">
                  {ex.status === "success" ? (
                    <CheckCircle2
                      size={15}
                      style={{ color: "var(--color-success)" }}
                    />
                  ) : (
                    <AlertTriangle
                      size={15}
                      style={{ color: "var(--color-danger)" }}
                    />
                  )}
                  <div>
                    <div
                      className="text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {ex.automationName}
                    </div>
                    <div
                      className="text-[11px]"
                      style={{
                        color: ex.errorDetail
                          ? "#BE123C"
                          : "var(--text-secondary)",
                      }}
                    >
                      {ex.errorDetail
                        ? `${ex.summary} (${ex.errorDetail})`
                        : ex.summary}
                    </div>
                  </div>
                </div>
                <span
                  className="text-[11px] font-medium shrink-0"
                  style={{ color: "var(--text-muted)" }}
                >
                  {ex.ranAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Create Automation Workflow
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Workflow Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                  placeholder="e.g. Weekend Syllabus Review"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Trigger
                  </label>
                  <input
                    type="text"
                    value={trigger}
                    onChange={(e) => setTrigger(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Action Type
                  </label>
                  <select
                    value={actionType}
                    onChange={(e) =>
                      setActionType(
                        e.target.value as AutomationWorkflow["actionType"]
                      )
                    }
                    className="input text-xs"
                  >
                    <option value="daily_brief">Daily Brief</option>
                    <option value="replan_overdue">
                      Replan Overdue (Backend)
                    </option>
                    <option value="study_reminder">Study Reminder</option>
                    <option value="custom">Custom Routine</option>
                  </select>
                </div>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input text-xs"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Steps (one per line)
                </label>
                <textarea
                  rows={3}
                  value={stepsRaw}
                  onChange={(e) => setStepsRaw(e.target.value)}
                  className="input resize-none text-xs"
                />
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
                  Create Workflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AutomationsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs" style={{ color: "var(--text-secondary)" }}>
          Loading Automations…
        </div>
      }
    >
      <AutomationsInner />
    </Suspense>
  );
}
