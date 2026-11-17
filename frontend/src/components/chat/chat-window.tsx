"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Components } from "react-markdown";
import {
  ConversationDetailResponse,
  getConversation,
  streamChat,
} from "@/lib/api-client";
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
}

/* ── Copy-code button for code blocks ─────────────────────── */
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
        borderRadius: 5,
        fontSize: 11,
        fontWeight: 600,
        border: "1px solid rgba(99,102,241,0.25)",
        background: copied ? "rgba(99,102,241,0.2)" : "rgba(30,32,48,0.85)",
        color: copied ? "var(--brand-400)" : "var(--text-muted)",
        cursor: "pointer",
        transition: "all 0.15s ease",
        letterSpacing: "0.03em",
      }}
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

/* ── ReactMarkdown component map ──────────────────────────── */
const markdownComponents: Components = {
  // Headings
  h1: ({ children }) => (
    <h1 style={{ fontSize: "1.35em", fontWeight: 700, margin: "1.1em 0 0.4em", color: "var(--text-primary)", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "0.3em" }}>
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 style={{ fontSize: "1.15em", fontWeight: 700, margin: "1em 0 0.35em", color: "var(--text-primary)", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "0.25em" }}>
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ fontSize: "1em", fontWeight: 700, margin: "0.9em 0 0.3em", color: "var(--text-primary)" }}>
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 style={{ fontSize: "0.95em", fontWeight: 600, margin: "0.8em 0 0.25em", color: "var(--text-primary)" }}>
      {children}
    </h4>
  ),

  // Paragraph
  p: ({ children }) => (
    <p style={{ margin: "0.55em 0", lineHeight: 1.75, color: "var(--text-primary)" }}>
      {children}
    </p>
  ),

  // Bold / italic
  strong: ({ children }) => (
    <strong style={{ fontWeight: 700, color: "var(--text-primary)" }}>{children}</strong>
  ),
  em: ({ children }) => (
    <em style={{ fontStyle: "italic", color: "var(--text-secondary)" }}>{children}</em>
  ),

  // Lists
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
    <li style={{ margin: "0.25em 0", lineHeight: 1.7 }}>{children}</li>
  ),

  // Blockquote
  blockquote: ({ children }) => (
    <blockquote style={{
      margin: "0.75em 0",
      paddingLeft: "1em",
      borderLeft: "3px solid rgba(99,102,241,0.5)",
      color: "var(--text-secondary)",
      fontStyle: "italic",
      background: "rgba(99,102,241,0.06)",
      borderRadius: "0 6px 6px 0",
      padding: "0.5em 1em",
    }}>
      {children}
    </blockquote>
  ),

  // Horizontal rule
  hr: () => (
    <hr style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "1em 0" }} />
  ),

  // Inline code
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  code: ({ className, children, ...props }: any) => {
    const isBlock = className?.startsWith("language-");
    if (isBlock) {
      // Block code: rendered via pre below — just return children as-is
      return <code className={className} {...props}>{children}</code>;
    }
    return (
      <code
        style={{
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontSize: "0.82em",
          padding: "2px 6px",
          borderRadius: 4,
          background: "rgba(99,102,241,0.12)",
          color: "var(--brand-400)",
          border: "1px solid rgba(99,102,241,0.18)",
        }}
      >
        {children}
      </code>
    );
  },

  // Fenced code block
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pre: ({ children, ...props }: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const codeEl = ((children as React.ReactElement)?.props ?? {}) as any;
    const rawCode = String(codeEl.children ?? "").replace(/\n$/, "");
    const lang = String(codeEl.className ?? "").replace("language-", "") || "code";

    return (
      <div style={{ position: "relative", margin: "0.75em 0" }}>
        {/* language label */}
        <div style={{
          position: "absolute",
          top: 8,
          left: 12,
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: "var(--text-muted)",
          textTransform: "uppercase",
          userSelect: "none",
        }}>
          {lang}
        </div>

        <CopyCodeButton code={rawCode} />

        <pre
          {...props}
          style={{
            margin: 0,
            padding: "2.4em 1em 1em",
            borderRadius: 8,
            background: "rgba(10,10,20,0.75)",
            border: "1px solid var(--border-subtle)",
            overflowX: "auto",
            fontSize: "0.82em",
            lineHeight: 1.65,
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          }}
        >
          {children}
        </pre>
      </div>
    );
  },

  // Links
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        color: "var(--brand-400)",
        textDecoration: "underline",
        textUnderlineOffset: 3,
        textDecorationColor: "rgba(99,102,241,0.4)",
      }}
    >
      {children}
    </a>
  ),

  // Tables (GFM)
  table: ({ children }) => (
    <div style={{ overflowX: "auto", margin: "0.75em 0" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "0.9em" }}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead style={{ background: "rgba(99,102,241,0.08)" }}>{children}</thead>
  ),
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => (
    <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>{children}</tr>
  ),
  th: ({ children }) => (
    <th style={{ padding: "7px 12px", textAlign: "left", fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td style={{ padding: "6px 12px", color: "var(--text-secondary)", verticalAlign: "top" }}>
      {children}
    </td>
  ),
};

/* ── Assistant bubble: Markdown renderer ──────────────────── */
function AssistantContent({ content, streaming }: { content: string; streaming?: boolean }) {
  if (!content) {
    if (!streaming) return null;
    return (
      <span className="flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "0ms" }} />
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "150ms" }} />
        <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "300ms" }} />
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

/* ── Main component ───────────────────────────────────────── */
export default function ChatWindow({ conversationId, onConversationCreated }: ChatWindowProps) {
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!conversationId) {
        if (mounted) setMessages([]);
        return;
      }
      if (mounted) { setLoading(true); setError(null); }
      try {
        const data: ConversationDetailResponse = await getConversation(conversationId);
        if (!mounted) return;
        setMessages(
          data.messages.filter((m) => m.role !== "system").map((m) => ({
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
    return () => { mounted = false; };
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const msgCounter = useRef(0);

  const handleSend = useCallback((text: string) => {
    if (generating) return;
    setError(null);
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
          prev.map((m) => m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m)
        );
      },
      (meta) => {
        setGenerating(false);
        setMessages((prev) => prev.map((m) => m.id === assistantMsgId ? { ...m, streaming: false } : m));
        if (!conversationId) onConversationCreated(meta.conversation_id);
      },
      (detail) => {
        setGenerating(false);
        setMessages((prev) => prev.map((m) =>
          m.id === assistantMsgId ? { ...m, content: "⚠ " + detail, streaming: false } : m
        ));
        setError(detail);
      }
    );
  }, [generating, conversationId, onConversationCreated]);

  const handleStop = () => {
    abortRef.current?.abort();
    setGenerating(false);
    setMessages((prev) => prev.map((m) => m.streaming ? { ...m, streaming: false } : m));
  };

  const copy = (t: string) => void navigator.clipboard.writeText(t);

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto flex flex-col gap-5">

          {loading && (
            <div className="flex flex-col gap-3">
              {[1, 2].map((n) => <div key={n} className="skeleton h-14 rounded-xl" />)}
            </div>
          )}

          {!loading && messages.length === 0 && (
            <div className="empty-state" style={{ paddingTop: 80 }}>
              <div className="text-5xl animate-float">✦</div>
              <h3>How can AGEIS help you?</h3>
              <p>Ask me anything — planning, strategy, tasks, decisions, or research.</p>
              <div className="grid grid-cols-2 gap-2 mt-4 w-full max-w-xs">
                {[
                  "Help me plan my week",
                  "Break down a goal into tasks",
                  "Draft an executive summary",
                  "What should I prioritize?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => handleSend(prompt)}
                    className="card card-hover text-left px-3 py-2.5 rounded-xl text-xs"
                    style={{ color: "var(--text-secondary)", lineHeight: 1.4 }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 fade-in ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "assistant" && (
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-sm font-bold"
                  style={{ background: "rgba(99,102,241,0.15)", color: "var(--brand-400)", border: "1px solid rgba(99,102,241,0.25)" }}
                >
                  ✦
                </div>
              )}

              <div className="relative group max-w-[72%]">
                {msg.role === "user" ? (
                  /* User: plain text, no Markdown */
                  <div className="px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bubble-user">
                    {msg.content}
                  </div>
                ) : (
                  /* Assistant: Markdown rendered */
                  <div
                    className="bubble-assistant"
                    style={{
                      padding: "12px 16px",
                      fontSize: "0.875rem",
                      /* reset whitespace so Markdown controls layout */
                      whiteSpace: "normal",
                      overflowWrap: "break-word",
                    }}
                  >
                    <AssistantContent content={msg.content} streaming={msg.streaming} />
                  </div>
                )}

                {/* Copy-whole-message button (assistant only, after streaming) */}
                {msg.role === "assistant" && !msg.streaming && msg.content && (
                  <button
                    onClick={() => copy(msg.content)}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded"
                    style={{ background: "var(--bg-overlay)", color: "var(--text-muted)" }}
                    title="Copy message"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75" />
                    </svg>
                  </button>
                )}
              </div>

              {msg.role === "user" && (
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold"
                  style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)", border: "1px solid var(--border-muted)" }}
                >
                  U
                </div>
              )}
            </div>
          ))}

          {/* Stop generating button */}
          {generating && (
            <div className="flex justify-center">
              <button onClick={handleStop} className="btn btn-ghost btn-sm flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm" style={{ background: "var(--text-secondary)" }} />
                Stop generating
              </button>
            </div>
          )}

          {error && !generating && (
            <p className="text-xs text-center" style={{ color: "var(--color-danger)" }}>{error}</p>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <ChatInput onSend={handleSend} disabled={generating} />
    </div>
  );
}
