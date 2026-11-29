"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Brain,
  Code2,
  Cpu,
  Globe,
  ListChecks,
  Play,
  Power,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useWorkspace, type WorkspaceAgent } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

export default function AgentsPage() {
  const router = useRouter();
  const { agents, toggleAgentStatus, setPendingChatPrompt } = useWorkspace();
  const { toast } = useToast();

  const [filter, setFilter] = useState<"all" | "active" | "ready" | "idle">("all");
  const [selectedAgent, setSelectedAgent] = useState<WorkspaceAgent | null>(null);
  const [taskPrompt, setTaskPrompt] = useState("");

  const filtered = agents.filter((a) => filter === "all" || a.status === filter);

  const iconFor = (id: string) => {
    switch (id) {
      case "coding":
        return Code2;
      case "research":
        return Search;
      case "memory":
        return Brain;
      case "task":
        return ListChecks;
      case "browser":
        return Globe;
      default:
        return Cpu;
    }
  };

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent || !taskPrompt.trim()) return;
    setPendingChatPrompt(`[${selectedAgent.name}] ${taskPrompt.trim()}`);
    toast({
      title: `Dispatched to ${selectedAgent.name}`,
      description: "Opening AI Assistant with your agent brief.",
      variant: "success",
    });
    setTaskPrompt("");
    setSelectedAgent(null);
    router.push("/dashboard/chat");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Agents Directory</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Inspect specialized AGEIS agents, toggle availability, and launch focused tasks.
          </p>
        </div>

        <div
          className="flex p-1 rounded-xl text-xs font-medium w-fit"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
        >
          {(["all", "active", "ready", "idle"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                filter === tab ? "bg-primary text-white" : ""
              }`}
              style={{ color: filter === tab ? "#FAF5FF" : "var(--text-secondary)" }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((agent) => {
          const Icon = iconFor(agent.id);
          return (
            <div key={agent.id} className="card card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: "rgba(168, 85, 247, 0.16)",
                        border: "1px solid rgba(196, 181, 253, 0.22)",
                      }}
                    >
                      <Icon size={18} style={{ color: "#C4B5FD" }} />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                        {agent.name}
                      </h2>
                      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {agent.role}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full"
                    style={{
                      background:
                        agent.status === "active"
                          ? "rgba(52, 211, 153, 0.14)"
                          : agent.status === "ready"
                          ? "rgba(168, 85, 247, 0.16)"
                          : "rgba(169, 155, 191, 0.12)",
                      color:
                        agent.status === "active"
                          ? "var(--color-success)"
                          : agent.status === "ready"
                          ? "#C4B5FD"
                          : "var(--text-secondary)",
                    }}
                  >
                    {agent.status}
                  </span>
                </div>

                <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--text-secondary)" }}>
                  {agent.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {agent.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="text-[10px] px-2.5 py-1 rounded-full"
                      style={{
                        background: "rgba(41, 29, 64, 0.9)",
                        border: "1px solid var(--border-subtle)",
                        color: "#C4B5FD",
                      }}
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div
                className="pt-3 flex items-center justify-between gap-2"
                style={{ borderTop: "1px solid var(--border-subtle)" }}
              >
                <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {agent.runsToday} runs today
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      toggleAgentStatus(agent.id);
                      toast({
                        title: `${agent.name} status updated`,
                        variant: "info",
                      });
                    }}
                    className="btn btn-ghost btn-xs"
                    title="Cycle agent state"
                  >
                    <Power size={12} />
                    State
                  </button>
                  <button
                    onClick={() => setSelectedAgent(agent)}
                    className="btn btn-primary btn-xs"
                  >
                    <Play size={11} />
                    Run
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedAgent && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <Bot size={18} style={{ color: "#C4B5FD" }} />
                <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                  Invoke {selectedAgent.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAgent(null)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
              {selectedAgent.description}
            </p>
            <form onSubmit={handleDispatch} className="flex flex-col gap-3.5">
              <textarea
                rows={3}
                required
                value={taskPrompt}
                onChange={(e) => setTaskPrompt(e.target.value)}
                placeholder={`Give ${selectedAgent.name} a clear objective...`}
                className="input resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAgent(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Sparkles size={13} />
                  Open in Assistant
                  <ArrowRight size={13} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
