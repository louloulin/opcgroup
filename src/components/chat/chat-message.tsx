"use client";

import { Bot, User, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  role: "user" | "assistant";
  text: string;
  model?: string;
  provider?: string;
  streaming?: boolean;
}

export function ChatMessage({ role, text, model, provider, streaming }: ChatMessageProps) {
  const isUser = role === "user";
  return (
    <div className={cn(
      "flex gap-3 animate-in slide-in-from-bottom-2 fade-in duration-300",
      isUser ? "justify-end" : "justify-start"
    )}>
      {!isUser && (
        <div className="shrink-0 h-8 w-8 rounded-full bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center shadow-md">
          <Bot className="h-4 w-4 text-white" />
        </div>
      )}
      <div className={cn("max-w-[80%] flex flex-col gap-1", isUser && "items-end")}>
        <div className={cn(
          "rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words leading-relaxed shadow-sm",
          isUser
            ? "bg-gradient-to-br from-primary to-violet-500 text-primary-foreground rounded-tr-md"
            : "bg-card border rounded-tl-md"
        )}>
          {text || (streaming ? (
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
            </span>
          ) : "")}
        </div>
        {!isUser && (model || provider) && (
          <div className="text-[10px] text-muted-foreground flex items-center gap-1 px-1">
            <Sparkles className="h-2.5 w-2.5" />
            <span>{provider}</span>
            {model && <span>·</span>}
            {model && <code className="font-mono">{model}</code>}
          </div>
        )}
      </div>
      {isUser && (
        <div className="shrink-0 h-8 w-8 rounded-full bg-muted flex items-center justify-center">
          <User className="h-4 w-4 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
