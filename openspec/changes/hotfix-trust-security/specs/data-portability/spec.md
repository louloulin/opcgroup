## MODIFIED Requirements

### Requirement: HMAC signing uses real service-role key

The `GET /api/v1/me/export` and `POST /api/v1/me/import` endpoints MUST use the
real `SUPABASE_SERVICE_ROLE_KEY` as the HMAC key. The literal `"dev-secret"`
MUST NOT appear in source.

#### Scenario: Export refuses to start without env
- **WHEN** `GET /api/v1/me/export` is hit and `SUPABASE_SERVICE_ROLE_KEY` is unset
- **THEN** the response is HTTP 503 with `{error: "SUPABASE_SERVICE_ROLE_KEY required"}`
- **AND** no HMAC signature is computed

#### Scenario: Import refuses to verify without env
- **WHEN** `POST /api/v1/me/import` is hit with a multipart zip and `SUPABASE_SERVICE_ROLE_KEY` is unset
- **THEN** the response is HTTP 503 with `{error: "SUPABASE_SERVICE_ROLE_KEY required"}`
- **AND** the zip body is discarded

#### Scenario: Source has no "dev-secret"
- **WHEN** `grep -rn '"dev-secret"' src/app/api/v1/me` is run
- **THEN** the exit code is 1 (no matches)