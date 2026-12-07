"use client";

import { KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, MicOff, Paperclip, Plus, X } from "lucide-react";
import { extractReadableText } from "@/lib/library-db";
import { useToast } from "@/contexts/toast-context";

export interface ChatAttachment {
  id: string;
  name: string;
  sizeBytes: number;
  extractedText: string;
  mimeType?: string;
  dataBase64?: string;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
    reader.readAsDataURL(file);
  });
}

interface ChatInputProps {
  onSend: (message: string, attachments: ChatAttachment[]) => void;
  disabled?: boolean;
  variant?: "hero" | "docked";
  autoStartVoice?: boolean;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  onresult:
    | ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function ChatInput({
  onSend,
  disabled = false,
  variant = "hero",
  autoStartVoice = false,
}: ChatInputProps) {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [listening, setListening] = useState(false);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const canSend =
    (text.trim().length > 0 || attachments.length > 0) && !disabled;

  const handleSend = () => {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || disabled) return;
    onSend(trimmed || "Please analyze the attached file(s).", attachments);
    setText("");
    setAttachments([]);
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

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const parsed: ChatAttachment[] = [];
    for (const f of files) {
      if (f.size > MAX_ATTACHMENT_BYTES) {
        toast({
          title: "File too large",
          description: `${f.name} exceeds the 4 MB limit.`,
          variant: "error",
        });
        continue;
      }
      const extractedText = await extractReadableText(f);
      let dataBase64: string | undefined;
      if (f.name.toLowerCase().endsWith(".pdf") && !extractedText) {
        try {
          dataBase64 = await readFileAsBase64(f);
        } catch {
          // ignore read error; fallback to metadata
        }
      }
      parsed.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: f.name,
        sizeBytes: f.size,
        extractedText,
        mimeType:
          f.type ||
          (f.name.toLowerCase().endsWith(".pdf")
            ? "application/pdf"
            : undefined),
        dataBase64,
      });
    }
    setAttachments((prev) => [...prev, ...parsed]);
    e.target.value = "";
  };

  const toggleVoice = useCallback(() => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast({
        title: "Voice input unavailable",
        description:
          "Your browser does not support Speech Recognition; type your message instead.",
        variant: "info",
      });
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [listening, toast]);

  const voiceAutoTriggeredRef = useRef(false);
  useEffect(() => {
    if (!autoStartVoice || voiceAutoTriggeredRef.current) return;
    voiceAutoTriggeredRef.current = true;
    const t = setTimeout(() => {
      toggleVoice();
    }, 150);
    return () => clearTimeout(t);
  }, [autoStartVoice, toggleVoice]);

  const isHero = variant === "hero";

  return (
    <div
      className={isHero ? "w-full" : "w-full px-4 sm:px-6 pb-5 pt-2 shrink-0"}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.txt,.md,.csv,.json"
        onChange={(e) => void handleFilesSelected(e)}
        className="hidden"
      />

      <div
        className="w-full max-w-[740px] mx-auto transition-all"
        style={{
          background: "#FFFFFF",
          border: focused
            ? "1.5px solid #7C3AED"
            : "1px solid rgba(109, 40, 217, 0.22)",
          borderRadius: 20,
          padding: isHero ? "16px 16px 12px 20px" : "12px 14px 10px 18px",
          boxShadow: focused
            ? "0 12px 34px rgba(109, 40, 217, 0.14)"
            : "0 10px 30px rgba(109, 40, 217, 0.08)",
        }}
      >
        {/* Attached files */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium"
                style={{
                  background: "#F3EEFF",
                  color: "#5B21B6",
                  border: "1px solid rgba(124, 58, 237, 0.2)",
                }}
              >
                <Paperclip size={11} />
                <span className="max-w-[180px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) =>
                      prev.filter((a) => a.id !== att.id)
                    )
                  }
                  aria-label={`Remove ${att.name}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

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
          placeholder={disabled ? "NOVA is responding…" : "Ask Anything"}
          rows={isHero ? 2 : 1}
          style={{
            width: "100%",
            resize: "none",
            border: "none",
            outline: "none",
            background: "transparent",
            color: "var(--text-primary)",
            fontSize: "0.95rem",
            lineHeight: 1.55,
            fontFamily: "inherit",
            maxHeight: 160,
            overflowY: "auto",
          }}
        />

        {/* Bottom row: + and Mic on left, Purple ↑ circle on right */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              title="Attach files (PDF, DOCX, TXT, MD)"
              aria-label="Attach files"
              className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-[#F3EEFF]"
              style={{ color: "#3B3154" }}
            >
              <Plus size={18} />
            </button>

            <button
              type="button"
              onClick={toggleVoice}
              disabled={disabled}
              title={listening ? "Stop listening" : "Voice input"}
              aria-label="Voice input"
              className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-[#F3EEFF]"
              style={{
                background: listening ? "#EDE9FE" : "transparent",
                color: listening ? "#6D28D9" : "#3B3154",
              }}
            >
              {listening ? <MicOff size={16} /> : <Mic size={17} />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            aria-label="Send message"
            title={canSend ? "Send message (Enter)" : "Type a message"}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0"
            style={{
              background: canSend
                ? "linear-gradient(135deg, #6D28D9 0%, #7C3AED 100%)"
                : "#C4B5FD",
              color: "#FFFFFF",
              cursor: canSend ? "pointer" : "default",
              boxShadow: canSend
                ? "0 4px 12px rgba(109, 40, 217, 0.28)"
                : "none",
            }}
          >
            {disabled ? (
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <ArrowUp size={17} strokeWidth={2.4} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
