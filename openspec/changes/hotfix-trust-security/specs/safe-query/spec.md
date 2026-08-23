## ADDED Requirements

### Requirement: Search inputs use escapeLike before ilike patterns

The system MUST call `escapeLike()` on every user-supplied value before
passing it as an `ilike` pattern. The function MUST neutralise `%`, `_`, and
`,` by prefixing them with `\`.

#### Scenario: escapeLike neutralises wildcards
- **WHEN** `escapeLike("50%_off,now")` is called
- **THEN** the return value is the string `"50\\%\\_off\\,now"`

### Requirement: Raw template-string `.or()` calls are forbidden

The system MUST NOT call `.or(\`...\${variable}...\`)`. Instead, callers MUST
either:
- use a per-column `.ilike("col", escapedPattern)` filter, OR
- use `supabase.textSearch("col", value)` for full-text search.

A custom ESLint rule MUST fail the build when a raw template-string `.or()` is
detected.

#### Scenario: Lint blocks raw `.or()` template
- **WHEN** a developer adds `.or(\`title.ilike.%${search}%\`)` to a route
- **THEN** `pnpm lint` exits non-zero with the message
  `no-raw-or-template: use .ilike(col, escapeLike(value)) instead`

#### Scenario: Search still matches literal substring
- **WHEN** `search = "OPC"` is sent to `/api/v1/marketplace/listings`
- **THEN** the response contains listings whose `title` literally contains `"OPC"`
- **AND** zero listings are returned for unrelated wildcards like `search = "%"`