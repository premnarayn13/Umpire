# 27 — DevOps, Security, Deployment & 6-Phase Roadmap

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [26-testing-strategy-and-golden-cricket-scenarios.md](file:///d:/Umpier/docs/26-testing-strategy-and-golden-cricket-scenarios.md)

## 1. Local Development Setup (`infra/docker/docker-compose.yml`)

Single command to spin up **PostgreSQL 16** (plus optional Mailpit for testing password-reset emails locally):
```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: umpier
      POSTGRES_USER: umpier
      POSTGRES_PASSWORD: umpier_dev_password
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U umpier"]
      interval: 5s
      retries: 5
  mailpit:
    image: axllent/mailpit:latest
    ports: ["1025:1025", "8025:8025"]
volumes:
  pgdata:
```
Dev startup workflow:
1. `docker compose -f infra/docker/docker-compose.yml up -d`
2. `./gradlew bootRun --args='--spring.profiles.active=local'` (Flyway runs automatically!)
3. `pnpm dev --filter @umpier/web-pwa` (Mobile Web + Windows PWA live hot reload)
4. `pnpm dev --filter @umpier/mobile-rn` (Expo Go / simulator)

---

## 2. Production Deployment Topology (Cost-Efficient & Scalable)

| Component | Recommended Host (Start Free/Low-Cost → Scale) | Notes |
|---|---|---|
| **Web / Mobile PWA / Windows UI** | **Cloudflare Pages** or **Vercel** | Global CDN, automatic HTTPS (required for Service Worker & Web Push!), instant rollbacks. |
| **Spring Boot 3.3 API + WebSocket** | **Render** / **Fly.io** / **Railway** → **AWS ECS/Fargate** | Multi-stage Eclipse Temurin JRE 21 Alpine Docker image; `/actuator/health/readiness` probe. |
| **PostgreSQL 16+** | **Neon** / **Supabase Postgres** / **Render Postgres** / **AWS RDS** | Automated daily PITR backups, SSL enforced, connection pooler (PgBouncer — note `LISTEN/NOTIFY` needs direct non-transaction-pooled connection!). |
| **React Native Apps** | **Expo EAS Build** → Google Play & Apple App Store | OTA JS updates for non-native fixes (never auto-reload mid-match!). |
| **Optional Windows `.exe`** | **Tauri v2** (GitHub Actions Windows runner) | Wraps `apps/web-pwa/dist` into signed installer if requested later. |

> **Important Postgres Operational Detail**: When using PgBouncer in *transaction* pooling mode, give the Spring Boot **`PgNotifyBridge` `LISTEN` listener** its own direct session-mode JDBC connection (1 single connection per API instance!), while normal REST traffic uses the pooled datasource!

---

## 3. CI/CD Pipeline (GitHub Actions)

| Job | Runs When | Steps |
|---|---|---|
| `ts-checks` | Every PR | `pnpm install --frozen-lockfile` → Typecheck → ESLint → Vitest (unit + `packages/test-vectors`) → Build `web-pwa` |
| `java-checks` | Every PR | `./gradlew test archTest` (JUnit 5 + `packages/test-vectors` + ArchUnit + Testcontainers Postgres 16) → Build JAR |
| `openapi-drift` | Every PR touching API | Export `openapi.json`, regenerate TS client, fail if `git diff --exit-code` fails |
| `e2e-pwa` | PR to `main` | Playwright Mobile (`390×844`) + Desktop (`1440×900`) + Offline scoring suite + Lighthouse CI |
| `deploy-prod` | Tag `v*` / `main` | Build & push Docker image → Run Flyway check → Deploy API → Deploy PWA → Smoke test `/actuator/health` |
| `eas-mobile` | Manual / Release branch | `eas build --platform all` + `eas submit` |

---

## 4. Security Hardening Checklist
- [ ] **HTTPS / TLS 1.3** everywhere + HSTS header (mandatory for PWA, Wake Lock, Web Push, Speech API).
- [ ] **CORS** locked strictly to approved app origins (no `*` with credentials!).
- [ ] **Argon2id** passwords + short-lived RS256 Access JWT + rotating HttpOnly Refresh Token w/ reuse detection.
- [ ] **Parameterized queries only** (JPA / JDBC bindings — zero string-concatenated SQL).
- [ ] **Upload sanitization**: validate magic bytes (not just filename!), strip EXIF, resize to WebP ≤ 256 KB.
- [ ] **Strict Content Security Policy (CSP)** headers on `web-pwa`.
- [ ] **Dependency scanning**: Dependabot + `npm audit` + OWASP Dependency-Check in CI.
- [ ] **Secrets management**: Environment variables / secret manager only (never commit keys or JWT PEMs).
- [ ] **Backup & Disaster Recovery**: Nightly encrypted `pg_dump` + weekly automated restore test into an ephemeral DB (RPO ≤ 1 hour with PITR, RTO ≤ 30 min).

---

## 5. Six-Phase Delivery Roadmap (Estimated 16–20 Weeks Solo/Small Team)

| Phase | Weeks | Scope & Key Docs | Exit Deliverable ("Definition of Done") |
|---|---|---|---|
| **Phase 1 — Foundation** | W1–W3 | Monorepo, Design Tokens, Auth + Guest Mode, Teams, Players, Match Setup, Toss, XI, Flyway Schema (`01`–`09`) | User creates account (or Guest), builds teams/XI, and configures any match format. |
| **Phase 2 — Core Scoring Engine** | W4–W7 | Dual TS + Java Engine, Runs/Boundaries/Extras/Free Hit, Full Dismissal Matrix, Crossing Rules, Overs/Maidens, Undo/Edit/Audit, Mobile + Windows Live Scoring UI (`10`–`17`) | Full ball-by-ball match scored smoothly on Mobile & Windows; passes 100% of Golden Vectors (`TC-01`–`TC-33`). |
| **Phase 3 — Scorecards & Match Engine** | W8–W9 | Batting/Bowling Scorecards, Reconciliation, Partnerships, FOW, CRR/RRR/Projected, Test Follow-On, Super Over, Street Presets (`14`, `15`, `18`) | Complete match lifecycle from toss to final result & archived history. |
| **Phase 4 — Offline-First, Cloud Sync & Live Sharing** | W10–W12 | Dexie IndexedDB + `expo-sqlite`, Outbox Sync, Idempotency, Scorer Lease Locks, STOMP WebSocket + `LISTEN/NOTIFY`, Public Link/QR, Spectator View & Overlay (`19`, `20`, `25`) | Full airplane-mode match syncs zero-dup on reconnect; live spectators follow in `< 400 ms`. |
| **Phase 5 — Tournaments, Analytics & Exports** | W13–W16 | Career/Team Stats, Materialized Views, Manhattan/Worm/Phase Charts, Tournaments, Brackets, Exact NRR, PDF/Excel/CSV, Web Push (`21`, `22`, `24`) | Complete college/club tournament management platform with downloadable reports. |
| **Phase 6 — Intelligence & Polish** | W17–W20 | Voice Scoring + Confirmation UX, Auto Commentary, Wagon Wheel & Pitch Map, Replay Scrubber, Rain/DLS Plugin, React Native Store Launch, Optional Tauri `.exe` (`23`, `24`, `26`) | Production v1.0 launch across Web/PWA, Windows, Android & iOS. |

---

## 6. Feature Prioritization Matrix (MVP vs Growth vs Future)

| Tier | Features |
|---|---|
| **P0 — Must Have (v1.0 Launch)** | Guest + Auth, Teams, Players, Configurable Match Setup, Toss, XI, Dual Scoring Engine (runs, extras, wickets, crossing, free hit, overs, maidens), Undo/Edit/Audit, Scorecards, Offline-first IndexedDB/SQLite, Live Scoring Mobile + Windows UI |
| **P1 — Should Have (v1.1)** | Cloud Sync, Co-Scorer Lease, Live Share Link/QR + WebSocket Spectator Mode, Street Cricket Presets, Match History & Career Stats, Auto Commentary, PDF Scorecard |
| **P2 — Advanced (v1.2)** | Tournaments, Fixtures, Knockout Brackets, Exact NRR, Charts (Manhattan/Worm/Phase), Excel/CSV Export, Push Notifications, Match Replay |
| **P3 — Future / Intelligence (v2.0)** | Voice Scoring, Wagon Wheel & Pitch Map, Player/Team Comparisons, Rain/DLS Resource Table Plugin, Weather Snapshot, Optional Tauri `.exe`, Multi-language UI (English, Hindi, Tamil, etc.) |

---

## 7. R&D Risk Register & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| TS vs Java scoring engine drift | **High** | Shared `packages/test-vectors/` golden JSON suite blocks CI on any mismatch. |
| Browser evicts IndexedDB during an active match | **High** | Call `navigator.storage.persist()` + prompt PWA install + manual JSON backup button. |
| Co-scorers collide offline | **Medium** | Single Active Scorer Lease + `409` explicit resolution modal (never silent overwrite). |
| Postgres `LISTEN/NOTIFY` dropped behind pooler | **Medium** | Dedicated direct session connection + auto-reconnect + polling fallback on clients. |
| Street cricket rules pollute official tournament stats | **Medium** | Explicit `is_custom_rules` flag & `is_super_over` filter on every analytics view. |
| Voice recognition mishears wicket or extra in loud ground | **Low** | Mandatory confirmation sheet for wickets/extras/ambiguous utterances. |

---

## 8. First Week Kickoff Action List
1. Initialize `umpier` Turborepo monorepo (`pnpm`) + `apps/backend-api` (Spring Boot 3.3, Java 21).
2. Boot Postgres 16 via Docker Compose & apply `V1__initial_schema.sql`.
3. Write the first 10 golden JSON test vectors (`TC-01`–`TC-10`) **before** writing UI!
4. Implement pure `applyEvent()` + `replayInnings()` in TS & Java until all 10 turn green.
5. Build a barebones Live Scoring Mobile + Windows screen wired straight to `packages/core-engine` — prove the feel on a real phone and Windows laptop in Week 2!

