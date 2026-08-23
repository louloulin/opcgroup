## ADDED Requirements

### Requirement: Security-critical env vars are required at boot

The system MUST throw at boot when `SUPABASE_SERVICE_ROLE_KEY`,
`OPC_FINGERPRINT_SALT`, or `CRON_SECRET` is unset and `NODE_ENV === 'production'`.
In `NODE_ENV='development'`, the system MUST warn but fall back to documented
dev defaults.

#### Scenario: Production boot fails on missing SUPABASE_SERVICE_ROLE_KEY
- **WHEN** `next start` is invoked with `NODE_ENV=production` and `SUPABASE_SERVICE_ROLE_KEY` is unset
- **THEN** the process exits non-zero with `[env] SUPABASE_SERVICE_ROLE_KEY is required in production`

#### Scenario: Dev boot warns on missing salt
- **WHEN** `next dev` is invoked with `OPC_FINGERPRINT_SALT` unset
- **THEN** the console emits `[env] OPC_FINGERPRINT_SALT missing; using dev default` and the process continues

### Requirement: HMAC signing no longer accepts dev fallback

The system MUST refuse to sign or verify a data portability zip without a
real `SUPABASE_SERVICE_ROLE_KEY`. The literal `"dev-secret"` MUST NOT appear
in source.

#### Scenario: /api/v1/me/export without env returns 503
- **WHEN** `GET /api/v1/me/export` is hit and `SUPABASE_SERVICE_ROLE_KEY` is unset in production
- **THEN** the response is HTTP 503 with `{error: "SUPABASE_SERVICE_ROLE_KEY required"}`
- **AND** no HMAC is computed

#### Scenario: Source code does not contain the literal "dev-secret"
- **WHEN** `grep -r '"dev-secret"' src/` is run
- **THEN** the exit code is 1 (no matches)