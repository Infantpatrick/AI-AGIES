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

  /* ── Core handlers (behavior unchanged) ─────────────────── */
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

  /* ── Derived style values ────────────────────────────────── */
  const containerBorder = focused
    ? "1px solid rgba(99,102,241,0.65)"
    : "1px solid var(--border-muted)";

  const containerShadow = focused
    ? "0 0 0 3px rgba(99,102,241,0.12), 0 2px 12px rgba(0,0,0,0.25)"
    : "0 2px 8px rgba(0,0,0,0.18)";

  return (
    <div
      style={{
        padding: "14px 20px 16px",
        borderTop: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)",
        flexShrink: 0,
      }}
    >
      {/* ── Composer container ──────────────────────────────── */}
      <div
        style={{
          maxWidth: 768,
          margin: "0 auto",
          display: "flex",
          alignItems: "flex-end",
          gap: 10,
          background: "var(--bg-elevated)",
          border: containerBorder,
          borderRadius: 14,
          padding: "10px 10px 10px 16px",
          transition: "border-color 0.2s ease, box-shadow 0.2s ease",
          boxShadow: containerShadow,
          position: "relative",
        }}
      >
        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          placeholder={
            disabled
              ? "AGEIS is responding…"
              : "Ask AGEIS anything…"
          }
          rows={1}
          style={{
            flex: 1,
            resize: "none",
            border: "none",
            outline: "none",
            background: "transparent",
            color: "var(--text-primary)",
            fontSize: "0.9rem",
            lineHeight: 1.65,
            fontFamily: "inherit",
            padding: "2px 0",
            maxHeight: 160,
            overflowY: "auto",
            /* Placeholder colour via global CSS fallback; handled inline below */
          }}
        />

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          title={canSend ? "Send message (Enter)" : disabled ? "Generating…" : "Type a message"}
          style={{
            flexShrink: 0,
            width: 38,
            height: 38,
            borderRadius: 10,
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: canSend ? "pointer" : "default",
            transition: "background 0.18s ease, box-shadow 0.18s ease, transform 0.12s ease, opacity 0.18s ease",
            /* Active state colour */
            background: canSend
              ? "linear-gradient(135deg, var(--brand-500), rgba(139,92,246,0.9))"
              : "transparent",
            boxShadow: canSend ? "0 2px 10px rgba(99,102,241,0.35)" : "none",
            color: canSend ? "white" : "var(--text-muted)",
            opacity: disabled && !text.trim() ? 0.45 : 1,
          }}
          onMouseEnter={(e) => {
            if (!canSend) return;
            e.currentTarget.style.boxShadow = "0 4px 16px rgba(99,102,241,0.5)";
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseLeave={(e) => {
            if (!canSend) return;
            e.currentTarget.style.boxShadow = "0 2px 10px rgba(99,102,241,0.35)";
            e.currentTarget.style.transform = "translateY(0)";
          }}
          onMouseDown={(e) => {
            if (!canSend) return;
            e.currentTarget.style.transform = "translateY(0) scale(0.94)";
          }}
          onMouseUp={(e) => {
            if (!canSend) return;
            e.currentTarget.style.transform = "translateY(-1px) scale(1)";
          }}
        >
          {disabled ? (
            /* Spinner while generating */
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                border: "2px solid rgba(99,102,241,0.3)",
                borderTopColor: "var(--brand-400)",
                display: "inline-block",
                animation: "spin 0.75s linear infinite",
              }}
            />
          ) : (
            <Send
              size={16}
              style={{
                transform: "translateX(1px)",
                transition: "transform 0.15s ease",
              }}
            />
          )}
        </button>
      </div>

      {/* ── Keyboard hint ───────────────────────────────────── */}
      <div
        style={{
          maxWidth: 768,
          margin: "8px auto 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          userSelect: "none",
        }}
      >
        <span style={{ fontSize: 11, color: "var(--text-muted)", opacity: 0.7, letterSpacing: "0.01em" }}>
          <Kbd>↵</Kbd> Send
        </span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", opacity: 0.4 }}>·</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", opacity: 0.7, letterSpacing: "0.01em" }}>
          <Kbd>⇧ ↵</Kbd> New line
        </span>
      </div>
    </div>
  );
}

/* ── Tiny kbd badge helper ───────────────────────────────── */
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
        background: "rgba(99,102,241,0.08)",
        border: "1px solid rgba(99,102,241,0.18)",
        color: "var(--text-muted)",
        marginRight: 4,
        lineHeight: 1.5,
      }}
    >
      {children}
    </kbd>
  );
}
