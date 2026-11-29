"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Components } from "react-markdown";
import { Copy, Sparkles, Square } from "lucide-react";
import {
  ConversationDetailResponse,
  getConversation,
  streamChat,
} from "@/lib/api-client";
import { useWorkspace } from "@/contexts/workspace-context";
import ChatInput from "./chat-input";

interface ChatWindowProps {
  conversationId: string | null;
  onConversationCreated: (id: string) => void;
}

interface LocalMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  demo?: boolean;
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  return (
    <button
      onClick={handleCopy}
      title="Copy code"
      style={{
        position: "absolute",
        top: 8,
        right: 8,
        padding: "3px 10px",
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 600,
        border: "1px solid rgba(196, 181, 253, 0.25)",
        background: copied ? "rgba(168, 85, 247, 0.25)" : "rgba(23, 16, 39, 0.9)",
        color: copied ? "#C4B5FD" : "var(--text-secondary)",
        cursor: "pointer",
      }}
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 style={{ fontSize: "1.3em", fontWeight: 700, margin: "1em 0 0.4em", color: "var(--text-primary)", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "0.3em" }}>
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 style={{ fontSize: "1.15em", fontWeight: 700, margin: "0.9em 0 0.35em", color: "var(--text-primary)", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "0.25em" }}>
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ fontSize: "1em", fontWeight: 700, margin: "0.8em 0 0.3em", color: "var(--text-primary)" }}>
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p style={{ margin: "0.5em 0", lineHeight: 1.72, color: "var(--text-primary)" }}>
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong style={{ fontWeight: 700, color: "#F5F0FF" }}>{children}</strong>
  ),
  em: ({ children }) => (
    <em style={{ fontStyle: "italic", color: "var(--text-secondary)" }}>{children}</em>
  ),
  ul: ({ children }) => (
    <ul style={{ margin: "0.5em 0", paddingLeft: "1.4em", listStyleType: "disc", color: "var(--text-primary)" }}>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol style={{ margin: "0.5em 0", paddingLeft: "1.4em", listStyleType: "decimal", color: "var(--text-primary)" }}>
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li style={{ margin: "0.25em 0", lineHeight: 1.65 }}>{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote
      style={{
        margin: "0.75em 0",
        borderLeft: "3px solid #A855F7",
        color: "var(--text-secondary)",
        fontStyle: "italic",
        background: "rgba(168, 85, 247, 0.08)",
        borderRadius: "0 8px 8px 0",
        padding: "0.5em 1em",
      }}
    >
      {children}
    </blockquote>
  ),
  hr: () => (
    <hr style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "1em 0" }} />
  ),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  code: ({ className, children, ...props }: any) => {
    const isBlock = className?.startsWith("language-");
    if (isBlock) {
      return <code className={className} {...props}>{children}</code>;
    }
    return (
      <code
        style={{
          fontFamily: "var(--font-mono), monospace",
          fontSize: "0.82em",
          padding: "2px 6px",
          borderRadius: 5,
          background: "rgba(168, 85, 247, 0.16)",
          color: "#C4B5FD",
          border: "1px solid rgba(196, 181, 253, 0.2)",
        }}
      >
        {children}
      </code>
    );
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pre: ({ children, ...props }: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const codeEl = ((children as React.ReactElement)?.props ?? {}) as any;
    const rawCode = String(codeEl.children ?? "").replace(/\n$/, "");
    const lang = String(codeEl.className ?? "").replace("language-", "") || "code";

    return (
      <div style={{ position: "relative", margin: "0.75em 0" }}>
        <div
          style={{
            position: "absolute",
            top: 9,
            left: 12,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "var(--text-muted)",
            textTransform: "uppercase",
            userSelect: "none",
          }}
        >
          {lang}
        </div>
        <CopyCodeButton code={rawCode} />
        <pre
          {...props}
          style={{
            margin: 0,
            padding: "2.4em 1em 1em",
            borderRadius: 10,
            background: "#100B1C",
            border: "1px solid var(--border-subtle)",
            overflowX: "auto",
            fontSize: "0.82em",
            lineHeight: 1.65,
            fontFamily: "var(--font-mono), monospace",
          }}
        >
          {children}
        </pre>
      </div>
    );
  },
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        color: "#C4B5FD",
        textDecoration: "underline",
        textUnderlineOffset: 3,
      }}
    >
      {children}
    </a>
  ),
};

function AssistantContent({ content, streaming }: { content: string; streaming?: boolean }) {
  if (!content) {
    if (!streaming) return null;
    return (
      <span className="flex items-center gap-1.5" style={{ color: "#C4B5FD" }}>
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#A855F7", animationDelay: "0ms" }} />
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#8B5CF6", animationDelay: "150ms" }} />
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "#C4B5FD", animationDelay: "300ms" }} />
      </span>
    );
  }

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeHighlight]}
      components={markdownComponents}
    >
      {content}
    </ReactMarkdown>
  );
}

export default function ChatWindow({
  conversationId,
  onConversationCreated,
}: ChatWindowProps) {
  const { pendingChatPrompt, setPendingChatPrompt, tasks, memories } = useWorkspace();
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const msgCounter = useRef(0);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!conversationId) {
        if (mounted) setMessages([]);
        return;
      }
      if (mounted) {
        setLoading(true);
        setError(null);
      }
      try {
        const data: ConversationDetailResponse = await getConversation(conversationId);
        if (!mounted) return;
        setMessages(
          data.messages
            .filter((m) => m.role !== "system")
            .map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              content: m.content,
            }))
        );
      } catch {
        if (mounted) setError("Failed to load conversation.");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = useCallback(
    (text: string) => {
      if (generating) return;
      setError(null);
      setLastPrompt(text);
      msgCounter.current += 1;
      const userMsgId = `u-${msgCounter.current}`;
      const assistantMsgId = `a-${msgCounter.current}`;

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: "user", content: text },
        { id: assistantMsgId, role: "assistant", content: "", streaming: true },
      ]);
      setGenerating(true);

      abortRef.current = streamChat(
        text,
        conversationId,
        (chunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        (meta) => {
          setGenerating(false);
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m))
          );
          if (!conversationId) onConversationCreated(meta.conversation_id);
        },
        (detail) => {
          setGenerating(false);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: `⚠ ${detail}`, streaming: false }
                : m
            )
          );
          setError(detail);
        }
      );
    },
    [generating, conversationId, onConversationCreated]
  );

  // Pick up prompt forwarded from Dashboard AI Assistant widget
  useEffect(() => {
    if (!pendingChatPrompt || generating || conversationId) return;
    const prompt = pendingChatPrompt;
    const timer = setTimeout(() => {
      setPendingChatPrompt(null);
      handleSend(prompt);
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingChatPrompt, generating, conversationId, setPendingChatPrompt, handleSend]);

  const handleStop = () => {
    abortRef.current?.abort();
    setGenerating(false);
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
  };

  const handleDemoFallback = () => {
    if (!lastPrompt) return;
    const openTasks = tasks.filter((t) => t.status !== "done");
    const goals = memories.filter((m) => m.category === "goal");
    const demoResponse = [
      `### AGEIS Demonstration Response`,
      `> Backend stream was unreachable, so this response is generated locally from your workspace context.`,
      ``,
      `**Prompt:** ${lastPrompt}`,
      ``,
      `- **Open Tasks:** ${openTasks.length} (${openTasks.slice(0, 2).map((t) => t.title).join(", ") || "none"})`,
      `- **Active Goals:** ${goals.length} (${goals.map((g) => g.title).join(", ") || "none"})`,
      ``,
      `**Suggested Next Step:** Focus on your highest-priority task first, block 45 minutes on your Calendar, and track subtasks in the Tasks view.`,
    ].join("\n");

    msgCounter.current += 1;
    setError(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `demo-${msgCounter.current}`,
        role: "assistant",
        content: demoResponse,
        demo: true,
      },
    ]);
  };

  const copy = (t: string) => void navigator.clipboard.writeText(t);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto flex flex-col gap-5">
          {loading && (
            <div className="flex flex-col gap-3">
              {[1, 2].map((n) => (
                <div key={n} className="skeleton h-14 rounded-xl" />
              ))}
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="empty-state" style={{ paddingTop: 64 }}>
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center glow animate-float"
                style={{
                  background: "linear-gradient(135deg, rgba(168,85,247,0.28), rgba(139,92,246,0.16))",
                  border: "1px solid rgba(196,181,253,0.28)",
                }}
              >
                <Sparkles size={24} style={{ color: "#C4B5FD" }} />
              </div>
              <h3>How can AGEIS help you today?</h3>
              <p>
                Ask me anything — daily planning, goal decomposition, technical synthesis, or priority reviews.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4 w-full max-w-md">
                {[
                  "Help me plan my week",
                  "Break down a goal into tasks",
                  "Draft an executive summary",
                  "What should I prioritize next?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => handleSend(prompt)}
                    className="panel-secondary card-hover text-left px-3.5 py-3 text-xs"
                    style={{ color: "var(--text-secondary)", lineHeight: 1.45 }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 fade-in ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                  style={{
                    background: "rgba(168, 85, 247, 0.16)",
                    color: "#C4B5FD",
                    border: "1px solid rgba(196, 181, 253, 0.24)",
                  }}
                >
                  <Sparkles size={14} />
                </div>
              )}

              <div className="relative group max-w-[78%]">
                {msg.role === "user" ? (
                  <div className="px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bubble-user">
                    {msg.content}
                  </div>
                ) : (
                  <div
                    className="bubble-assistant"
                    style={{
                      padding: "12px 16px",
                      fontSize: "0.875rem",
                      whiteSpace: "normal",
                      overflowWrap: "break-word",
                    }}
                  >
                    <AssistantContent content={msg.content} streaming={msg.streaming} />
                  </div>
                )}

                {msg.role === "assistant" && !msg.streaming && msg.content && (
                  <button
                    onClick={() => copy(msg.content)}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg"
                    style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}
                    title="Copy message"
                  >
                    <Copy size={12} />
                  </button>
                )}
              </div>

              {msg.role === "user" && (
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold"
                  style={{
                    background: "var(--bg-panel)",
                    color: "#C4B5FD",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  U
                </div>
              )}
            </div>
          ))}

          {generating && (
            <div className="flex justify-center">
              <button onClick={handleStop} className="btn btn-ghost btn-sm">
                <Square size={12} />
                Stop generating
              </button>
            </div>
          )}

          {error && !generating && (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-xs" style={{ color: "var(--color-danger)" }}>
                {error}
              </p>
              {lastPrompt && (
                <button onClick={handleDemoFallback} className="btn btn-ghost btn-xs">
                  Generate frontend demonstration reply
                </button>
              )}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <ChatInput onSend={handleSend} disabled={generating} />
    </div>
  );
}
