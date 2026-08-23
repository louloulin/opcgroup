## ADDED Requirements

### Requirement: Dual build modes
The system SHALL support two independent build modes:
- `pnpm dev` / `pnpm build`: existing SSR mode for Web deployment, unchanged
- `pnpm build:app`: static export mode for Capacitor app builds

#### Scenario: Web build unaffected
- **WHEN** developer runs `pnpm build`
- **THEN** Next.js produces a standard SSR build identical to before the change

#### Scenario: App build produces static export
- **WHEN** developer runs `pnpm build:app`
- **THEN** Next.js produces `out/` directory with complete static HTML/JS/CSS files
- **THEN** `npx cap sync` succeeds without errors

### Requirement: Capacitor dependency isolation
Capacitor dependencies SHALL NOT affect the Web SSR build or increase the Web bundle size. They SHALL only be loaded in the static export + Capacitor context.

#### Scenario: Web build excludes Capacitor
- **WHEN** developer runs `pnpm build` (Web mode)
- **THEN** Capacitor packages are not included in the final bundle

### Requirement: Environment-driven platform detection
The system SHALL detect the target platform via `NEXT_PUBLIC_APP_PLATFORM` environment variable:
- `"web"` or unset: Web SSR mode (default)
- `"capacitor"`: Capacitor static export mode

#### Scenario: Platform detection
- **WHEN** `NEXT_PUBLIC_APP_PLATFORM=capacitor` is set
- **THEN** `next.config.ts` uses `output: "export"`
- **WHEN** `NEXT_PUBLIC_APP_PLATFORM` is unset
- **THEN** `next.config.ts` uses default SSR configuration
