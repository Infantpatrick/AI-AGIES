"use client";

import { useState } from "react";
import {
  CheckCircle2,
  GitBranch,
  Play,
  Plus,
  Power,
  X,
} from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

export default function WorkflowsPage() {
  const { workflows, addWorkflow, toggleWorkflow, runWorkflowDemo } = useWorkspace();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [lastLog, setLastLog] = useState<{ name: string; steps: string[] } | null>(null);

  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("Daily · 09:00");
  const [description, setDescription] = useState("");
  const [stepsRaw, setStepsRaw] = useState("Gather workspace tasks\nSummarize priorities\nPost brief");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const steps = stepsRaw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    addWorkflow({
      name: name.trim(),
      trigger: trigger.trim() || "Manual",
      description: description.trim() || "Custom personal automation workflow.",
      steps: steps.length ? steps : ["Run workspace check"],
      enabled: true,
    });
    toast({ title: "Workflow created", description: name.trim(), variant: "success" });
    setName("");
    setDescription("");
    setModalOpen(false);
  };

  const handleRun = (id: string, wfName: string, steps: string[]) => {
    setRunningId(id);
    setTimeout(() => {
      runWorkflowDemo(id);
      setRunningId(null);
      setLastLog({ name: wfName, steps });
      toast({
        title: `Workflow completed: ${wfName}`,
        description: `${steps.length} steps executed in demonstration mode.`,
        variant: "success",
      });
    }, 650);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Workflows</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Automate recurring reviews, task planning, and memory consolidation routines.
          </p>
        </div>

        <button onClick={() => setModalOpen(true)} className="btn btn-primary btn-sm w-fit">
          <Plus size={14} />
          New Workflow
        </button>
      </div>

      {lastLog && (
        <div
          className="card p-4 fade-in"
          style={{ borderColor: "rgba(52, 211, 153, 0.3)" }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold flex items-center gap-2" style={{ color: "var(--color-success)" }}>
              <CheckCircle2 size={14} />
              Latest Execution Log · {lastLog.name}
            </span>
            <button onClick={() => setLastLog(null)} style={{ color: "var(--text-muted)" }}>
              <X size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {lastLog.steps.map((s, i) => (
              <span
                key={i}
                className="text-[11px] px-2.5 py-1 rounded-lg"
                style={{ background: "rgba(41, 29, 64, 0.85)", color: "var(--text-primary)" }}
              >
                {i + 1}. {s} ✓
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {workflows.map((wf) => (
          <div key={wf.id} className="card card-hover p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: "rgba(168, 85, 247, 0.16)",
                      border: "1px solid rgba(196, 181, 253, 0.22)",
                    }}
                  >
                    <GitBranch size={16} style={{ color: "#C4B5FD" }} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {wf.name}
                    </h2>
                    <span className="text-[11px]" style={{ color: "#C4B5FD" }}>
                      {wf.trigger}
                    </span>
                  </div>
                </div>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    background: wf.enabled ? "rgba(52, 211, 153, 0.14)" : "rgba(169, 155, 191, 0.12)",
                    color: wf.enabled ? "var(--color-success)" : "var(--text-muted)",
                  }}
                >
                  {wf.enabled ? "Active" : "Paused"}
                </span>
              </div>

              <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--text-secondary)" }}>
                {wf.description}
              </p>

              <div className="flex flex-col gap-1.5">
                {wf.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="text-[11px] px-2.5 py-1.5 rounded-lg flex items-center gap-2"
                    style={{ background: "rgba(41, 29, 64, 0.65)", color: "var(--text-primary)" }}
                  >
                    <span className="text-[10px] font-bold" style={{ color: "#C4B5FD" }}>
                      {idx + 1}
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
              <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Last run: {wf.lastRun}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    toggleWorkflow(wf.id);
                    toast({ title: `${wf.name} ${wf.enabled ? "paused" : "activated"}`, variant: "info" });
                  }}
                  className="btn btn-ghost btn-xs"
                >
                  <Power size={11} />
                </button>
                <button
                  onClick={() => handleRun(wf.id, wf.name, wf.steps)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Create Workflow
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
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                  placeholder="e.g. Evening Wrap-Up"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Trigger Schedule
                </label>
                <input
                  type="text"
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  className="input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input text-xs"
                  placeholder="What does this workflow automate?"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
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
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-ghost btn-sm">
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
