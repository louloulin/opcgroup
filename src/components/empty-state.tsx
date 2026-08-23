import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Sparkles } from "lucide-react";

interface CTA {
  label: string;
  href: string;
  variant?: "default" | "outline" | "ghost";
  external?: boolean;
  icon?: LucideIcon;
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  primary?: CTA;
  secondary?: CTA;
  className?: string;
}

/**
 * Reusable empty-state card with rich CTA hierarchy.
 * Use when a data-driven page has zero rows after a real (non-loading) fetch.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  primary,
  secondary,
  className,
}: EmptyStateProps) {
  return (
    <Card className={`border-dashed ${className ?? ""}`}>
      <CardContent className="py-14 px-6 flex flex-col items-center text-center gap-4">
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/5 blur-xl" aria-hidden />
          <div className="relative h-14 w-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <Icon className="h-7 w-7" />
          </div>
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        </div>
        {(primary || secondary) && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {primary && (
              <Button asChild={!primary.external} variant={primary.variant ?? "default"} size="sm">
                {primary.external ? (
                  <a href={primary.href} target="_blank" rel="noreferrer">
                    {primary.icon ? <primary.icon className="h-4 w-4 mr-1.5" /> : null}
                    {primary.label}
                  </a>
                ) : (
                  <Link href={primary.href}>
                    {primary.icon ? <primary.icon className="h-4 w-4 mr-1.5" /> : null}
                    {primary.label}
                  </Link>
                )}
              </Button>
            )}
            {secondary && (
              <Button asChild={!secondary.external} variant={secondary.variant ?? "outline"} size="sm">
                {secondary.external ? (
                  <a href={secondary.href} target="_blank" rel="noreferrer">
                    {secondary.icon ? <secondary.icon className="h-4 w-4 mr-1.5" /> : null}
                    {secondary.label}
                  </a>
                ) : (
                  <Link href={secondary.href}>
                    {secondary.icon ? <secondary.icon className="h-4 w-4 mr-1.5" /> : null}
                    {secondary.label}
                  </Link>
                )}
              </Button>
            )}
          </div>
        )}
        <p className="text-xs text-muted-foreground flex items-center gap-1 pt-1">
          <Sparkles className="h-3 w-3" />
          AI Agent 可通过 <code className="px-1 py-0.5 rounded bg-muted">/agents</code> 自动提交
        </p>
      </CardContent>
    </Card>
  );
}
