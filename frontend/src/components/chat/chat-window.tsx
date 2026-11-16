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

  const handleSend = (text: string) => {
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
  };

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
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-sm font-bold"
                  style={{ background: "rgba(99,102,241,0.15)", color: "var(--brand-400)", border: "1px solid rgba(99,102,241,0.25)" }}>
                  ✦
                </div>
              )}

              <div className="relative group max-w-[72%]">
                <div className={`px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${msg.role === "user" ? "bubble-user" : "bubble-assistant"}`}>
                  {msg.content || (msg.streaming ? (
                    <span className="flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
                      <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--text-muted)", animationDelay: "300ms" }} />
                    </span>
                  ) : "")}
                </div>

                {msg.role === "assistant" && !msg.streaming && msg.content && (
                  <button
                    onClick={() => copy(msg.content)}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded"
                    style={{ background: "var(--bg-overlay)", color: "var(--text-muted)" }}
                    title="Copy"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 0 1-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 0 1 1.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 0 0-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 0 1-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H9.75" />
                    </svg>
                  </button>
                )}
              </div>

              {msg.role === "user" && (
                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold"
                  style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)", border: "1px solid var(--border-muted)" }}>
                  U
                </div>
              )}
            </div>
          ))}

          {/* Stop button */}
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
