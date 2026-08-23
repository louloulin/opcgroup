## ADDED Requirements

### Requirement: Errors are logged with scope and context

The system MUST provide a `logError(scope: string, err: unknown, ctx?: object)`
helper. Every API route MUST call it instead of swallowing errors with a bare
`catch {}`. The helper MUST emit a `console.error` prefixed with `[scope]` and
push a Sentry breadcrumb when `SENTRY_DSN` is configured.

#### Scenario: Bare catch{} is replaced
- **WHEN** a developer runs `grep -rn 'catch.*{[[:space:]]*}' src/app/api` 
- **THEN** the only matches are in `logError`'s own implementation and in try/catch wrappers that immediately call `logError`

#### Scenario: logError prefixes with scope
- **WHEN** `logError("chat-v2/resolve", new Error("model not found"))` is called
- **THEN** the console emits `[chat-v2/resolve] Error: model not found`

### Requirement: Sentry breadcrumbs are emitted when configured

When `process.env.SENTRY_DSN` is set, `logError` MUST push a Sentry
breadcrumb with category `opc.<scope>` and the error's stack trace.

#### Scenario: Sentry breadcrumb added
- **WHEN** `SENTRY_DSN` is configured and `logError("auth.profile", err)` runs
- **THEN** Sentry receives a breadcrumb `{category: "opc.auth.profile", level: "error", data: { stack }}`

#### Scenario: No Sentry call without DSN
- **WHEN** `SENTRY_DSN` is unset
- **THEN** `logError` MUST NOT throw and MUST NOT make any network call