"use client";

import { KeyboardEvent, useRef, useState } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export default function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = text.trim().length > 0 && !disabled;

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
    <div
      style={{
        padding: "14px 20px 16px",
        borderTop: "1px solid var(--border-subtle)",
        background: "rgba(23, 16, 39, 0.9)",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          maxWidth: 780,
          margin: "0 auto",
          display: "flex",
          alignItems: "flex-end",
          gap: 10,
          background: "var(--bg-card)",
          border: focused
            ? "1px solid rgba(168, 85, 247, 0.7)"
            : "1px solid var(--border-muted)",
          borderRadius: 16,
          padding: "10px 10px 10px 16px",
          transition: "border-color 0.2s ease, box-shadow 0.2s ease",
          boxShadow: focused
            ? "0 0 0 3px rgba(168, 85, 247, 0.16), 0 6px 20px rgba(8, 4, 18, 0.35)"
            : "0 4px 14px rgba(8, 4, 18, 0.24)",
        }}
      >
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          placeholder={disabled ? "AGEIS is responding…" : "Ask AGEIS anything…"}
          rows={1}
          style={{
            flex: 1,
            resize: "none",
            border: "none",
            outline: "none",
            background: "transparent",
            color: "var(--text-primary)",
            fontSize: "0.9rem",
            lineHeight: 1.6,
            fontFamily: "inherit",
            padding: "4px 0",
            maxHeight: 160,
            overflowY: "auto",
          }}
        />

        <button
          onClick={handleSend}
          disabled={!canSend}
          title={canSend ? "Send message (Enter)" : disabled ? "Generating…" : "Type a message"}
          className="btn btn-primary"
          style={{
            width: 38,
            height: 38,
            padding: 0,
            borderRadius: 11,
            opacity: canSend ? 1 : 0.4,
          }}
        >
          {disabled ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Send size={15} />
          )}
        </button>
      </div>

      <div
        style={{
          maxWidth: 780,
          margin: "8px auto 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          userSelect: "none",
        }}
      >
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
          <Kbd>↵</Kbd> Send
        </span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", opacity: 0.4 }}>·</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
          <Kbd>⇧ ↵</Kbd> New line
        </span>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "1px 5px",
        borderRadius: 4,
        fontSize: 10,
        fontFamily: "inherit",
        fontWeight: 600,
        background: "rgba(168, 85, 247, 0.12)",
        border: "1px solid rgba(196, 181, 253, 0.2)",
        color: "#C4B5FD",
        marginRight: 4,
        lineHeight: 1.5,
      }}
    >
      {children}
    </kbd>
  );
}
