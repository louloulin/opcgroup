## ADDED Requirements

### Requirement: API base URL abstraction
The system SHALL provide a unified `apiFetch()` helper that resolves API paths to the correct base URL based on platform:
- Web mode: relative paths `/api/*` (same origin)
- App mode: absolute paths using `NEXT_PUBLIC_API_BASE_URL`

#### Scenario: Web mode uses relative paths
- **WHEN** `NEXT_PUBLIC_APP_PLATFORM` is `"web"` or unset
- **THEN** `apiFetch("/api/communities?count=1")` calls `fetch("/api/communities?count=1")`

#### Scenario: App mode uses absolute URLs
- **WHEN** `NEXT_PUBLIC_APP_PLATFORM` is `"capacitor"` and `NEXT_PUBLIC_API_BASE_URL` is `"https://opcquan.com"`
- **THEN** `apiFetch("/api/communities?count=1")` calls `fetch("https://opcquan.com/api/communities?count=1")`

### Requirement: Capacitor plugin optionality
The Capacitor plugin layer SHALL be loaded conditionally. If Capacitor is not available (Web mode), all plugin calls SHALL be no-ops instead of throwing errors.

#### Scenario: Splash screen plugin is optional
- **WHEN** running in Web mode (no Capacitor runtime)
- **THEN** calls to `SplashScreen.hide()` do not throw errors

#### Scenario: Status bar plugin is optional
- **WHEN** running in Web mode
- **THEN** calls to `StatusBar.setStyle()` do not throw errors

### Requirement: Existing fetch calls migrated
All existing `fetch()` calls in page components that call internal APIs SHALL be migrated to use `apiFetch()` to ensure correct routing on App platforms.

#### Scenario: HomePage stats fetch
- **WHEN** HomePage server component calls `apiFetch("/api/communities?count=1")`
- **THEN** in Web mode it resolves to the same origin
- **THEN** in App mode it resolves to `NEXT_PUBLIC_API_BASE_URL`
