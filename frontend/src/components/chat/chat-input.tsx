"use client";

import { KeyboardEvent, useRef, useState } from "react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export default function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  return (
    <div style={{ padding: "16px 20px", borderTop: "1px solid var(--border-subtle)", background: "var(--bg-surface)" }}>
      <div className="flex items-end gap-3 max-w-3xl mx-auto">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          disabled={disabled}
          placeholder={disabled ? "Generating response…" : "Message AGEIS… (Enter to send, Shift+Enter for newline)"}
          rows={1}
          className="flex-1 resize-none rounded-xl px-4 py-3 text-sm"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-muted)",
            color: "var(--text-primary)",
            outline: "none",
            transition: "border-color 0.2s",
            lineHeight: 1.5,
          }}
          onFocus={(e) => { e.target.style.borderColor = "var(--brand-500)"; }}
          onBlur={(e) => { e.target.style.borderColor = "var(--border-muted)"; }}
        />
        <button
          onClick={handleSend}
          disabled={disabled || !text.trim()}
          className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all"
          style={{
            background: disabled || !text.trim() ? "var(--bg-elevated)" : "var(--brand-500)",
            border: "1px solid",
            borderColor: disabled || !text.trim() ? "var(--border-muted)" : "var(--brand-500)",
            color: disabled || !text.trim() ? "var(--text-muted)" : "white",
            cursor: disabled || !text.trim() ? "not-allowed" : "pointer",
          }}
          title="Send message"
        >
          {disabled ? (
            <span className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "var(--text-muted)", borderTopColor: "transparent" }} />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
            </svg>
          )}
        </button>
      </div>
      <p className="text-center mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
        Enter to send · Shift+Enter for newline
      </p>
    </div>
  );
}
