"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Components } from "react-markdown";
import {
  BarChart3,
  CalendarPlus,
  Copy,
  History,
  Layers,
  Paperclip,
  Plus,
  Sparkles,
  Square,
  Wand2,
} from "lucide-react";
import {
  ConversationDetailResponse,
  getConversation,
  streamChat,
} from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import ChatInput, { type ChatAttachment } from "./chat-input";

interface ChatWindowProps {
  conversationId: string | null;
  onConversationCreated: (id: string) => void;
  onToggleHistory: () => void;
  onNewChat: () => void;
  historyOpen: boolean;
  autoStartVoice?: boolean;
}

interface LocalMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: string[];
  streaming?: boolean;
}

/** Strip legacy internal context blocks from historical user messages if present. */
function sanitizeMessageContent(content: string): string {
  const marker = "[User-Approved Memory Context]";
  if (!content.includes(marker)) return content;
  const userPromptIdx = content.indexOf("\n\nUser Prompt: ");
  if (userPromptIdx !== -1) {
    return content.slice(userPromptIdx + "\n\nUser Prompt: ".length);
  }
  return content
    .replace(/\[User-Approved Memory Context\][\s\S]*?(?=\n\n|$)/g, "")
    .trim();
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
        border: "1px solid rgba(124, 58, 237, 0.25)",
        background: copied ? "#7C3AED" : "#FFFFFF",
        color: copied ? "#FFFFFF" : "#5B21B6",
        cursor: "pointer",
      }}
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1
      style={{
        fontSize: "1.25em",
        fontWeight: 700,
        margin: "0.9em 0 0.4em",
        color: "var(--text-primary)",
        borderBottom: "1px solid var(--border-subtle)",
        paddingBottom: "0.3em",
      }}
    >
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2
      style={{
        fontSize: "1.12em",
        fontWeight: 700,
        margin: "0.85em 0 0.35em",
        color: "var(--text-primary)",
      }}
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3
      style={{
        fontSize: "1em",
        fontWeight: 700,
        margin: "0.75em 0 0.25em",
        color: "var(--text-primary)",
      }}
    >
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p
      style={{
        margin: "0.45em 0",
        lineHeight: 1.7,
        color: "var(--text-primary)",
      }}
    >
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong style={{ fontWeight: 700, color: "#1B1330" }}>{children}</strong>
  ),
  ul: ({ children }) => (
    <ul
      style={{ margin: "0.5em 0", paddingLeft: "1.4em", listStyleType: "disc" }}
    >
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol
      style={{
        margin: "0.5em 0",
        paddingLeft: "1.4em",
        listStyleType: "decimal",
      }}
    >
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
        borderLeft: "3px solid #7C3AED",
        color: "var(--text-secondary)",
        background: "#F7F4FF",
        borderRadius: "0 8px 8px 0",
        padding: "0.5em 1em",
      }}
    >
      {children}
    </blockquote>
  ),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  code: ({ className, children, ...props }: any) => {
    const isBlock = className?.startsWith("language-");
    if (isBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        style={{
          fontFamily: "var(--font-mono), monospace",
          fontSize: "0.84em",
          padding: "2px 6px",
          borderRadius: 5,
          background: "#F3EEFF",
          color: "#5B21B6",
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
    const lang =
      String(codeEl.className ?? "").replace("language-", "") || "code";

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
            color: "#6D28D9",
            textTransform: "uppercase",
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
            borderRadius: 12,
            background: "#F7F4FF",
            border: "1px solid var(--border-subtle)",
            overflowX: "auto",
            fontSize: "0.82em",
            lineHeight: 1.65,
            fontFamily: "var(--font-mono), monospace",
            color: "#1B1330",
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
      style={{ color: "#7C3AED", textDecoration: "underline" }}
    >
      {children}
    </a>
  ),
};

function AssistantContent({
  content,
  streaming,
}: {
  content: string;
  streaming?: boolean;
}) {
  if (!content) {
    if (!streaming) return null;
    return (
      <span className="flex items-center gap-1.5">
        <span
          className="w-1.5 h-1.5 rounded-full animate-bounce"
          style={{ background: "#7C3AED", animationDelay: "0ms" }}
        />
        <span
          className="w-1.5 h-1.5 rounded-full animate-bounce"
          style={{ background: "#8B5CF6", animationDelay: "150ms" }}
        />
        <span
          className="w-1.5 h-1.5 rounded-full animate-bounce"
          style={{ background: "#C4B5FD", animationDelay: "300ms" }}
        />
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

/** Iridescent pastel violet/lavender pearl orb matching the reference visual. */
function NovaGlowOrb() {
  return (
    <div
      className="relative flex items-center justify-center animate-float"
      style={{ width: 92, height: 92 }}
      aria-hidden="true"
    >
      {/* Outer soft lavender glow */}
      <div
        className="absolute inset-0 rounded-full blur-xl"
        style={{
          background:
            "radial-gradient(circle, rgba(139, 92, 246, 0.55) 0%, rgba(196, 181, 253, 0.25) 60%, transparent 100%)",
        }}
      />
      {/* Iridescent pearl sphere */}
      <div
        className="relative rounded-full"
        style={{
          width: 78,
          height: 78,
          background:
            "radial-gradient(circle at 64% 62%, rgba(254, 243, 199, 0.92) 0%, rgba(232, 121, 249, 0.72) 26%, rgba(139, 92, 246, 0.92) 60%, rgba(109, 40, 217, 0.96) 100%)",
          boxShadow:
            "inset 6px 6px 16px rgba(255, 255, 255, 0.58), inset -8px -10px 20px rgba(76, 29, 149, 0.45), 0 10px 28px rgba(124, 58, 237, 0.34)",
          border: "1px solid rgba(255, 255, 255, 0.55)",
        }}
      />
    </div>
  );
}

const QUICK_ACTIONS = [
  {
    label: "Create AI Flow",
    Icon: Wand2,
    prompt: "Help me design an automated daily AI flow for my top priorities.",
  },
  {
    label: "Build Automation",
    Icon: Layers,
    prompt: "Suggest a personal automation to organize my tasks and deadlines.",
  },
  {
    label: "Analyze Process",
    Icon: BarChart3,
    prompt: "Analyze my current task load and suggest how to optimize my day.",
  },
  {
    label: "Get AI Suggestion",
    Icon: Sparkles,
    prompt: "What should I focus on next based on my goals and tasks?",
  },
  {
    label: "AI Task Planner",
    Icon: CalendarPlus,
    prompt:
      "Break down my main goal into a step-by-step task plan for this week.",
  },
] as const;

export default function ChatWindow({
  conversationId,
  onConversationCreated,
  onToggleHistory,
  onNewChat,
  historyOpen,
  autoStartVoice = false,
}: ChatWindowProps) {
  const { user } = useAuth();
  const { pendingChatPrompt, setPendingChatPrompt, memories, profilePrefs } =
    useWorkspace();

  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Good Evening");

  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const msgCounter = useRef(0);
  const justCreatedConvIdRef = useRef<string | null>(null);

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 12) setGreeting("Good Morning");
      else if (hour < 17) setGreeting("Good Afternoon");
      else setGreeting("Good Evening");
    };
    const t = setTimeout(updateGreeting, 0);
    return () => clearTimeout(t);
  }, []);

  const userName =
    profilePrefs.displayName.trim() || user?.email?.split("@")[0] || "There";

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!conversationId) {
        if (mounted) setMessages([]);
        return;
      }
      if (justCreatedConvIdRef.current === conversationId) {
        justCreatedConvIdRef.current = null;
        return;
      }
      if (mounted) {
        setLoading(true);
        setError(null);
      }
      try {
        const data: ConversationDetailResponse =
          await getConversation(conversationId);
        if (!mounted) return;
        setMessages(
          data.messages
            .filter((m) => m.role !== "system")
            .map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              content:
                m.role === "user"
                  ? sanitizeMessageContent(m.content)
                  : m.content,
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
    (text: string, attachments: ChatAttachment[] = []) => {
      if (generating) return;
      setError(null);
      msgCounter.current += 1;
      const userMsgId = `u-${msgCounter.current}`;
      const assistantMsgId = `a-${msgCounter.current}`;

      setMessages((prev) => [
        ...prev,
        {
          id: userMsgId,
          role: "user",
          content: text,
          attachments: attachments.map((a) => a.name),
        },
        { id: assistantMsgId, role: "assistant", content: "", streaming: true },
      ]);
      setGenerating(true);

      const memoryContext = profilePrefs.useMemoryInChat
        ? memories
            .filter((m) => m.activeInContext)
            .slice(0, 8)
            .map((m) => `${m.title}: ${m.content}`)
        : [];

      const attachmentPayload = attachments.map((a) => ({
        name: a.name,
        content: a.extractedText ? a.extractedText.slice(0, 12000) : "",
        mime_type: a.mimeType,
        data_base64: a.dataBase64,
      }));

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
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, streaming: false } : m
            )
          );
          if (!conversationId) {
            justCreatedConvIdRef.current = meta.conversation_id;
            onConversationCreated(meta.conversation_id);
          }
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
        },
        {
          memoryContext,
          attachments: attachmentPayload,
        }
      );
    },
    [
      generating,
      conversationId,
      onConversationCreated,
      memories,
      profilePrefs.useMemoryInChat,
    ]
  );

  useEffect(() => {
    if (!pendingChatPrompt || generating) return;
    const prompt = pendingChatPrompt;
    const timer = setTimeout(() => {
      setPendingChatPrompt(null);
      handleSend(prompt, []);
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingChatPrompt, generating, setPendingChatPrompt, handleSend]);

  const handleStop = () => {
    abortRef.current?.abort();
    setGenerating(false);
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
  };

  const copy = (t: string) => void navigator.clipboard.writeText(t);
  const isEmptyHero = !loading && messages.length === 0;

  return (
    <div
      className="flex flex-col h-full relative"
      style={{
        background:
          "radial-gradient(ellipse 68% 58% at 54% 30%, rgba(167, 139, 250, 0.28) 0%, rgba(221, 214, 254, 0.22) 34%, rgba(248, 246, 255, 0.94) 72%, #FFFFFF 100%)",
      }}
    >
      {/* Top Canvas Header Bar: History button + Centered "AI Assistant" + New Chat */}
      <div className="flex items-center justify-between px-5 pt-5 pb-2 shrink-0">
        <button
          onClick={onToggleHistory}
          className="btn btn-ghost btn-xs rounded-full px-3 py-1.5"
          style={{
            background: historyOpen ? "#EDE9FE" : "rgba(255,255,255,0.85)",
            color: historyOpen ? "#5B21B6" : "var(--text-secondary)",
          }}
        >
          <History size={13} />
          <span>History</span>
        </button>

        <h1
          className="text-lg sm:text-xl font-semibold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          AI Assistant
        </h1>

        <button
          onClick={onNewChat}
          className="btn btn-ghost btn-xs rounded-full px-3 py-1.5"
          style={{ background: "rgba(255,255,255,0.85)" }}
        >
          <Plus size={13} />
          <span>New Chat</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 flex flex-col">
        {loading && (
          <div className="max-w-3xl w-full mx-auto py-8 flex flex-col gap-3">
            {[1, 2].map((n) => (
              <div key={n} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        )}

        {/* ── Hero Empty State matching the visual reference ──── */}
        {isEmptyHero && (
          <div className="flex-1 flex flex-col items-center justify-center py-6 max-w-[740px] w-full mx-auto fade-in">
            <div className="mb-5">
              <NovaGlowOrb />
            </div>

            <h2
              suppressHydrationWarning
              className="text-2xl sm:text-[32px] font-semibold tracking-tight text-center mb-2"
              style={{ color: "#1B1330" }}
            >
              {greeting}, {userName}
            </h2>
            <p
              className="text-sm sm:text-base font-medium text-center mb-1"
              style={{ color: "#2D2347" }}
            >
              Master your day with AI automation
            </p>
            <p
              className="text-xs text-center mb-8"
              style={{ color: "var(--text-secondary)" }}
            >
              Experience the next level of productivity. Let AI handle the
              busywork
            </p>

            {/* Centered Ask Anything Composer */}
            <ChatInput
              onSend={handleSend}
              disabled={generating}
              variant="hero"
              autoStartVoice={autoStartVoice}
            />

            {/* Quick Action Pill Row */}
            <div className="w-full mt-7">
              <div
                className="text-xs font-semibold mb-3"
                style={{ color: "#1B1330" }}
              >
                Quick Action
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {QUICK_ACTIONS.map(({ label, Icon, prompt }) => (
                  <button
                    key={label}
                    onClick={() => handleSend(prompt, [])}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-all hover:-translate-y-0.5"
                    style={{
                      background: "rgba(255, 255, 255, 0.92)",
                      border: "1px solid rgba(124, 58, 237, 0.14)",
                      color: "#2D2347",
                      boxShadow: "0 2px 10px rgba(109, 40, 217, 0.05)",
                    }}
                  >
                    <Icon size={13} style={{ color: "#5B21B6" }} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Active Conversation Thread ──────────────────────── */}
        {!loading && messages.length > 0 && (
          <div className="max-w-3xl w-full mx-auto py-5 flex flex-col gap-5">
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
                      background: "#EDE9FE",
                      color: "#7C3AED",
                    }}
                  >
                    <Sparkles size={14} />
                  </div>
                )}

                <div className="relative group max-w-[78%]">
                  {msg.role === "user" ? (
                    <div className="px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap bubble-user">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {msg.attachments.map((name) => (
                            <span
                              key={name}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium"
                              style={{ background: "rgba(255,255,255,0.2)" }}
                            >
                              <Paperclip size={10} />
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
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
                      <AssistantContent
                        content={msg.content}
                        streaming={msg.streaming}
                      />
                    </div>
                  )}

                  {msg.role === "assistant" &&
                    !msg.streaming &&
                    msg.content && (
                      <button
                        onClick={() => copy(msg.content)}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg"
                        style={{
                          background: "#F3EEFF",
                          color: "#6D28D9",
                        }}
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
                      background: "#EDE9FE",
                      color: "#5B21B6",
                    }}
                  >
                    {userName.slice(0, 1).toUpperCase()}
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
              <p
                className="text-xs text-center"
                style={{ color: "var(--color-danger)" }}
              >
                {error}
              </p>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Docked composer at bottom once conversation starts */}
      {!isEmptyHero && (
        <ChatInput onSend={handleSend} disabled={generating} variant="docked" />
      )}
    </div>
  );
}
