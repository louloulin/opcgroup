import { cn } from "@/lib/utils";

/**
 * OpenSpec change: ui-vitality-refresh (Phase 2 — skeleton 焕新)
 * 2026-06-27: 加 shimmer 渐变（1.6s 循环）+ 玻璃底色
 * 复用 globals.css 3533253 提交的 --animate-shimmer / .glass token
 * 0 JS 依赖，CSS-only 路径
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-md bg-muted/40 relative overflow-hidden",
        "before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
        "before:animate-[shimmer_1.6s_linear_infinite] dark:before:via-white/5",
        "motion-reduce:before:animate-none motion-reduce:bg-muted/60",
        className
      )}
      {...props}
    />
  );
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-xl border border-border/50 p-4 space-y-3 bg-card/60 backdrop-blur-sm">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      {lines > 3 && <Skeleton className="h-3 w-2/3" />}
    </div>
  );
}

export function CardGridSkeleton({ count = 6, columns = 3 }: { count?: number; columns?: 2 | 3 | 4 }) {
  return (
    <div className={cn(
      "grid gap-3",
      columns === 2 && "grid-cols-1 md:grid-cols-2",
      columns === 3 && "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
      columns === 4 && "grid-cols-2 md:grid-cols-4"
    )}>
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

/**
 * Animated empty state with subtle icon pulse.
 * OpenSpec change: ui-vitality-refresh (Phase 2 — empty-state 焕新)
 * 玻璃底 + icon hover 放大 110% + ease-motion
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  primary,
  secondary,
  className,
  ...rest
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  primary?: { label: string; href: string; external?: boolean };
  secondary?: { label: string; href: string; external?: boolean };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-border/60 bg-card/40 backdrop-blur-sm p-10 flex flex-col items-center text-center gap-3",
        className
      )}
      {...rest}
    >
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-primary/10 blur-xl motion-reduce:hidden" aria-hidden />
        <div className="relative h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center transition-transform duration-400 ease-(--ease-motion) hover:scale-110">
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <div className="space-y-1 max-w-sm">
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      {(primary || secondary) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {primary && (
            <a
              href={primary.href}
              {...(primary.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="inline-flex h-7 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/80 transition-colors"
            >
              {primary.label}
            </a>
          )}
          {secondary && (
            <a
              href={secondary.href}
              {...(secondary.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="inline-flex h-7 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              {secondary.label}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
