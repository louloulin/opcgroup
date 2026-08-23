/**
 * Append-only audit trail writer.
 *
 * Callers invoke `recordAudit(...)` from privileged mutation paths. The row is
 * inserted via the service-role Supabase client (RLS denies end-user INSERT on
 * audit_log).
 */
import { getAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/auth/guard";
import { logError } from "@/lib/observability/log";

export type AuditSubjectKind = "user" | "agent" | "system";

export type AuditPayload = {
  subjectKind: AuditSubjectKind;
  subjectId: string;
  action: string;
  targetKind?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  req?: Request;
};

export async function recordAudit(payload: AuditPayload): Promise<void> {
  const admin = getAdminClient();
  if (!admin) {
    logError("audit/record", new Error("admin client unavailable"), payload);
    return;
  }
  const ip = payload.req ? clientIp(payload.req) : null;
  const ua = payload.req?.headers.get("user-agent") ?? null;
  const { error } = await admin.from("opc_audit_log" as never).insert({
    subject_kind: payload.subjectKind,
    subject_id: payload.subjectId,
    action: payload.action,
    target_kind: payload.targetKind ?? null,
    target_id: payload.targetId ?? null,
    metadata: payload.metadata ?? {},
    ip,
    user_agent: ua,
  });
  if (error) {
    logError("audit/insert", error, payload);
  }
}