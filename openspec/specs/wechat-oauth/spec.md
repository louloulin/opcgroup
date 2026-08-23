## ADDED Requirements

### Requirement: WeChat OAuth creates a user with did:web

The system MUST implement WeChat Open Platform authorization-code OAuth at
`GET /api/auth/wechat/start` and `GET /api/auth/wechat/callback`. On
successful callback, a new `auth.users` row is created and a `user_identities`
row with `method='wechat'` and `did=did:web:<host>:users:<id>` is inserted.

#### Scenario: WeChat start redirects to provider
- **WHEN** an anonymous user visits `/api/auth/wechat/start`
- **THEN** the response is HTTP 302 redirecting to `https://open.weixin.qq.com/connect/oauth2/authorize` with `appid`, `redirect_uri`, `state`, `scope=snsapi_login`
- **AND** the `state` is stored in an httpOnly cookie

#### Scenario: WeChat callback exchanges code for token
- **WHEN** WeChat redirects back with `?code=...&state=...`
- **THEN** the server verifies `state` matches the cookie, calls `access_token` endpoint, fetches `/sns/userinfo`, creates a new `auth.users` row, and inserts a `user_identities` row with `method='wechat'`
- **AND** the response is HTTP 302 to `/profile?welcome=1` with a Supabase session cookie

#### Scenario: Missing appid returns 503
- **WHEN** `WECHAT_APPID` is unset in environment
- **THEN** `GET /api/auth/wechat/start` returns HTTP 503 with `{error: "WeChat OAuth not configured"}`

### Requirement: WeChat bound user has wechat method badge

The `/profile` Identity card MUST show `method='wechat'` rows with the badge
label "微信".

#### Scenario: Bound WeChat user sees badge
- **WHEN** a user bound via WeChat visits `/profile`
- **THEN** a row is shown with the badge "微信" and a DID starting with `did:web:`
- **AND** the row is marked `is_primary` if it is the user's only DID