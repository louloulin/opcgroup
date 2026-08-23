## ADDED Requirements

### Requirement: HarmonyOS WebView container
The system SHALL provide a minimal HarmonyOS ArkTS project that loads the static export as a WebView. The container SHALL support:
- Loading `index.html` from local assets
- Forward/back navigation
- Network access for API calls
- Splash screen display during initial load

#### Scenario: HAP build
- **WHEN** developer opens `harmonyos/` in DevEco Studio and builds
- **THEN** a valid `.hap` file is produced

#### Scenario: App loads OPC Group home page
- **WHEN** user installs and opens the HAP
- **THEN** the OPC Group home page renders with hero section, 4 entry cards, and AI data loop panel
- **THEN** API calls to the configured `NEXT_PUBLIC_API_BASE_URL` succeed

#### Scenario: Deep link navigation
- **WHEN** user taps a link in the WebView
- **THEN** the page navigates within the same WebView without opening external browser

### Requirement: Capacitor config for HarmonyOS
The Capacitor configuration SHALL include a `harmonyos` platform entry so `npx cap sync` recognizes it.

#### Scenario: Config includes harmonyos
- **WHEN** developer runs `npx cap ls`
- **THEN** the output includes `harmonyos` alongside `android` and `ios`
