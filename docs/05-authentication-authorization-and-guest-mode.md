# 05 — Authentication, Authorization & Guest Mode

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [04-postgresql-database-schema.md](file:///d:/Umpier/docs/04-postgresql-database-schema.md) · Next: [06-design-system-and-ui-ux.md](file:///d:/Umpier/docs/06-design-system-and-ui-ux.md)

## 1. Authentication Flows Supported

1. **Email + Password** (`Argon2id` password hashing via Spring Security).
2. **Google OAuth2 / OIDC Login** (Authorization Code + PKCE on Web/PWA & React Native; backend verifies Google ID Token signature against JWKS).
3. **Guest Mode (Zero-Friction Street Cricket)** — Score instantly with **no signup, no email, no internet required**.
4. **Forgot / Reset Password** — One-time random 256-bit token stored SHA-256 hashed in `password_reset_tokens` (30-min TTL, single use).
5. **User Profile Management** — Display name, avatar, preferred operating mode (`QUICK`/`PRO`/`ANALYTICS`), theme (`LIGHT`/`OUTDOOR`/`DARK`).

---

## 2. Token Strategy (Security Best Practice)

| Token | Storage (Web/PWA) | Storage (React Native) | TTL | Purpose |
|---|---|---|---|---|
| **Access JWT** (`RS256`) | Memory (Zustand) | Memory | `15 min` | Stateless API auth (`sub`, `roles`, `isGuest`) |
| **Refresh Token** (opaque random 256-bit) | `HttpOnly; Secure; SameSite=Lax` Cookie | `expo-secure-store` (Keychain/Keystore) | `30 days` | Rotated on every refresh; family reuse detection revokes all sessions on theft. |

### Refresh Rotation Flow
- Every `POST /api/v1/auth/refresh`:
  1. Hash incoming token (SHA-256) and look up in `refresh_tokens`.
  2. If already `revoked_at IS NOT NULL`, **reuse attack detected** → revoke entire `family_id`, return `401`.
  3. Mark old row revoked, issue new row in same `family_id`, return new Access JWT + rotated Refresh Token.
- Offline client rule: When offline, the client never logs the user out if the access JWT expires; it queues mutations locally and refreshes cleanly on reconnect.

---

## 3. Seamless Guest Mode → Full Account Upgrade

Guest mode is critical for casual & gully cricket:

1. **Offline-First Guest Start**:
   - On clicking **"Start Scoring as Guest"**, the client creates a local `guest_user_id` (UUIDv7) in IndexedDB/SQLite immediately — **works even with zero network**.
   - All teams, players, matches, and deliveries created offline reference that local `guest_user_id`.
2. **Optional Online Guest Sync** (e.g., to share a live link without creating an account):
   - Client calls `POST /api/v1/auth/guest` → Spring Boot inserts `users(is_guest=true, auth_provider='GUEST')` and issues standard JWT/refresh tokens.
3. **Zero-Data-Loss Account Upgrade**:
   - When a guest taps **"Save matches to an account"** (Email/Password or Google login):
   - Client sends `guestUserId` + upgrade credentials to `POST /api/v1/auth/upgrade-guest`.
   - Inside a **single Postgres transaction**, backend updates `users` (setting email, password/OAuth sub, `is_guest=false`) or merges ownership (`owner_user_id`, `match_permissions`, `scored_by_user_id`) into an existing account!
   - Every local match, stat, and share link remains intact.

---

## 4. Role-Based Access Control (RBAC) — Match & Tournament Permissions

| Action | Match Owner | Scorer | Co-Scorer | Team Manager | Tournament Admin | Spectator |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| View public/shared live score & scorecard | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Record deliveries & extras | ✅ | ✅ | ✅ (if lease held) | ❌ | ✅ | ❌ |
| Undo last ball / edit delivery | ✅ | ✅ | ✅ (if lease held) | ❌ | ✅ | ❌ |
| Pause / resume / declare / abandon match | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Change match rules (before start) | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Grant / revoke scorer permissions | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| Manage team roster & XI | ✅ | ❌ | ❌ | ✅ (own team) | ✅ | ❌ |
| Delete match / archive tournament | ✅ | ❌ | ❌ | ❌ | ✅ (tournament) | ❌ |
| View correction audit log | ✅ | ✅ | ✅ | ✅ | ✅ | Read-only flag only |

### Enforcement in Spring Boot
Implement a custom `MatchPermissionEvaluator` wired to `@PreAuthorize`:
```java
@PreAuthorize("@matchAuth.canScore(#matchId, authentication)")
@PostMapping("/matches/{matchId}/events/batch")
public ResponseEntity<BatchSyncResponse> syncEvents(...) { ... }
```
- **Spectators** access public matches via `GET /api/v1/public/matches/{shareCode}` (no auth required when `is_public = true`; rate-limited by IP).

---

## 5. Invite & Co-Scorer Handoff Flow
1. Match Owner generates a short-lived **Scorer Invite Code** (6 chars or QR code, 15-min TTL, single/multi-use).
2. Friend scans QR or enters code → granted `CO_SCORER` role in `match_permissions`.
3. Only **one device holds the Active Scorer Lease** at a time (see [19-offline-first-sync-and-conflict-resolution.md](file:///d:/Umpier/docs/19-offline-first-sync-and-conflict-resolution.md)) to prevent conflicting parallel ball inputs, with instant one-tap "Take Over Scoring" handoff.

---

## 6. Security Checklist
- [ ] Argon2id hashing (`memory=65536, iterations=3, parallelism=1`).
- [ ] Rate limit `/auth/login`, `/auth/register`, `/auth/forgot-password` (5–10 req/min/IP).
- [ ] Account lockout backoff after repeated failures without leaking whether email exists.
- [ ] Validate Google ID token `aud`, `iss`, `exp`, and `email_verified=true`.
- [ ] Never expose `password_hash`, `email`, or internal IDs on `/public/**` spectator endpoints.
- [ ] Support "Delete My Account" (anonymize user PII while keeping shared tournament match logs consistent!).

