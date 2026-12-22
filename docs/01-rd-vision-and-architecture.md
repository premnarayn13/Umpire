# 01 — R&D Vision & System Architecture

> Back to [README.md](file:///d:/Umpier/README.md) · Next: [02-cross-platform-react-pwa-rn-windows.md](file:///d:/Umpier/docs/02-cross-platform-react-pwa-rn-windows.md)

## 1. Purpose & R&D Problem Statement

Most grassroots cricket scoring apps fail in at least one of four real-world dimensions:

1. **Fragile scoring math** — logic buried inside UI buttons causes drift between team total, batter runs, bowler figures, maidens, and strike rotation after complex extras, run-outs, or undo actions.
2. **Online dependency** — scorers at college grounds, rural pitches, or indoor box-cricket arenas lose signal mid-over and drop balls or get duplicate entries.
3. **Rigid format assumptions** — hardcoding T20 (120 balls, 10 wickets) breaks Test cricket, 8-over tennis-ball tournaments, and street cricket rules.
4. **Weak desktop/tablet ergonomics** — mobile-only layouts make tournament scorers and analysts on Windows laptops suffer cramped touch screens with no keyboard shortcuts.

**Umpier** solves all four with a single R&D thesis:

> **One pure, rules-driven, event-sourced scoring kernel shared conceptually across TypeScript (instant offline client) and Java (authoritative Spring Boot server), backed by PostgreSQL 16+ as the sole datastore, powering Mobile PWA, Windows Desktop UI, and React Native iOS/Android.**

---

## 2. Three Operating Modes (Progressive Disclosure)

Instead of shipping three separate apps or overwhelming casual players, the UI adapts via an `operating_mode` flag stored per match and user preference:

| Mode | Target Users | Setup Time | Active Features |
|---|---|---|---|
| **Quick Scoring** | Street, tennis-ball, friendly, nets | `< 20 sec` | Minimal team names, preset custom rules (last-man, one-tip-one-hand), huge 1-tap keypad, offline-only guest support. |
| **Professional Scoring** | Schools, colleges, clubs, leagues | `~ 2 min` | Full MCC Laws, toss, XI + subs, batting order, full dismissal matrix, free hits, live public link, co-scorer sync, PDF scorecards, tournaments. |
| **Advanced Analytics** | Coaches, analysts, serious teams | `~ 2 min` + optional taps | Everything in Pro + Wagon Wheel polar tap, Pitch Map, phase splits, batter vs bowler matchups, momentum index, CSV/Excel export, Windows dual-pane cockpit. |

---

## 3. Target Monorepo Repository Structure

```text
umpier/
├── apps/
│   ├── web-pwa/                  # React 18/19 + Vite + PWA + Tailwind (Mobile Web & Windows UI)
│   ├── mobile-rn/                # Expo / React Native (iOS & Android native shell)
│   └── backend-api/              # Spring Boot 3.3 + Java 21 + Flyway + STOMP WebSocket
├── packages/
│   ├── shared-types/             # Canonical TypeScript types, Zod schemas, enums, API contracts
│   ├── core-engine/              # Pure TS event-sourced cricket engine (zero DOM/IO deps)
│   ├── api-client/               # REST client, JWT refresh, StorageAdapter, Outbox Sync engine
│   ├── ui-tokens/                # Design tokens (colors, spacing, typography, outdoor/dark themes)
│   └── test-vectors/             # Golden JSON scoring scenarios run by BOTH TS & Java tests
├── infra/
│   ├── docker/                   # docker-compose.yml (Postgres 16, Spring Boot, Web Nginx)
│   └── github-actions/           # CI/CD workflow definitions
├── docs/                         # These 28 specification & implementation docs
└── turbo.json / pnpm-workspace.yaml
```

### Why Monorepo + Separate Java Module Works Cleanly
- `pnpm` + Turborepo manages all JS/TS packages with instant cached builds.
- `apps/backend-api` uses Gradle (Kotlin DSL) or Maven inside the same repo so PRs that change scoring rules, API payloads, **and** `packages/test-vectors/*.json` are validated atomically in a single CI run!

---

## 4. Architecture Decision Records (ADRs)

### ADR-001: Event-Sourced Delivery Log Over Mutable Counters
- **Context**: Scorers undo wickets, edit wides, and replay rain-delayed matches.
- **Decision**: Append immutable `deliveries` (and match lifecycle events such as `TOSS`, `DECLARATION`, `INTERRUPTION`, `INNINGS_START`, `SUPER_OVER_START`). Reversing or editing creates a compensating correction event / marks a revision and deterministically replays the innings state.
- **Tradeoff**: Slightly more CPU on replay (~0.5–3 ms for 300 balls in memory — negligible!), infinitely higher correctness and auditability.
- **Projection Caching**: `innings_snapshots`, `batting_stats`, and `bowling_stats` act as fast read-model projections rebuilt atomically inside the same Postgres transaction.

### ADR-002: Dual-Language Pure Scoring Engine (TS + Java) Locked by Golden Vectors
- **Context**: React/RN must compute ball outcomes instantly offline (0 ms latency). Spring Boot must never blindly trust client-calculated totals for tournaments/leaderboards.
- **Decision**: Implement the pure scoring reducer in both `packages/core-engine` (TS) and `com.umpier.scoring` (Java). Both must pass 100% of identical JSON cases in `packages/test-vectors/`.
- **Alternative Considered**: Compiling TS to GraalVM JS inside Spring Boot or Rust/WASM. Rejected for MVP because native Java + pure TS have zero bridge overhead, first-class IDE debugging, and rock-solid maintainability; Golden Vectors eliminate drift risk.

### ADR-003: PostgreSQL 16+ as the Single Datastore
- **Context**: Keeping operational cost and cognitive load low while supporting relational integrity, JSONB rules, full-text search, audit logs, and live fan-out.
- **Decision**: Use **PostgreSQL 16+** exclusively:
  - Relational tables for users, teams, players, matches, innings, deliveries, tournaments.
  - `JSONB` for `match_rules`, `custom_rules`, `spatial_data` (wagon wheel / pitch map), and `correction_diff`.
  - `pg_trgm` + `tsvector` for instant player/team/match search.
  - `LISTEN/NOTIFY` for multi-instance WebSocket fan-out (zero Redis required initially).
  - `MediaStoragePort` interface defaulting to Postgres `bytea` (compressed avatars/logos ≤ 256 KB) with an S3/Supabase/MinIO drop-in adapter for scale.

### ADR-004: Modular Monolith Instead of Microservices
- **Context**: Early product iteration velocity, ACID transactions across delivery + projections + outbox.
- **Decision**: Single Spring Boot deployable organized into strict package modules (`auth`, `team`, `player`, `match`, `scoring`, `sync`, `analytics`, `tournament`, `realtime`, `export`, `notification`). Enforce boundaries with **ArchUnit** tests.

### ADR-005: UUIDv7 Primary Keys Everywhere
- **Context**: Offline devices must create matches, teams, players, and deliveries with globally unique IDs without server round-trips, while keeping Postgres B-tree index locality fast.
- **Decision**: Generate **UUIDv7** (time-sortable 128-bit UUIDs) on both client and server.

---

## 5. Complete Requirement Traceability Matrix

| Prompt Section | Mapped Document(s) |
|---|---|
| 1. Architecture & modules | `01`, `02`, `03`, `04` |
| 2. Auth, guest mode & dashboard | `05`, `07` |
| 3. Team & player management | `08` |
| 4. Match creation, formats, toss, XI | `09`, `14` |
| 5. Live scoring screen | `06`, `16` |
| 6. Runs, boundaries, extras (WD/NB/B/LB) | `11` |
| 7. Wickets & dismissals | `12` |
| 8–10. Overs, strike rotation, bowling, maidens | `13` |
| 11–13. Scorecards, CRR/RRR, projected, partnerships, FOW | `18` |
| 14. Special rules & street cricket rules | `11`, `14`, `15` |
| 15. Ball history & event schema | `04`, `10` |
| 16. Match result & innings management | `14` |
| 17. Analytics, wagon wheel, pitch map, charts | `21` |
| 18. Tournaments, fixtures, points table, NRR | `22` |
| 19. Live score sharing, roles, WebSocket | `05`, `20`, `25` |
| 20. Undo, edit, correction & audit | `17` |
| 21. Offline, voice, commentary, PDF, export, lock, dark mode | `06`, `19`, `23`, `24` |
| 22–24. I/O spec, scoring pseudocode, DB design | `04`, `10`, `25` |
| 25–27. Stack, navigation, 6-phase roadmap | `02`, `03`, `07`, `27` |
| 28. Test cases & MCC edge cases | `26` |
| 29–31. Prioritization, 3 modes, 5 decisions | `01`, `27` |

---

## 6. Non-Functional Requirements (NFRs)

| Metric | Target | Measurement |
|---|---|---|
| Local delivery tap → UI score update | **< 16 ms** (60 fps) | Client performance mark |
| Replay 300-ball innings (1 ODI innings) | **< 5 ms** TS / **< 2 ms** Java | Microbenchmark in CI |
| REST API delivery sync p95 | **< 120 ms** | Spring Boot Actuator + Micrometer |
| WebSocket delivery → spectator render p95 | **< 400 ms** | End-to-end synthetic probe |
| Offline resilience | **100% full match** (500+ events) with airplane mode ON | Playwright offline + RN E2E |
| App cold load (PWA cached) | **< 1.2 s** on mid-tier Android | Lighthouse CI |
| Accessibility | WCAG 2.1 AA, outdoor contrast ≥ 7:1 in Sunlight Theme | Axe CI check |
| Data durability | Zero lost balls across tab crash / battery kill | IndexedDB WAL + SQLite transactions |

---

## 7. Implementation Checklist
- [ ] Initialize `pnpm` + Turborepo workspace with strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- [ ] Scaffold `apps/backend-api` with Spring Boot 3.3+, Java 21, Flyway, ArchUnit.
- [ ] Create `packages/test-vectors` skeleton so every scoring PR runs dual-engine verification.
- [ ] Enforce ADR rules in PR template (no float overs, no client-trusted totals, no UI-embedded cricket math).

