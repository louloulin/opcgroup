## ADDED Requirements

### Requirement: chat_history enforces row-level security

The system MUST enable RLS on the `public.chat_history` table and restrict
SELECT and INSERT to the row owner (`user_id = auth.uid()`).

#### Scenario: User reads only own chat history
- **WHEN** user A (uid=`u1`) runs `select * from chat_history`
- **THEN** the response contains only rows where `user_id='u1'`

#### Scenario: User A cannot read user B's history
- **WHEN** user A queries `select * from chat_history where user_id='u2'`
- **THEN** the response is HTTP 200 with 0 rows (RLS denies)

#### Scenario: Service-role bypass works
- **WHEN** `getAdminClient().from('chat_history').select('*')` is called
- **THEN** the response contains all rows

### Requirement: chat_history writes require owner match

The system MUST reject INSERTs whose `user_id` does not equal `auth.uid()`.

#### Scenario: Spoofed user_id is rejected
- **WHEN** an authenticated user attempts to insert `{user_id: 'someone-else', content: 'x'}`
- **THEN** the response is HTTP 403 (RLS WITH CHECK violation) and zero rows are inserted

#### Scenario: Owner INSERT succeeds
- **WHEN** an authenticated user inserts `{user_id: auth.uid(), content: 'hi'}`
- **THEN** the response is HTTP 201 and the row is readable by the same user