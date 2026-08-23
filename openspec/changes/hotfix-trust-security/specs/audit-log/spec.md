## ADDED Requirements

### Requirement: Audit log records privileged mutations

The system MUST persist an `audit_log` row for every privileged mutation:
admin enable / disable, agent chat / delegate, marketplace / community create,
data portability export / import. Each row MUST capture
`(occurred_at, subject_kind, subject_id, action, target_kind, target_id,
metadata, ip, user_agent)`.

#### Scenario: Admin enabling an agent writes an audit row
- **WHEN** an authenticated admin calls `POST /api/admin/agent/enable`
- **THEN** an `audit_log` row exists with `subject_kind='user'`, `action='admin.agent_enable'`, and `target_id=<agent_id>`

#### Scenario: Anonymous agent chat does NOT write an audit row
- **WHEN** an unauthenticated request reaches `/api/agents/<id>/chat`
- **THEN** the system returns HTTP 401 and writes ZERO `audit_log` rows

### Requirement: Audit log is read-only via service-role

The system MUST disable end-user SELECT on `audit_log`; only the Supabase
service-role key can read it. End-user mutations are forbidden.

#### Scenario: End-user SELECT on audit_log returns 0 rows
- **WHEN** an authenticated non-admin user runs `select * from audit_log` via the JS client
- **THEN** the response is HTTP 200 with an empty array (RLS denies)

#### Scenario: Service-role SELECT returns full history
- **WHEN** `getAdminClient().from('audit_log').select('*')` is called
- **THEN** the response includes all rows

### Requirement: Audit entries have subject_kind polymorphism

`audit_log.subject_kind` MUST be `user | agent | system`. The same table MUST
cover actions performed by human users, by agents (in v2), and by cron / system
processes.

#### Scenario: Cron job records subject_kind='system'
- **WHEN** `/api/cron/sync` is invoked via `CRON_SECRET`
- **THEN** the resulting audit row has `subject_kind='system'`, `subject_id='cron/sync'`, `action='cron.sync'`