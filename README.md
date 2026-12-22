# Umpier — Complete R&D & Implementation Plan

> **Umpier** is an offline-first, event-sourced, cross-platform **Cricket Scoring & Match Management Platform** built with **React (Web/PWA + Windows Desktop UI)**, **React Native (iOS & Android)**, **Spring Boot 3.3 (Java 21)**, and **PostgreSQL 16+** as the single unified datastore.

This repository contains **28 interconnected Markdown specification and implementation-plan documents** covering every module from R&D architecture and MCC-aligned scoring engine invariants through UI/UX, offline synchronization, real-time spectator sharing, tournaments, voice scoring, DLS hooks, API contracts, testing, and deployment.

---

## Executive R&D Summary

| Concern | Decision | Why It Wins |
|---|---|---|
| **Architecture Style** | Event-Sourced Delivery Log + Modular Monolith | Single source of truth (`deliveries` table); 100% deterministic undo, edit, replay, scorecards, and career stats with zero drift. |
| **Frontend Ecosystem** | Monorepo (`pnpm` + Turborepo): `apps/web-pwa` + `apps/mobile-rn` | Shares 100% of scoring logic, Zod schemas, sync engine, API hooks, and design tokens across Mobile Web, Windows Desktop PWA, Android, and iOS. |
| **Windows + Mobile UI** | Responsive Adaptive PWA (`vite-plugin-pwa`, Window Controls Overlay, keyboard hotkeys) + native Expo/RN app | Instant 1-tap thumb scoring on phones; split-pane pro keyboard cockpit on Windows; offline installable everywhere. |
| **Dual-Verified Scoring Engine** | Pure TypeScript (`packages/core-engine`) + Pure Java (`com.umpier.scoring`) | Offline scoring stays instant (0 ms latency) while Spring Boot authoritatively re-validates using shared **golden JSON test vectors**. |
| **Backend** | Spring Boot 3.3+, Java 21 (Virtual Threads), Spring Security 6, STOMP WebSocket | Strong typing, mature transactional guarantees, high concurrency for spectator broadcasts, RFC 7807 errors, OpenAPI 3. |
| **Single Database** | **PostgreSQL 16+** (relational + `JSONB` + `pg_trgm` + `LISTEN/NOTIFY` + Materialized Views + `bytea` small assets) | Zero mandatory extra infra (no Redis, Mongo, or separate search cluster needed for MVP & mid-scale). |
| **Offline-First Sync** | Unified `StorageAdapter` (IndexedDB/Dexie on Web/PWA, `expo-sqlite` on RN) + Idempotent Outbox Queue | Complete an entire match with zero internet; reconnect and sync seamlessly without duplicate balls. |
| **Three Operating Modes** | Quick Scoring (Street/Casual) · Professional Scoring (Club/College) · Advanced Analytics (Coaches/Analysts) | Scales UX complexity down for gully cricket and up for tournament officials without maintaining separate engines. |

---

## High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Cross-Platform Clients (Shared TS Core)"]
        PWA["React Web / PWA\n(Mobile Browser + Windows Desktop UI)"]
        RN["React Native (Expo)\n(Android & iOS)"]
        Core["packages/core-engine\n(Pure TS Scoring & Rules Engine)"]
        Store["StorageAdapter\n(IndexedDB / SQLite Outbox)"]
        PWA --> Core
        RN --> Core
        PWA --> Store
        RN --> Store
    end

    subgraph Backend["Spring Boot 3.3 Modular Monolith (Java 21)"]
        API["REST API (/api/v1)\nJWT / OAuth2 / RBAC"]
        WS["WebSocket STOMP (/ws)\nLive Broadcast"]
        JEngine["Java Scoring Engine\n(Authoritative Verifier)"]
        Sync["Idempotent Sync & Lock Service"]
        API --> Sync --> JEngine
        JEngine --> WS
    end

    subgraph Data["PostgreSQL 16+ (Unified Data Store)"]
        PG[("Relational Tables + Event Log\nJSONB Rules & Spatial Data\nLISTEN/NOTIFY · Materialized Views\nFull-Text Search · Optional bytea Media")]
    end

    Clients <-->|"HTTPS JSON (Batch Outbox Sync)"| API
    WS -->|"Live Score & Commentary"| Clients
    Backend <-->|"Flyway + JPA / JDBC"| PG
```

---

## Complete Documentation Index (28 Files)

### Part 1 — R&D Foundation, Stack & Database
| # | Document | Focus |
|---|---|---|
| 00 | [README.md](file:///d:/Umpier/README.md) | Master index, architecture overview, conventions, and reading paths |
| 01 | [01-rd-vision-and-architecture.md](file:///d:/Umpier/docs/01-rd-vision-and-architecture.md) | R&D vision, operating modes, monorepo layout, key ADRs, and non-functional targets |
| 02 | [02-cross-platform-react-pwa-rn-windows.md](file:///d:/Umpier/docs/02-cross-platform-react-pwa-rn-windows.md) | React + PWA + React Native + Windows UI unified engineering strategy |
| 03 | [03-backend-springboot-architecture.md](file:///d:/Umpier/docs/03-backend-springboot-architecture.md) | Spring Boot 3.3 / Java 21 modular monolith, packages, security, virtual threads |
| 04 | [04-postgresql-database-schema.md](file:///d:/Umpier/docs/04-postgresql-database-schema.md) | Full PostgreSQL 16+ schema, event log, Flyway DDL, JSONB, indexes, views |
| 05 | [05-authentication-authorization-and-guest-mode.md](file:///d:/Umpier/docs/05-authentication-authorization-and-guest-mode.md) | Email/password, Google OAuth2, JWT refresh rotation, Guest Mode upgrade, RBAC |
| 06 | [06-design-system-and-ui-ux.md](file:///d:/Umpier/docs/06-design-system-and-ui-ux.md) | Design tokens, outdoor sunlight/dark modes, adaptive breakpoints, accessibility |

### Part 2 — Match Setup & Core Domain Management
| # | Document | Focus |
|---|---|---|
| 07 | [07-dashboard-and-navigation.md](file:///d:/Umpier/docs/07-dashboard-and-navigation.md) | Dashboard widgets, quick actions, mobile tabs, Windows sidebar, operating modes |
| 08 | [08-team-and-player-management.md](file:///d:/Umpier/docs/08-team-and-player-management.md) | Teams, logos, reusable squads, player profiles, deduplication & claiming |
| 09 | [09-match-setup-formats-and-rules-engine.md](file:///d:/Umpier/docs/09-match-setup-formats-and-rules-engine.md) | T20/ODI/Test/Custom setup, JSONB `match_rules` schema, toss, XI, subs |

### Part 3 — The Ball-by-Ball Scoring & Match Engine
| # | Document | Focus |
|---|---|---|
| 10 | [10-event-sourced-scoring-engine-core.md](file:///d:/Umpier/docs/10-event-sourced-scoring-engine-core.md) | Pure TS + Java dual-engine design, event pipeline, immutable state snapshots |
| 11 | [11-runs-boundaries-extras-and-special-deliveries.md](file:///d:/Umpier/docs/11-runs-boundaries-extras-and-special-deliveries.md) | Normal runs, boundaries, overthrows, WD/NB/B/LB, Free Hit, penalty & dead balls |
| 12 | [12-wickets-dismissals-and-crossing-rules.md](file:///d:/Umpier/docs/12-wickets-dismissals-and-crossing-rules.md) | All MCC dismissals, free-hit legality, crossing rules (Law 18.11), fielders |
| 13 | [13-overs-strike-rotation-and-bowling-management.md](file:///d:/Umpier/docs/13-overs-strike-rotation-and-bowling-management.md) | Legal-ball integers, over completion, strike rotation fn, maidens, bowler limits |
| 14 | [14-innings-match-engine-and-formats-deep-dive.md](file:///d:/Umpier/docs/14-innings-match-engine-and-formats-deep-dive.md) | Innings state machine, targets, Test 4-innings, follow-on, declaration, Super Over |
| 15 | [15-custom-street-cricket-rules-module.md](file:///d:/Umpier/docs/15-custom-street-cricket-rules-module.md) | Isolated street/box/tennis rules: one-tip-one-hand, last-man, retire-at-score |

### Part 4 — Live Scoring UX, Undo, Offline Sync & Real-Time
| # | Document | Focus |
|---|---|---|
| 16 | [16-live-scoring-ui-and-ux-workflows.md](file:///d:/Umpier/docs/16-live-scoring-ui-and-ux-workflows.md) | 1–2 tap mobile screen, Windows keyboard cockpit, sheets, screen lock, haptics |
| 17 | [17-undo-edit-correction-and-audit-trail.md](file:///d:/Umpier/docs/17-undo-edit-correction-and-audit-trail.md) | Transactional reversal, retroactive delivery edit & replay, audit history |
| 18 | [18-scorecards-partnerships-fow-and-calculations.md](file:///d:/Umpier/docs/18-scorecards-partnerships-fow-and-calculations.md) | Batting/bowling scorecards, reconciliation, partnerships, FOW, CRR/RRR/projected |
| 19 | [19-offline-first-sync-and-conflict-resolution.md](file:///d:/Umpier/docs/19-offline-first-sync-and-conflict-resolution.md) | IndexedDB/SQLite outbox, idempotency, co-scorer lease locks, reconnect replay |
| 20 | [20-realtime-live-sharing-and-spectator-mode.md](file:///d:/Umpier/docs/20-realtime-live-sharing-and-spectator-mode.md) | STOMP WebSocket, Postgres `LISTEN/NOTIFY`, public links, QR, social share, roles |

### Part 5 — Analytics, Tournaments & Intelligence Features
| # | Document | Focus |
|---|---|---|
| 21 | [21-statistics-engine-and-advanced-analytics.md](file:///d:/Umpier/docs/21-statistics-engine-and-advanced-analytics.md) | Career/team stats, Manhattan/Worm/phase charts, Wagon Wheel, Pitch Map |
| 22 | [22-tournament-management-fixtures-and-nrr.md](file:///d:/Umpier/docs/22-tournament-management-fixtures-and-nrr.md) | League/knockout/group formats, fixtures, brackets, points table, exact NRR |
| 23 | [23-voice-scoring-commentary-and-rain-dls.md](file:///d:/Umpier/docs/23-voice-scoring-commentary-and-rain-dls.md) | Voice parser + confirmation UX, event-grounded commentary, isolated DLS module |
| 24 | [24-exports-pdf-excel-csv-notifications-and-replay.md](file:///d:/Umpier/docs/24-exports-pdf-excel-csv-notifications-and-replay.md) | PDF/Excel/CSV exports, Web Push/FCM, match replay scrubber, timer, weather, backup |

### Part 6 — Contracts, Verification, DevOps & Roadmap
| # | Document | Focus |
|---|---|---|
| 25 | [25-api-contract-and-websocket-spec.md](file:///d:/Umpier/docs/25-api-contract-and-websocket-spec.md) | Complete `/api/v1` REST contract, JSON payloads, STOMP topics, error codes |
| 26 | [26-testing-strategy-and-golden-cricket-scenarios.md](file:///d:/Umpier/docs/26-testing-strategy-and-golden-cricket-scenarios.md) | Golden cross-engine vectors, JUnit/Testcontainers, Playwright, MCC edge cases |
| 27 | [27-devops-security-deployment-and-roadmap.md](file:///d:/Umpier/docs/27-devops-security-deployment-and-roadmap.md) | Docker, CI/CD, deployment, security hardening, 6-phase roadmap & risk register |

---

## Global Conventions (Consistent Across All Docs)

- **Repository Root**: `d:\Umpier`
- **Backend Base Package**: `com.umpier`
- **REST API Prefix**: `/api/v1`
- **WebSocket STOMP Endpoint**: `/ws`
- **Primary Keys**: Time-ordered `UUID` (**UUIDv7**) generated cleanly on client (for offline creation!) or server.
- **Idempotency Header**: `Idempotency-Key: <uuid>` (and `client_event_id` on every delivery event).
- **Overs Storage**: **Never store overs as floating-point numbers.** Store `legal_balls` as an integer (`35` -> displayed as `5.5`).
- **Source of Truth**: `deliveries` event log is authoritative; scorecards and career statistics are deterministically derived projections.
- **Error Format**: RFC 7807 `application/problem+json`.
- **UI Numeric Typography**: `font-variant-numeric: tabular-nums` on every score, over, strike rate, economy, and table column.

---

## Recommended Reading Paths

- **Architect / Tech Lead**: `01` → `02` → `03` → `04` → `10` → `19` → `27`
- **Scoring Engine Engineer**: `09` → `10` → `11` → `12` → `13` → `14` → `15` → `17` → `26`
- **Frontend / Mobile / Windows UI Engineer**: `02` → `06` → `07` → `16` → `18` → `19` → `25`
- **Backend / Database Engineer**: `03` → `04` → `05` → `19` → `20` → `22` → `25`
- **Product Manager / QA**: `01` → `07` → `08` → `09` → `15` → `18` → `22` → `26` → `27`

