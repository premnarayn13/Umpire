# 03 — Backend Architecture: Spring Boot 3.3 & Java 21

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [02-cross-platform-react-pwa-rn-windows.md](file:///d:/Umpier/docs/02-cross-platform-react-pwa-rn-windows.md) · Next: [04-postgresql-database-schema.md](file:///d:/Umpier/docs/04-postgresql-database-schema.md)

## 1. Architectural Style: Modular Monolith

The backend is a **single Spring Boot 3.3+ (Java 21)** deployable structured into cohesive domain modules with strict dependency boundaries enforced by **ArchUnit**.

### Why Java 21 + Virtual Threads?
- Set `spring.threads.virtual.enabled=true`.
- Handles thousands of concurrent spectator connections, long-lived DB queries, and batch sync requests cleanly without complex reactive (WebFlux) stack traces.
- Standard Spring MVC + JPA/JDBC + STOMP WebSocket gives maximum developer productivity and rock-solid transactional semantics.

---

## 2. Package Structure (`com.umpier`)

```text
com.umpier/
├── UmpierApplication.java
├── common/                         # Shared infrastructure (no domain logic)
│   ├── config/                     # Security, WebSocket, OpenAPI, Jackson, VirtualThreads, CORS
│   ├── error/                      # RFC 7807 ProblemDetail handler, DomainException hierarchy
│   ├── id/                         # UuidV7Generator
│   ├── security/                   # CurrentUser context, JwtService, MatchPermissionEvaluator
│   └── web/                        # Idempotency filter, correlation ID MDC, rate limiter
├── auth/                           # Users, email/pwd, Google OAuth2, refresh tokens, guest upgrade
├── team/                           # Teams, squad memberships, logos (MediaStoragePort)
├── player/                         # Player profiles, search, deduplication, profile claiming
├── match/                          # Match config, rules JSONB, toss, XI, lifecycle, permissions
├── scoring/                        # PURE JAVA SCORING ENGINE (zero Spring/JPA imports!)
│   ├── engine/                     # DeliveryProcessor, StrikeCalculator, OverManager, MatchStateMachine
│   ├── rules/                      # StandardRulesEvaluator, CustomStreetRulesEvaluator
│   ├── model/                      # Immutable Java records: MatchState, DeliveryInput, ScoringResult
│   └── projection/                 # ScorecardProjector, PartnershipProjector, FowProjector
├── sync/                           # Offline batch ingestion, idempotency, active scorer lease locks, undo/replay
├── realtime/                       # STOMP broadcaster, Postgres LISTEN/NOTIFY bridge, spectator snapshot cache
├── analytics/                      # Career stats, team stats, Manhattan/Worm/phase/spatial queries
├── tournament/                     # Tournaments, fixture generator, knockout brackets, points table, exact NRR
├── intelligence/                   # Commentary template engine, isolated DLS calculator interface
├── export/                         # PDF (OpenHTMLtoPDF / PDFBox), CSV/Excel (Apache POI)
└── notification/                   # Outbox dispatcher for Web Push (VAPID), FCM, email password reset
```

### ArchUnit Dependency Rules
1. `com.umpier.scoring..` **must not** import `org.springframework..`, `jakarta.persistence..`, or `java.sql..` — keeps the engine 100% pure, fast, and directly testable against `packages/test-vectors/`.
2. Controllers (`..web..`) never touch Repositories directly; they call Application Services (`..service..`).
3. Cross-module communication uses explicit public Service/Port interfaces or Spring `ApplicationEvent`s (published **after** DB commit via `@TransactionalEventListener(phase = AFTER_COMMIT)`).

---

## 3. Core Request & Write Pipeline (Delivery Sync)

```mermaid
sequenceDiagram
    participant Client as React PWA / RN Client
    participant API as DeliverySyncController
    participant Lock as ScorerLockService
    participant Repo as Postgres (TX)
    participant Engine as Pure Java ScoringEngine
    participant Notify as PG LISTEN/NOTIFY
    participant WS as STOMP Broker

    Client->>API: POST /api/v1/matches/{id}/events/batch (Idempotency-Key)
    API->>Lock: Verify active scorer lease / role
    API->>Repo: BEGIN TRANSACTION
    Repo->>Repo: Check client_event_id duplicates
    Repo->>Repo: Load innings events + match_rules
    API->>Engine: Replay / validate new event(s)
    Engine-->>API: New MatchState + Derived Projections
    Repo->>Repo: Insert deliveries + wickets + extras
    Repo->>Repo: Upsert batting_stats, bowling_stats, partnerships, snapshot
    Repo->>Repo: pg_notify('match_updates', payload)
    Repo->>Repo: COMMIT
    Notify-->>WS: Receive notification on listener thread
    WS-->>Client: Broadcast /topic/matches/{id}
    API-->>Client: 200 OK (accepted IDs, serverSeq, canonical state)
```

---

## 4. Essential Spring Dependencies (`build.gradle.kts`)

| Dependency | Purpose |
|---|---|
| `spring-boot-starter-web` | REST MVC + Tomcat with Virtual Threads |
| `spring-boot-starter-validation` | Jakarta Bean Validation (`@Valid`) |
| `spring-boot-starter-data-jpa` | Core CRUD + entity mapping (`hibernate.ddl-auto=validate`) |
| `spring-boot-starter-jdbc` | Fast batch inserts & analytical SQL queries |
| `spring-boot-starter-security` | JWT resource server + OAuth2 client + RBAC |
| `spring-boot-starter-websocket` | STOMP over WebSocket (plus SockJS fallback if desired) |
| `spring-boot-starter-actuator` + `micrometer-registry-prometheus` | Health, readiness, metrics |
| `org.flywaydb:flyway-core` + `flyway-database-postgresql` | Versioned SQL migrations |
| `org.postgresql:postgresql` | Postgres driver + `PGNotification` LISTEN/NOTIFY |
| `org.springdoc:springdoc-openapi-starter-webmvc-ui` | Swagger UI + OpenAPI 3 JSON (feeds TS client codegen!) |
| `com.bucket4j:bucket4j-core` | In-memory rate limiting (backed by Postgres advisory lock if scaled) |
| `com.openhtmltopdf:openhtmltopdf-pdfbox` | Crisp HTML/CSS → PDF scorecards |
| `org.apache.poi:poi-ooxml` | Excel `.xlsx` scorecard & tournament exports |
| `com.tngtech.archunit:archunit-junit5` | Architecture boundary enforcement |
| `org.testcontainers:postgresql` | Real Postgres 16 integration tests |

---

## 5. Key Engineering Patterns

### 5.1 Immutability & Java 21 Records
All scoring inputs, outputs, DTOs, and events use Java `record`s and `sealed interface`s:
```java
public sealed interface MatchEventPayload permits
    DeliveryRecorded, MatchCorrection, InningsStarted,
    InningsDeclared, RainInterruption, SuperOverStarted, MatchEnded {}
```
Exhaustive `switch` expressions ensure adding a new event type causes a compile-time error anywhere it's unhandled.

### 5.2 RFC 7807 ProblemDetail Error Contract
Global `@RestControllerAdvice` returns uniform structured errors:
```json
{
  "type": "https://umpier.app/errors/illegal-consecutive-bowler",
  "title": "Illegal Bowler Selection",
  "status": 422,
  "detail": "Bowler 'Jasprit' bowled the previous over (Over 17) and cannot bowl Over 18.",
  "errorCode": "SCORING_CONSECUTIVE_BOWLER",
  "traceId": "0193d5a0-...",
  "fieldErrors": []
}
```
The React/RN clients switch on stable `errorCode` values to show localized, contextual UI prompts.

### 5.3 Media Storage Port (Postgres-First, S3-Ready)
```java
public interface MediaStoragePort {
    StoredMedia save(MediaUpload upload); // validates MIME, strips EXIF, resizes <= 256px/512px WebP
    Optional<MediaContent> load(UUID mediaId);
    void delete(UUID mediaId);
}
```
- **Default profile (`postgres`)**: Stores resized WebP/PNG bytes directly in Postgres `media_assets` table (zero external cloud bucket required!). Served with `ETag` + `Cache-Control: public, max-age=2592000, immutable`.
- **Optional profile (`s3`)**: Swaps cleanly to Cloudflare R2 / AWS S3 / Supabase Storage without changing any caller.

### 5.4 Asynchronous Outbox Pattern for Notifications & Heavy Jobs
- Instead of calling email/FCM/Web Push inside a scoring transaction, insert a row into `notification_outbox` inside the same DB transaction.
- A lightweight `@Scheduled` worker using `SELECT ... FOR UPDATE SKIP LOCKED` claims and delivers pending jobs reliably with exponential backoff — safe across multiple Spring Boot replicas!

### 5.5 OpenAPI → TypeScript Codegen Loop
- Running `./gradlew generateOpenApiDocs` outputs `openapi.json`.
- `pnpm --filter @umpier/api-client codegen` regenerates strict TypeScript interfaces via `openapi-typescript`.
- Drift between backend JSON and frontend expectations fails CI immediately.

---

## 6. Configuration Profiles
| Profile | Purpose | DB | Media | Security |
|---|---|---|---|---|
| `local` | Developer laptop (Docker Postgres) | `localhost:5432/umpier` | `postgres` | Permissive CORS for Vite/Expo dev ports |
| `test` | JUnit + Testcontainers | Ephemeral Postgres 16 container | `postgres` | Deterministic test JWT key |
| `prod` | Cloud deployment | Managed Postgres 16 (SSL required) | `postgres` or `s3` | Strict CORS, HSTS, rotated RS256 JWT keys |

---

## 7. Implementation Checklist
- [ ] Bootstrap Gradle/Maven project with Java 21, Virtual Threads, Flyway (`ddl-auto: validate`).
- [ ] Implement `UuidV7Generator`, `GlobalExceptionHandler` (RFC 7807), and request correlation filter.
- [ ] Add ArchUnit test locking `com.umpier.scoring` purity and module boundaries.
- [ ] Implement `MediaStoragePort` with Postgres `bytea` adapter and server-side image sanitization.
- [ ] Wire SpringDoc OpenAPI export into monorepo TypeScript client generation.

