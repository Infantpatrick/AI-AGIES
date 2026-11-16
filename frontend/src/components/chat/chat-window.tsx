"use client";

import { useEffect, useRef, useState } from "react";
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

function messageKey(m: LocalMessage): string {
  return m.id;
}

export default function ChatWindow({
  conversationId,
  onConversationCreated,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load conversation history when conversationId changes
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
    return () => { mounted = false; };
  }, [conversationId]);

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (text: string) => {
    if (generating) return;
    setError(null);

    // Optimistically add user message
    const userMsgId = `local-user-${Date.now()}`;
    const assistantMsgId = `local-assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: text },
      { id: assistantMsgId, role: "assistant", content: "", streaming: true },
    ]);
    setGenerating(true);

    abortRef.current = streamChat(
      text,
      conversationId,
      // onToken
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: m.content + chunk }
              : m
          )
        );
      },
      // onDone
      (meta) => {
        setGenerating(false);
        // Mark assistant message as no longer streaming
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, streaming: false } : m
          )
        );
        // Notify parent if a new conversation was created
        if (!conversationId) {
          onConversationCreated(meta.conversation_id);
        }
      },
      // onError
      (detail) => {
        setGenerating(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: "⚠ " + detail, streaming: false }
              : m
          )
        );
        setError(detail);
      }
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setGenerating(false);
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
  };

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
  };

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden">
      {/* Message thread */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
        {loading && (
          <div className="text-sm text-muted text-center py-8">Loading…</div>
        )}

        {!loading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-16">
            <div className="text-4xl">✦</div>
            <h3 className="text-lg font-semibold text-foreground">
              How can AGEIS help you?
            </h3>
            <p className="text-sm text-muted max-w-xs">
              Ask me anything — planning, tasks, decisions, research, or just a quick question.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={messageKey(msg)}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0 mt-0.5 text-sm">
                ✦
              </div>
            )}

            <div
              className={`group relative max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-primary/15 text-foreground rounded-br-sm"
                  : "bg-surface border border-border/40 text-foreground rounded-bl-sm"
              }`}
            >
              {msg.content || (msg.streaming ? <span className="animate-pulse text-muted">Thinking…</span> : "")}

              {/* Copy button for assistant messages */}
              {msg.role === "assistant" && !msg.streaming && msg.content && (
                <button
                  onClick={() => copyToClipboard(msg.content)}
                  title="Copy response"
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-foreground text-xs"
                >
                  ⎘
                </button>
              )}
            </div>

            {msg.role === "user" && (
              <div className="w-7 h-7 rounded-full bg-surface border border-border/40 flex items-center justify-center flex-shrink-0 mt-0.5 text-xs text-muted">
                U
              </div>
            )}
          </div>
        ))}

        {/* Stop button while streaming */}
        {generating && (
          <div className="flex justify-center">
            <button
              onClick={handleStop}
              className="text-xs px-3 py-1.5 rounded-full border border-border/40 text-muted hover:text-foreground hover:border-border transition-colors"
            >
              ⏹ Stop generating
            </button>
          </div>
        )}

        {error && !generating && (
          <p className="text-xs text-red-400 text-center">{error}</p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <ChatInput onSend={handleSend} disabled={generating} />
    </div>
  );
}
