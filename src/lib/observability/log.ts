/**
 * Centralised error logging. Replaces bare `catch {}` blocks in API routes.
 *
 * Always emits a console.error prefixed with the scope. When SENTRY_DSN is set,
 * also pushes a breadcrumb so server-side errors surface in Sentry.
 */
type Breadcrumb = {
  category?: string;
  level?: "info" | "warning" | "error";
  data?: Record<string, unknown>;
};

declare global {
  // eslint-disable-next-line no-var
  var __OPC_SENTRY__: { addBreadcrumb?: (b: Breadcrumb) => void } | undefined;
}

export function logError(scope: string, err: unknown, ctx?: Record<string, unknown>): void {
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  // eslint-disable-next-line no-console
  console.error(`[${scope}]`, message, ctx ?? {}, stack ?? "");
  const sentry = globalThis.__OPC_SENTRY__;
  if (sentry?.addBreadcrumb) {
    sentry.addBreadcrumb({
      category: `opc.${scope}`,
      level: "error",
      data: { ...ctx, stack },
    });
  }
}