/**
 * Boot-time environment validation.
 *
 * Production deployments MUST set the security-critical env vars below. In dev
 * we warn and fall back so contributors don't have to configure a full prod
 * environment just to run `next dev`.
 */

type EnvName =
  | "SUPABASE_SERVICE_ROLE_KEY"
  | "OPC_FINGERPRINT_SALT"
  | "CRON_SECRET"
  | "OPC_ADMIN_EMAILS";

const REQUIRED_IN_PROD: ReadonlySet<EnvName> = new Set([
  "SUPABASE_SERVICE_ROLE_KEY",
  "OPC_FINGERPRINT_SALT",
  "CRON_SECRET",
]);

function read(name: EnvName): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}

const warned = new Set<EnvName>();

function warn(name: EnvName): void {
  if (warned.has(name)) return;
  warned.add(name);
  // eslint-disable-next-line no-console
  console.warn(`[env] ${name} missing; using dev default (unsafe for production)`);
}

/**
 * Returns the value of `name` or undefined. In production, logs an error and
 * returns undefined if the value is missing; callers MUST handle that case
 * (typically by returning a 503).
 */
export function requireEnv(name: EnvName): string | undefined {
  const v = read(name);
  if (v) return v;
  if (REQUIRED_IN_PROD.has(name) && process.env.NODE_ENV === "production") {
    // eslint-disable-next-line no-console
    console.error(`[env] ${name} is required in production`);
  } else {
    warn(name);
  }
  return undefined;
}

/** True only in non-production environments. Used to gate dev fallbacks. */
export const isDev = process.env.NODE_ENV !== "production";

/**
 * Returns the value of `name` or a documented dev fallback. NEVER call this
 * for secrets that must never be empty in production.
 */
export function envWithFallback(name: EnvName, fallback: string): string {
  return read(name) ?? (isDev ? fallback : "");
}

export class MissingRequiredEnvError extends Error {
  constructor(public readonly envName: EnvName) {
    super(`${envName} is required in production`);
    this.name = "MissingRequiredEnvError";
  }
}

/**
 * Returns the value of `name` or throws MissingRequiredEnvError. In
 * `NODE_ENV=development`, falls back to a dev-only sentinel so local boot
 * still works; in production, throws.
 */
export function requireSecret(name: EnvName): string {
  const v = read(name);
  if (v) return v;
  if (isDev) {
    warn(name);
    return `dev-only-${name.toLowerCase()}`;
  }
  throw new MissingRequiredEnvError(name);
}