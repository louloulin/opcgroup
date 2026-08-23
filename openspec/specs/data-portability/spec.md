# data-portability Specification

## Purpose

Define the OPC Group data portability contract so that any user (or any node) can
export, sign, transport, and re-import a user's owned content without depending on
the OPC Group platform remaining online. Also define the content-addressing
contract (CID + node_id) that allows rows from different nodes to be deduplicated
and routed.

## Requirements

### Requirement: Content rows expose a content_cid and node_id

Every row in a content-bearing table (`news`, `products`, `communities`,
`radar_issues`, `radar_items`, `venues`, `tools`, `marketplace_listings`,
`marketplace_reviews`, `community_notes`, `community_faqs`, `community_topics`,
`extracted_items`) MUST have a non-null `node_id` column defaulting to
`'opc-main'` and a `content_cid` column populated by a BEFORE INSERT OR UPDATE
trigger.

#### Scenario: Inserting a new content row computes its CID
- **WHEN** a row is inserted into `products` with `name='Foo'` and `description='Bar'`
- **THEN** the trigger computes `content_cid = opc_compute_content_cid('products', id, 'Foo', 'Bar', NULL, NULL)`
- **AND** the resulting CID is a stable multibase `'f'` prefixed lowercase hex string

#### Scenario: Updating only metadata does not change the CID
- **WHEN** an existing `news` row has `title='A'` and only the `category` column is updated
- **THEN** the new `content_cid` equals the old `content_cid`

#### Scenario: All existing rows backfill node_id
- **WHEN** the migration runs on a database that already contains rows
- **THEN** every content table's rows have `node_id = 'opc-main'`
- **AND** `content_cid` may remain NULL until the next UPDATE

### Requirement: Users can export their own data

The system MUST provide `GET /api/v1/me/export` returning an
`application/zip` attachment containing a `manifest.json`, a `signature.txt`,
a `profile.json`, and one JSON file per owned-content table
(`marketplace_listings`, `marketplace_reviews`, `marketplace_quotes`,
`community_notes`, `favorites`).

When the calling user has at least one bound DID in `user_identities`, the
export MUST use schema `opc-export/v2` and include `user_identities.json`.
Otherwise the export MUST use schema `opc-export/v1` (backward-compatible
with the Phase 0 implementation).

#### Scenario: Authenticated user downloads their zip
- **WHEN** an authenticated user requests `GET /api/v1/me/export`
- **THEN** the response is HTTP 200 with `Content-Type: application/zip`
- **AND** `Content-Disposition` includes `filename="opc-export-opc-main-<ISO>.zip"`
- **AND** `manifest.json` lists the contents, node_id, schema `opc-export/v1`, exported_at, counts

#### Scenario: Unauthenticated export request is rejected
- **WHEN** an unauthenticated request hits `GET /api/v1/me/export`
- **THEN** the response is HTTP 401 with `{ error: "Authentication required" }`

#### Scenario: Exported zip is HMAC-signed
- **WHEN** the zip is unzipped and `manifest.json` is re-hashed with
  `SUPABASE_SERVICE_ROLE_KEY` using HMAC-SHA256
- **THEN** the digest matches the value in `signature.txt`

#### Scenario: Export refuses to start without env
- **WHEN** `GET /api/v1/me/export` is hit and `SUPABASE_SERVICE_ROLE_KEY` is unset
- **THEN** the response is HTTP 503 with `{error: "SUPABASE_SERVICE_ROLE_KEY required"}`
- **AND** no HMAC signature is computed

#### Scenario: Source has no "dev-secret"
- **WHEN** `grep -rn '"dev-secret"' src/app/api/v1/me` is run
- **THEN** the exit code is 1 (no matches)

#### Scenario: v2 export when caller has a DID
- **WHEN** an authenticated user with at least one row in `user_identities` requests `GET /api/v1/me/export`
- **THEN** the response `X-Export-Schema` header is `opc-export/v2`
- **AND** the zip contains `user_identities.json`
- **AND** the `manifest.schema` field equals `opc-export/v2`

#### Scenario: v1 export when caller has no DID
- **WHEN** an authenticated user with zero rows in `user_identities` requests `GET /api/v1/me/export`
- **THEN** the response `X-Export-Schema` header is `opc-export/v1`
- **AND** the zip does NOT contain `user_identities.json`

### Requirement: Users can import their own data

The system MUST provide `POST /api/v1/me/import` accepting a multipart
`file` field whose content is a previously-exported zip. The endpoint MUST
verify the HMAC signature, parse the manifest, and upsert owned rows.

#### Scenario: Valid import restores rows
- **WHEN** an authenticated user uploads a zip with valid HMAC signature and schema `opc-export/v1`
- **THEN** rows in `marketplace_listings` where `author_id = user.id` are upserted
- **AND** the response JSON lists per-table counts and the number of skipped (non-owned) rows

#### Scenario: Tampered zip is rejected
- **WHEN** the manifest or signature has been modified so the HMAC mismatch
- **THEN** the response is HTTP 401 with `{ error: "Signature mismatch" }`
- **AND** no rows are written

#### Scenario: Rows not owned by the importing user are skipped
- **WHEN** an imported `marketplace_reviews.json` contains a row with `reviewer_id != auth.user.id`
- **THEN** that row is filtered out before upsert
- **AND** the response's `skipped` counter is incremented

#### Scenario: Import refuses to verify without env
- **WHEN** `POST /api/v1/me/import` is hit with a multipart zip and `SUPABASE_SERVICE_ROLE_KEY` is unset
- **THEN** the response is HTTP 503 with `{error: "SUPABASE_SERVICE_ROLE_KEY required"}`
- **AND** the zip body is discarded

#### Scenario: v1 zip still imports
- **WHEN** an authenticated user uploads a zip with valid HMAC signature and schema `opc-export/v1`
- **THEN** the import succeeds without error
- **AND** no `user_identities` rows are touched (the file is absent)

#### Scenario: v2 import scopes DID rows to the importing user
- **WHEN** an authenticated user uploads a v2 zip whose `user_identities.json` contains rows with arbitrary `user_id` values
- **THEN** every imported row's `user_id` is rewritten to the calling `auth.uid()` before upsert
- **AND** the response `counts.user_identities` reflects the number of rows written

### Requirement: Profile page exposes export / import controls

`/profile` MUST render a `DataPortabilityPanel` with an "Export my data" button
and an "Import zip" button. Successful imports MUST display per-table counts.

#### Scenario: User exports from profile
- **WHEN** the user clicks "导出我的数据" on `/profile`
- **THEN** the browser starts downloading a zip whose filename matches the export endpoint's Content-Disposition

#### Scenario: User imports from profile
- **WHEN** the user selects a zip file via the "导入 zip" button
- **THEN** the panel displays the per-table counts and skipped count on success

### Requirement: Fingerprint can be user-scoped

`getFingerprint(headers, userId?)` MUST return a hash derived from
`userId` (salted with `OPC_FINGERPRINT_SALT`) when `userId` is provided,
and MUST fall back to the IP+UA+language hash when `userId` is null.

#### Scenario: Logged-in user gets a stable fingerprint across devices
- **WHEN** the same `userId` is provided from two different `Headers` (different IPs / UAs)
- **THEN** `getFingerprint` returns the same hash on both calls

#### Scenario: Anonymous visitor gets IP+UA fingerprint
- **WHEN** `userId` is null
- **THEN** the hash is `sha256(${ip}|${ua}|${lang})` as in the pre-Phase 0 behavior