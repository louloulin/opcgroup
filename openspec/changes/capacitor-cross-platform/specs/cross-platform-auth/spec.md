## ADDED Requirements

### Requirement: Dual auth mode
The system SHALL support two authentication modes selectable by platform:
- Web mode: Supabase `@supabase/ssr` cookie-based auth (existing behavior, unchanged)
- App mode: Supabase token-based auth using `createClient()` + `setSession()` with localStorage persistence

#### Scenario: Web auth unchanged
- **WHEN** user accesses the site via browser (Web mode, `NEXT_PUBLIC_APP_PLATFORM` unset or `"web"`)
- **THEN** Supabase client uses `createServerClient()` with cookie-based session
- **THEN** all existing auth flows (sign-up, sign-in, logout, session refresh) work identically

#### Scenario: App auth uses token
- **WHEN** `NEXT_PUBLIC_APP_PLATFORM=capacitor` is set
- **THEN** Supabase client uses `createClient()` without SSR cookie handling
- **THEN** after login, `access_token` and `refresh_token` are persisted to localStorage

#### Scenario: Token refresh on app
- **WHEN** `access_token` is expired in App mode
- **THEN** the system automatically uses `refresh_token` to obtain a new `access_token`
- **THEN** the new token is persisted to localStorage

### Requirement: Shared session source
Both Web and App auth modes SHALL authenticate against the same Supabase project and share the same user identity.

#### Scenario: Same user across platforms
- **WHEN** user signs up via Web
- **THEN** same credentials can sign in via App
- **THEN** user profile and data are identical across platforms
