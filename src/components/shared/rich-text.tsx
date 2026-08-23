"use client";

import { cn } from "@/lib/utils";

/**
 * RichText — light Markdown renderer without external deps.
 *
 * Supports: **bold**, *italic*, `code`, # headings, - bullet lists,
 * > blockquotes, [links](url), paragraphs.
 *
 * Uses dangerouslySetInnerHTML — input MUST be sanitized server-side.
 * Accepts only content that has been processed through textNorm() in crawl.
 */

function renderMarkdown(text: string): string {
  let html = text
    // Escape HTML
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Code blocks first
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="bg-muted p-3 rounded-md text-xs overflow-x-auto my-2"><code>$2</code></pre>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="bg-muted px-1 py-0.5 rounded text-xs font-mono">$1</code>');

  // Headings
  html = html.replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-3 mb-1">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="text-lg font-semibold mt-4 mb-2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-2">$1</h1>');

  // Bold and italic
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-primary underline hover:no-underline" target="_blank" rel="noopener">$1</a>');

  // Blockquotes
  html = html.replace(/^> (.+)$/gm, '<blockquote class="border-l-2 border-primary/30 pl-3 my-2 text-muted-foreground">$1</blockquote>');

  // Bullet lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>');
  html = html.replace(/((?:<li[^>]*>.*?<\/li>\s*)+)/g, '<ul class="my-1 space-y-0.5">$1</ul>');

  // Paragraphs: split on double newlines
  const paragraphs = html.split(/\n\n+/);
  html = paragraphs.map(p => {
    const trimmed = p.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("<h") || trimmed.startsWith("<pre") || trimmed.startsWith("<ul") || trimmed.startsWith("<blockquote")) {
      return trimmed;
    }
    return `<p class="mb-2 leading-relaxed">${trimmed}</p>`;
  }).join("\n");

  // Single newlines → <br/>
  html = html.replace(/\n/g, "<br/>");

  return html;
}

interface RichTextProps {
  content: string;
  className?: string;
}

export function RichText({ content, className }: RichTextProps) {
  if (!content) return null;

  const html = renderMarkdown(content);

  return (
    <div
      className={cn("text-sm text-muted-foreground", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
