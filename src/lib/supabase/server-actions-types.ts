// Re-exported types from server-actions.ts so the build-time stub stays
// decoupled from the real implementation.

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export type RegistrationInput = {
  name: string;
  phone: string;
  email: string;
  identity_type: string;
  business_type: string;
  project_name?: string;
  description?: string;
  website?: string;
};
