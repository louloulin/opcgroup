"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Square, Paperclip, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hapticsSelection, hapticsImpact } from "@/lib/capacitor/bridge";

interface ChatInputProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  streaming?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * ChatInput — ChatGPT-style auto-growing input with send button.
 *
 * - Auto-resizes textarea up to 4 lines
 * - Cmd/Ctrl + Enter to submit
 * - Shift + Enter for newline
 * - Native haptics on tap (when in Capacitor mode)
 */
export function ChatInput({
  value,
  onChange,
  onSubmit,
  onStop,
  streaming = false,
  disabled = false,
  placeholder = "问 OPC Chat Agent 一个问题…",
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);

  // Auto-grow textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, [value]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (!streaming && value.trim()) onSubmit();
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!streaming && value.trim()) onSubmit();
    }
  }

  function handleSend() {
    if (!value.trim() || streaming) return;
    hapticsImpact("light");
    onSubmit();
  }

  return (
    <div className={cn(
      "flex items-end gap-2 p-3 rounded-2xl border bg-background transition-all",
      focused ? "border-primary/40 shadow-lg shadow-primary/10" : "border-border"
    )}>
      <button
        type="button"
        className="shrink-0 h-9 w-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
        aria-label="附加文件"
        disabled={disabled}
      >
        <Paperclip className="h-4 w-4" />
      </button>

      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => { setFocused(true); hapticsSelection(); }}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className={cn(
          "flex-1 resize-none bg-transparent text-sm leading-relaxed",
          "placeholder:text-muted-foreground/70",
          "focus:outline-none disabled:opacity-50",
          "max-h-[120px] min-h-[24px] py-1.5"
        )}
      />

      <button
        type="button"
        className="shrink-0 h-9 w-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
        aria-label="语音输入"
        disabled={disabled}
      >
        <Mic className="h-4 w-4" />
      </button>

      {streaming && onStop ? (
        <Button
          type="button"
          variant="destructive"
          size="icon"
          onClick={onStop}
          className="shrink-0 h-9 w-9 rounded-full"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          onClick={handleSend}
          disabled={disabled || !value.trim()}
          className={cn(
            "shrink-0 h-9 w-9 rounded-full transition-all",
            value.trim() && "bg-gradient-to-br from-primary to-violet-500 hover:shadow-lg hover:shadow-primary/30"
          )}
        >
          <Send className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
