## MODIFIED Requirements

### Requirement: Users can export their own data

The system MUST provide `GET /api/v1/me/export` returning an
`application/zip` attachment. The manifest `schema` field MUST be
`opc-export/v2` for users that have at least one bound DID, and MUST remain
`opc-export/v1` for users without any bound DID. The zip MUST include
`user_identities.json` for `opc-export/v2` exports.

#### Scenario: Authenticated user without DIDs gets v1 export
- **WHEN** an authenticated user with no `user_identities` rows requests `GET /api/v1/me/export`
- **THEN** the response manifest `schema` is `opc-export/v1`
- **AND** the zip does NOT include `user_identities.json`

#### Scenario: Authenticated user with DIDs gets v2 export
- **WHEN** an authenticated user with at least one `user_identities` row requests `GET /api/v1/me/export`
- **THEN** the response manifest `schema` is `opc-export/v2`
- **AND** the zip includes `user_identities.json` with the user's rows

### Requirement: Users can import their own data

The system MUST provide `POST /api/v1/me/import` accepting a multipart
`file` field. The importer MUST accept both `opc-export/v1` and `opc-export/v2`
manifests. For v2 imports, the importer MUST upsert `user_identities` rows
filtered by `user_id` matching the calling user; rows with `did` already
present for another user MUST be skipped.

#### Scenario: v1 import still succeeds
- **WHEN** an authenticated user uploads a `opc-export/v1` zip
- **THEN** the importer processes the owned-content tables exactly as before
- **AND** no `user_identities.json` lookup is attempted

#### Scenario: v2 import restores DIDs
- **WHEN** an authenticated user uploads a `opc-export/v2` zip with `user_identities.json`
- **THEN** rows where `user_id = auth.uid()` are upserted
- **AND** rows for other users (cross-node) are skipped
- **AND** the response includes `user_identities` in the counts summary