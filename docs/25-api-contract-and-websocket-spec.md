# 25 — REST API Contract & WebSocket STOMP Specification

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [24-exports-pdf-excel-csv-notifications-and-replay.md](file:///d:/Umpier/docs/24-exports-pdf-excel-csv-notifications-and-replay.md) · Next: [26-testing-strategy-and-golden-cricket-scenarios.md](file:///d:/Umpier/docs/26-testing-strategy-and-golden-cricket-scenarios.md)

## 1. API Conventions

- **Base URL**: `/api/v1`
- **Content-Type**: `application/json` (except uploads `multipart/form-data` & exports `application/pdf`, `text/csv`, `.xlsx`)
- **Auth**: `Authorization: Bearer <access_jwt>` (except `/auth/**` public routes & `/public/**`)
- **Idempotency**: `Idempotency-Key: <uuidv7>` on mutating `POST` endpoints (`events/batch`, `matches`)
- **Pagination**: Cursor or page-based `?page=0&size=20&sort=matchDate,desc`
- **Error Format**: RFC 7807 `application/problem+json` with stable `errorCode`
- **OpenAPI Spec**: Live at `/v3/api-docs` & Swagger UI at `/swagger-ui.html` (auto-generates TS types!)

---

## 2. Authentication & Profile Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create account (email, password, displayName) → JWT + Refresh cookie |
| `POST` | `/auth/login` | Email/password login → JWT + Refresh cookie |
| `POST` | `/auth/google` | Verify Google ID Token → login/create account |
| `POST` | `/auth/guest` | Create online guest user session |
| `POST` | `/auth/upgrade-guest` | Upgrade guest account to Email/Google preserving all matches |
| `POST` | `/auth/refresh` | Rotate refresh token → new Access JWT |
| `POST` | `/auth/logout` | Revoke current refresh token family |
| `POST` | `/auth/forgot-password` | Queue reset email via `notification_outbox` |
| `POST` | `/auth/reset-password` | Verify reset token + set new Argon2id password |
| `GET` / `PATCH` | `/me` | Read/update user profile, default mode, theme, custom presets |
| `DELETE` | `/me` | Soft-delete/anonymize account PII |

---

## 3. Teams, Players & Media Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` / `POST` | `/teams` | List user's teams (search `?q=`) / Create team (accepts client UUIDv7) |
| `GET` / `PATCH` / `DELETE` | `/teams/{teamId}` | Read / Update / Archive team |
| `PUT` | `/teams/{teamId}/players` | Add/update squad players, jersey numbers, captain/VC |
| `POST` | `/teams/{teamId}/players/import` | Import players from previous match, another team, or CSV bulk list |
| `GET` / `POST` | `/players` | List/fuzzy search (`pg_trgm`) players / Create player |
| `GET` / `PATCH` | `/players/{playerId}` | Read profile + career summary / Update |
| `POST` | `/players/merge` | Merge duplicate player profiles atomically |
| `POST` | `/media` | Upload resized logo/avatar (`bytea` Postgres / S3 port) |
| `GET` | `/media/{mediaId}` | Stream asset with `ETag` + immutable cache headers |

---

## 4. Matches, Setup, Sync & Scoring Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` / `POST` | `/matches` | List matches (`?status=LIVE,COMPLETED&format=T20`) / Create match + rules |
| `GET` / `PATCH` / `DELETE` | `/matches/{matchId}` | Full match state + snapshot / Update pre-match config / Archive |
| `PUT` | `/matches/{matchId}/rules` | Update `match_rules.rules_json` (locked once `LIVE`) |
| `POST` | `/matches/{matchId}/toss` | Record toss winner & decision (`BAT` / `BOWL`) |
| `PUT` | `/matches/{matchId}/squads` | Set Playing XI, substitutes, captain, WK, batting order |
| `POST` | `/matches/{matchId}/innings/start` | Start innings with opening striker, non-striker, bowler |
| `POST` | `/matches/{matchId}/events/batch` | **Primary Sync Endpoint**: idempotent batch of deliveries, lifecycle events, & undo/corrections |
| `GET` | `/matches/{matchId}/events` | Full ordered event log (`?inningsId=...&includeVoided=false`) |
| `POST` | `/matches/{matchId}/undo` | Transactional undo last event + replay |
| `POST` | `/matches/{matchId}/deliveries/{deliveryId}/edit` | Retroactive edit + dry-run/apply replay + audit log |
| `GET` | `/matches/{matchId}/audit` | View immutable `correction_audit` trail |
| `POST` | `/matches/{matchId}/lease` | Acquire / heartbeat / takeover Active Scorer Lease |
| `POST` | `/matches/{matchId}/invite-scorer` | Generate short-lived co-scorer QR invite code |
| `POST` | `/matches/{matchId}/share` | Toggle `isPublic` & return `shareCode` + URL |
| `POST` | `/matches/{matchId}/dls-revision` | Apply manual or calculated rain target/overs revision |
| `POST` | `/matches/{matchId}/super-over` | Initialize next Super Over round |

### Sample `POST /matches/{matchId}/events/batch` Request & Response
```json
// Request
{
  "expectedVersion": 41,
  "leaseToken": "0193d5e0-...",
  "events": [
    {
      "clientEventId": "0193d5e1-0001-7000-8000-000000000001",
      "inningsId": "0193d59f-0000-7000-8000-000000000001",
      "type": "DELIVERY",
      "strikerId": "P001",
      "nonStrikerId": "P002",
      "bowlerId": "P011",
      "batRuns": 4,
      "isBoundaryFour": true,
      "isBoundarySix": false,
      "completedRuns": 0,
      "battersCrossed": false,
      "isOverthrow": false,
      "isDeadBall": false,
      "extras": [],
      "wicket": null,
      "recordedAt": "2026-12-19T06:10:02Z"
    }
  ]
}
```
```json
// Response (200 OK)
{
  "matchId": "0193d59e-...",
  "newStateVersion": 42,
  "acceptedClientEventIds": ["0193d5e1-0001-7000-8000-000000000001"],
  "duplicateClientEventIds": [],
  "canonicalSnapshot": {
    "inningsId": "0193d59f-...",
    "totalRuns": 146,
    "wicketsLost": 4,
    "legalBalls": 106,
    "oversDisplay": "17.4",
    "strikerId": "P001",
    "nonStrikerId": "P002",
    "currentBowlerId": "P011",
    "nextBallFreeHit": false,
    "crr": 8.26,
    "rrr": 15.0
  }
}
```

---

## 5. Scorecards, Analytics, Public Spectator & Export Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/matches/{matchId}/scorecard` | Complete batting, bowling, extras, FOW, partnerships, awards |
| `GET` | `/matches/{matchId}/analytics` | Manhattan, Worm, phase splits, wagon wheel, pitch map, momentum |
| `GET` | `/public/matches/{shareCode}` | Read-only live state (`?sinceVersion=42` → `304` if unchanged) |
| `GET` | `/public/matches/{shareCode}/scorecard` | Public read-only scorecard |
| `GET` | `/public/matches/{shareCode}/commentary` | Paginated public commentary feed |
| `GET` | `/stats/players/{playerId}` | Career batting/bowling/fielding stats (`?format=T20`) |
| `GET` | `/stats/teams/{teamId}` | Team analytics & recent form |
| `GET` | `/stats/matchup` | Batter vs Bowler (`?batterId=&bowlerId=`) |
| `GET` | `/stats/compare-players` | Side-by-side comparison (`?p1=&p2=`) |
| `GET` | `/matches/{matchId}/export/pdf` | Server-rendered scorecard PDF |
| `GET` | `/matches/{matchId}/export/xlsx` | Multi-sheet Excel workbook |
| `GET` | `/matches/{matchId}/export/csv` | Raw ball-by-ball CSV |
| `GET` | `/matches/{matchId}/export/json` | Portable offline match backup |
| `POST` | `/matches/import` | Restore match from backup JSON |

---

## 6. Tournament & Notification Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` / `POST` | `/tournaments` | List / Create tournament |
| `GET` / `PATCH` | `/tournaments/{id}` | Read details / Update config |
| `PUT` | `/tournaments/{id}/teams` | Add/seed teams & assign groups |
| `POST` | `/tournaments/{id}/fixtures/generate` | Auto-generate Round-Robin / Knockout / Group+KO fixtures |
| `GET` / `PATCH` | `/tournaments/{id}/fixtures` | List schedule / Edit date, venue, officials |
| `GET` | `/tournaments/{id}/standings` | Exact Points Table + NRR breakdown |
| `GET` | `/tournaments/{id}/leaderboards` | Orange Cap, Purple Cap, MVP, Most Sixes |
| `POST` | `/notifications/subscribe` | Register Web Push (VAPID) or FCM/APNs token |

---

## 7. WebSocket STOMP Contract

- **URL**: `wss://<host>/ws`
- **Heartbeat**: `[15000, 15000]` ms
- **Message Example** (`/topic/matches/cw-mi-8k4p`):
```json
{
  "type": "SCORE_UPDATE",
  "matchId": "0193d59e-...",
  "shareCode": "cw-mi-8k4p",
  "stateVersion": 42,
  "inningsNo": 2,
  "score": "146/4",
  "overs": "17.4",
  "crr": 8.26,
  "rrr": 15.0,
  "target": 181,
  "lastBall": { "label": "4", "kind": "FOUR", "text": "FOUR! Player A scores a boundary off Bowler X." },
  "status": "LIVE",
  "emittedAt": "2026-12-19T06:10:02.185Z"
}
```

---

## 8. Implementation Checklist
- [ ] Annotate all Spring controllers with OpenAPI 3 tags & example payloads.
- [ ] Automate `openapi.json` → `packages/api-client/src/generated.ts` in CI.
- [ ] Add contract tests checking `304 Not Modified`, RFC 7807 errors, and `Idempotency-Key` replay safety.

