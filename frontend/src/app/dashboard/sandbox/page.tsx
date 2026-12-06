"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Activity,
  FlaskConical,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Target,
  Wrench,
} from "lucide-react";
import {
  parseQuickAdd,
  planGoal,
  streamChat,
  type GoalPlanResponse,
  type QuickAddDraft,
} from "@/lib/api-client";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type SandboxTab = "prompt" | "nl_parser" | "goal_lab" | "diagnostics";

export default function SandboxPage() {
  const { backendState, backendMessage, refreshHealth, providers } =
    useWorkspace();
  const { toast } = useToast();

  const [tab, setTab] = useState<SandboxTab>("prompt");

  // Prompt Experiment
  const [promptInput, setPromptInput] = useState(
    "Generate a 3-step focused study plan for preparing a technical presentation."
  );
  const [promptOutput, setPromptOutput] = useState("");
  const [promptRunning, setPromptRunning] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // NL Task Parser Experiment
  const [nlText, setNlText] = useState(
    "Finish Operating Systems Lab 4 by Friday 6pm #urgent est 90m"
  );
  const [nlResult, setNlResult] = useState<QuickAddDraft | null>(null);
  const [nlLoading, setNlLoading] = useState(false);

  // Goal Decomposer Experiment
  const [goalInput, setGoalInput] = useState(
    "Prepare for Machine Learning midterm exam"
  );
  const [goalEst, setGoalEst] = useState(300);
  const [goalResult, setGoalResult] = useState<GoalPlanResponse | null>(null);
  const [goalLoading, setGoalLoading] = useState(false);

  const runPromptExperiment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || promptRunning) return;
    setPromptOutput("");
    setPromptError(null);
    setPromptRunning(true);

    abortRef.current = streamChat(
      promptInput.trim(),
      null,
      (chunk) => setPromptOutput((prev) => prev + chunk),
      () => setPromptRunning(false),
      (detail) => {
        setPromptRunning(false);
        setPromptError(detail);
      }
    );
  };

  const runNlExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlText.trim()) return;
    setNlLoading(true);
    try {
      const res = await parseQuickAdd(nlText.trim());
      setNlResult(res);
      toast({ title: "Parsed via /tasks/quick-add/parse", variant: "success" });
    } catch (err) {
      toast({
        title: "NL parse failed",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "error",
      });
    } finally {
      setNlLoading(false);
    }
  };

  const runGoalExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim()) return;
    setGoalLoading(true);
    try {
      const res = await planGoal(goalInput.trim(), undefined, goalEst);
      setGoalResult(res);
      toast({ title: "Decomposed via /tasks/plan", variant: "success" });
    } catch (err) {
      toast({
        title: "Goal plan failed",
        description: err instanceof Error ? err.message : "Backend error",
        variant: "error",
      });
    } finally {
      setGoalLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient flex items-center gap-2">
            <FlaskConical size={20} style={{ color: "#7C3AED" }} />
            <span>NOVA Sandbox</span>
          </h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Test live AI streaming, natural language task extraction, goal
            decomposition, and backend health checks.
          </p>
        </div>

        <div
          className="flex flex-wrap p-1 rounded-xl text-xs font-semibold w-fit"
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--border-subtle)",
          }}
        >
          {(
            [
              { id: "prompt", label: "Prompt Lab" },
              { id: "nl_parser", label: "NL Task Parser" },
              { id: "goal_lab", label: "Goal Planner Lab" },
              { id: "diagnostics", label: "Diagnostics" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="px-3 py-1.5 rounded-lg transition-all"
              style={{
                background: tab === t.id ? "#7C3AED" : "transparent",
                color: tab === t.id ? "#FFFFFF" : "var(--text-secondary)",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt Lab */}
      {tab === "prompt" && (
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sparkles size={16} style={{ color: "#7C3AED" }} />
            <h2
              className="text-sm font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Streaming Prompt Experiment (/chat/stream)
            </h2>
          </div>

          <form onSubmit={runPromptExperiment} className="flex flex-col gap-3">
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="input resize-none"
              placeholder="Enter an experiment prompt..."
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={promptRunning || !promptInput.trim()}
                className="btn btn-primary btn-sm"
              >
                <Play size={13} />
                {promptRunning ? "Streaming…" : "Run Experiment"}
              </button>
              {promptRunning && (
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort();
                    setPromptRunning(false);
                  }}
                  className="btn btn-ghost btn-sm"
                >
                  <Square size={12} />
                  Stop
                </button>
              )}
            </div>
          </form>

          {promptError && (
            <div
              className="text-xs rounded-xl p-3"
              style={{
                background: "#FFF1F2",
                border: "1px solid #FECDD3",
                color: "#BE123C",
              }}
            >
              {promptError}
            </div>
          )}

          {promptOutput && (
            <div
              className="panel-secondary p-4 text-sm leading-relaxed"
              style={{ color: "var(--text-primary)" }}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {promptOutput}
              </ReactMarkdown>
            </div>
          )}
        </div>
      )}

      {/* NL Task Parser */}
      {tab === "nl_parser" && (
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Wrench size={16} style={{ color: "#7C3AED" }} />
            <h2
              className="text-sm font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Natural Language Parser (/tasks/quick-add/parse)
            </h2>
          </div>
          <form
            onSubmit={runNlExperiment}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              className="input flex-1"
            />
            <button
              type="submit"
              disabled={nlLoading}
              className="btn btn-primary btn-sm"
            >
              <Play size={13} />
              {nlLoading ? "Parsing…" : "Parse Input"}
            </button>
          </form>

          {nlResult && (
            <pre
              className="panel-secondary p-4 text-xs overflow-x-auto font-mono"
              style={{ color: "#5B21B6" }}
            >
              {JSON.stringify(nlResult, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Goal Planner Lab */}
      {tab === "goal_lab" && (
        <div className="card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Target size={16} style={{ color: "#7C3AED" }} />
            <h2
              className="text-sm font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Goal Decomposition Lab (/tasks/plan)
            </h2>
          </div>
          <form
            onSubmit={runGoalExperiment}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="input flex-1"
            />
            <input
              type="number"
              value={goalEst}
              onChange={(e) => setGoalEst(Number(e.target.value) || 60)}
              className="input w-28 text-xs"
              title="Estimate minutes"
            />
            <button
              type="submit"
              disabled={goalLoading}
              className="btn btn-primary btn-sm"
            >
              <Play size={13} />
              {goalLoading ? "Planning…" : "Decompose"}
            </button>
          </form>

          {goalResult && (
            <div className="flex flex-col gap-2">
              {goalResult.steps.map((s, idx) => (
                <div
                  key={idx}
                  className="panel-secondary p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div
                      className="text-xs font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {idx + 1}. {s.title}
                    </div>
                    {s.description && (
                      <div
                        className="text-[11px]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {s.description}
                      </div>
                    )}
                  </div>
                  <span className={`badge badge-${s.priority}`}>
                    {s.priority} · {s.estimate_minutes}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Diagnostics */}
      {tab === "diagnostics" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity size={16} style={{ color: "#7C3AED" }} />
                <h2
                  className="text-sm font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Backend Connectivity
                </h2>
              </div>
              <button
                onClick={() => void refreshHealth()}
                className="btn btn-ghost btn-xs"
              >
                <RefreshCw size={12} />
                Probe
              </button>
            </div>
            <div className="panel-secondary p-4 flex items-center gap-3">
              <span
                className={`status-dot ${
                  backendState === "connected"
                    ? "online"
                    : backendState === "offline"
                      ? "offline"
                      : "loading"
                }`}
              />
              <div>
                <div
                  className="text-xs font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {backendState === "connected"
                    ? "Connected"
                    : backendState === "offline"
                      ? "Offline"
                      : "Checking…"}
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {backendMessage}
                </div>
              </div>
            </div>
          </div>

          <div className="card p-5 flex flex-col gap-3">
            <h2
              className="text-sm font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Configured LLM Adapters
            </h2>
            <div className="flex flex-col gap-2">
              {providers.map((p) => (
                <div
                  key={p.id}
                  className="panel-secondary px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span
                    className="font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {p.name} ({p.model})
                  </span>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background:
                        p.connectivity === "demo" ? "#FFFBEB" : "#EDE9FE",
                      color: p.connectivity === "demo" ? "#B45309" : "#6D28D9",
                    }}
                  >
                    {p.statusLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
