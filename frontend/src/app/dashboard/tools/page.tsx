"use client";

import { useState } from "react";
import { Check, Power, Wrench } from "lucide-react";
import { useWorkspace, type WorkspaceTool } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type CategoryFilter = "All" | WorkspaceTool["category"];

export default function ToolsPage() {
  const { tools, toggleTool } = useWorkspace();
  const { toast } = useToast();
  const [category, setCategory] = useState<CategoryFilter>("All");

  const filtered = tools.filter((t) => category === "All" || t.category === category);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Tools &amp; Skills</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Enable or disable capabilities available to AGEIS agents and workflows.
          </p>
        </div>

        <div
          className="flex flex-wrap p-1 rounded-xl text-xs font-medium w-fit"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
        >
          {(["All", "Productivity", "Developer", "Knowledge", "Automation"] as CategoryFilter[]).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg ${
                  category === cat ? "bg-primary text-white" : ""
                }`}
                style={{ color: category === cat ? "#FAF5FF" : "var(--text-secondary)" }}
              >
                {cat}
              </button>
            )
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((tool) => (
          <div key={tool.id} className="card card-hover p-5 flex flex-col justify-between gap-4">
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
                    <Wrench size={16} style={{ color: "#C4B5FD" }} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {tool.name}
                    </h2>
                    <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {tool.category}
                    </span>
                  </div>
                </div>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    background:
                      tool.mode === "Built-in"
                        ? "rgba(52, 211, 153, 0.14)"
                        : "rgba(251, 191, 36, 0.12)",
                    color:
                      tool.mode === "Built-in"
                        ? "var(--color-success)"
                        : "var(--color-warning)",
                  }}
                >
                  {tool.mode}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {tool.description}
              </p>
            </div>

            <div
              className="pt-3 flex items-center justify-between"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <span
                className="text-xs font-medium flex items-center gap-1.5"
                style={{ color: tool.enabled ? "var(--color-success)" : "var(--text-muted)" }}
              >
                {tool.enabled && <Check size={13} />}
                {tool.enabled ? "Enabled" : "Disabled"}
              </span>
              <button
                onClick={() => {
                  toggleTool(tool.id);
                  toast({
                    title: `${tool.name} ${tool.enabled ? "disabled" : "enabled"}`,
                    variant: "info",
                  });
                }}
                className={`btn btn-xs ${tool.enabled ? "btn-ghost" : "btn-primary"}`}
              >
                <Power size={12} />
                {tool.enabled ? "Disable" : "Enable"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
