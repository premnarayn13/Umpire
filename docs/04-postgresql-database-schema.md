# 04 — PostgreSQL 16+ Unified Database Schema

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [03-backend-springboot-architecture.md](file:///d:/Umpier/docs/03-backend-springboot-architecture.md) · Next: [05-authentication-authorization-and-guest-mode.md](file:///d:/Umpier/docs/05-authentication-authorization-and-guest-mode.md)

## 1. Design Philosophy: PostgreSQL for Everything

Umpier uses **PostgreSQL 16+** as the single unified datastore:
1. **Event log as source of truth**: `deliveries` (plus `match_events`) is the canonical immutable record.
2. **Derived projections for instant reads**: `innings_snapshots`, `batting_stats`, `bowling_stats`, `partnerships`, `fall_of_wickets` are deterministically rebuilt from the event log inside the same transaction.
3. **Flexible configuration via `JSONB`**: Format rules, street-cricket toggles, wagon wheel coordinates, pitch maps, and correction diffs live in typed/validated `JSONB` columns with GIN indexes where queried.
4. **Built-in platform features**:
   - Search via `pg_trgm` + `tsvector` (no Elasticsearch).
   - Real-time pub/sub via `LISTEN/NOTIFY` (no Redis required initially).
   - Background job queue via `notification_outbox` + `FOR UPDATE SKIP LOCKED` (no RabbitMQ/Kafka).
   - Small avatars/logos via `media_assets.bytes` (`bytea`, ≤ 256 KB resized WebP).

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ TEAMS : owns
    USERS ||--o{ REFRESH_TOKENS : has
    USERS ||--o{ MATCH_PERMISSIONS : holds
    TEAMS ||--o{ TEAM_PLAYERS : includes
    PLAYERS ||--o{ TEAM_PLAYERS : belongs_to
    TOURNAMENTS ||--o{ TOURNAMENT_TEAMS : registers
    TOURNAMENTS ||--o{ FIXTURES : schedules
    MATCHES ||--|| MATCH_RULES : configured_by
    MATCHES ||--o{ MATCH_PLAYERS : fields
    MATCHES ||--o{ INNINGS : contains
    MATCHES ||--o{ MATCH_EVENTS : logs
    MATCHES ||--o{ MATCH_PERMISSIONS : grants
    MATCHES ||--o{ CORRECTION_AUDIT : tracks
    INNINGS ||--o{ DELIVERIES : records
    DELIVERIES ||--o| WICKETS : causes
    DELIVERIES ||--o{ EXTRAS : includes
    INNINGS ||--o{ BATTING_STATS : projects
    INNINGS ||--o{ BOWLING_STATS : projects
    INNINGS ||--o{ PARTNERSHIPS : projects
    INNINGS ||--o{ FALL_OF_WICKETS : projects
    INNINGS ||--o| INNINGS_SNAPSHOTS : caches
```

---

## 3. Core Flyway DDL (`V1__initial_schema.sql`)

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;

-- Media assets (Postgres-first default; optional S3 key when externalized)
CREATE TABLE media_assets (
    media_id      UUID PRIMARY KEY,
    owner_user_id UUID,
    mime_type     VARCHAR(64) NOT NULL,
    byte_size     INTEGER NOT NULL CHECK (byte_size <= 524288),
    sha256_hex    CHAR(64) NOT NULL,
    storage_kind  VARCHAR(16) NOT NULL DEFAULT 'POSTGRES', -- POSTGRES | S3
    s3_key        TEXT,
    bytes         BYTEA,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Users & Auth
CREATE TABLE users (
    user_id        UUID PRIMARY KEY,
    display_name   VARCHAR(100) NOT NULL,
    email          CITEXT UNIQUE,
    password_hash  TEXT,
    auth_provider  VARCHAR(24) NOT NULL DEFAULT 'LOCAL', -- LOCAL | GOOGLE | GUEST
    provider_sub   TEXT,
    avatar_media_id UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    is_guest       BOOLEAN NOT NULL DEFAULT FALSE,
    default_mode   VARCHAR(24) NOT NULL DEFAULT 'PRO', -- QUICK | PRO | ANALYTICS
    preferences    JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    token_id       UUID PRIMARY KEY,
    user_id        UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash     CHAR(64) NOT NULL UNIQUE,
    device_name    VARCHAR(120),
    family_id      UUID NOT NULL,          -- for reuse detection on rotation
    revoked_at     TIMESTAMPTZ,
    expires_at     TIMESTAMPTZ NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_user ON refresh_tokens(user_id) WHERE revoked_at IS NULL;

CREATE TABLE password_reset_tokens (
    reset_id       UUID PRIMARY KEY,
    user_id        UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash     CHAR(64) NOT NULL UNIQUE,
    expires_at     TIMESTAMPTZ NOT NULL,
    used_at        TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Teams & Players
CREATE TABLE teams (
    team_id        UUID PRIMARY KEY,
    owner_user_id  UUID NOT NULL REFERENCES users(user_id),
    name           VARCHAR(100) NOT NULL,
    short_name     VARCHAR(10) NOT NULL,
    logo_media_id  UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    home_ground    VARCHAR(150),
    category       VARCHAR(32) NOT NULL DEFAULT 'CLUB', -- CLUB | COLLEGE | SCHOOL | STREET | CORPORATE
    captain_id     UUID,
    vice_captain_id UUID,
    is_archived    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_teams_owner ON teams(owner_user_id) WHERE NOT is_archived;
CREATE INDEX idx_teams_name_trgm ON teams USING GIN (name gin_trgm_ops);

CREATE TABLE players (
    player_id      UUID PRIMARY KEY,
    owner_user_id  UUID NOT NULL REFERENCES users(user_id),
    claimed_user_id UUID REFERENCES users(user_id), -- optional link when player registers
    full_name      VARCHAR(100) NOT NULL,
    photo_media_id UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    batting_style  VARCHAR(16) NOT NULL DEFAULT 'RIGHT_HAND', -- RIGHT_HAND | LEFT_HAND
    bowling_style  VARCHAR(32) NOT NULL DEFAULT 'NONE',       -- RIGHT_ARM_FAST, LEFT_ARM_SPIN, etc.
    primary_role   VARCHAR(24) NOT NULL DEFAULT 'ALL_ROUNDER',-- BATTER | BOWLER | ALL_ROUNDER | WICKETKEEPER
    status         VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',     -- ACTIVE | SUBSTITUTE | INACTIVE
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_players_owner ON players(owner_user_id);
CREATE INDEX idx_players_name_trgm ON players USING GIN (full_name gin_trgm_ops);

CREATE TABLE team_players (
    team_id        UUID NOT NULL REFERENCES teams(team_id) ON DELETE CASCADE,
    player_id      UUID NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    jersey_number  SMALLINT CHECK (jersey_number BETWEEN 0 AND 999),
    default_order  SMALLINT,
    is_captain     BOOLEAN NOT NULL DEFAULT FALSE,
    is_vice_captain BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (team_id, player_id)
);

-- Tournaments
CREATE TABLE tournaments (
    tournament_id  UUID PRIMARY KEY,
    owner_user_id  UUID NOT NULL REFERENCES users(user_id),
    name           VARCHAR(120) NOT NULL,
    logo_media_id  UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    format         VARCHAR(32) NOT NULL, -- LEAGUE | ROUND_ROBIN | KNOCKOUT | GROUP_KNOCKOUT | CUSTOM
    start_date     DATE,
    end_date       DATE,
    venue          VARCHAR(150),
    overs_per_match SMALLINT,
    rules_config   JSONB NOT NULL DEFAULT '{}'::jsonb, -- points, NRR, qualification rules
    status         VARCHAR(24) NOT NULL DEFAULT 'DRAFT', -- DRAFT | ACTIVE | COMPLETED | ARCHIVED
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tournament_teams (
    tournament_id  UUID NOT NULL REFERENCES tournaments(tournament_id) ON DELETE CASCADE,
    team_id        UUID NOT NULL REFERENCES teams(team_id),
    group_name     VARCHAR(32),
    seed           SMALLINT,
    PRIMARY KEY (tournament_id, team_id)
);

-- Matches & Rules
CREATE TABLE matches (
    match_id        UUID PRIMARY KEY,
    owner_user_id   UUID NOT NULL REFERENCES users(user_id),
    tournament_id   UUID REFERENCES tournaments(tournament_id) ON DELETE SET NULL,
    title           VARCHAR(150) NOT NULL,
    team_a_id       UUID NOT NULL REFERENCES teams(team_id),
    team_b_id       UUID NOT NULL REFERENCES teams(team_id),
    venue           VARCHAR(150),
    match_date      TIMESTAMPTZ NOT NULL DEFAULT now(),
    format          VARCHAR(24) NOT NULL, -- T20 | ODI | TEST | T10 | CUSTOM
    category        VARCHAR(24) NOT NULL DEFAULT 'FRIENDLY', -- FRIENDLY | TOURNAMENT | PRACTICE
    ball_type       VARCHAR(16) NOT NULL DEFAULT 'TENNIS',   -- TENNIS | LEATHER | OTHER
    operating_mode  VARCHAR(16) NOT NULL DEFAULT 'PRO',      -- QUICK | PRO | ANALYTICS
    status          VARCHAR(24) NOT NULL DEFAULT 'SETUP',    -- SETUP | TOSS | LIVE | INNINGS_BREAK | PAUSED | COMPLETED | ABANDONED | NO_RESULT
    toss_winner_id  UUID REFERENCES teams(team_id),
    toss_decision   VARCHAR(8),                              -- BAT | BOWL
    winner_team_id  UUID REFERENCES teams(team_id),
    result_type     VARCHAR(32),                             -- RUNS | WICKETS | TIE | DRAW | SUPER_OVER | ABANDONED | NO_RESULT | FORFEIT | CONCEDED
    result_summary  TEXT,
    share_code      VARCHAR(16) UNIQUE,                      -- short public spectator slug
    is_public       BOOLEAN NOT NULL DEFAULT FALSE,
    weather_meta    JSONB,
    active_scorer_id UUID REFERENCES users(user_id),
    scorer_lease_until TIMESTAMPTZ,
    state_version   BIGINT NOT NULL DEFAULT 0,               -- optimistic concurrency
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (team_a_id <> team_b_id)
);
CREATE INDEX idx_matches_status ON matches(status, match_date DESC);
CREATE INDEX idx_matches_owner ON matches(owner_user_id, match_date DESC);
CREATE INDEX idx_matches_public ON matches(share_code) WHERE is_public;

CREATE TABLE match_rules (
    match_id        UUID PRIMARY KEY REFERENCES matches(match_id) ON DELETE CASCADE,
    schema_version  SMALLINT NOT NULL DEFAULT 1,
    rules_json      JSONB NOT NULL   -- full validated rules doc (see Doc 09 & Doc 15)
);

CREATE TABLE match_players (
    match_id        UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    team_id         UUID NOT NULL REFERENCES teams(team_id),
    player_id       UUID NOT NULL REFERENCES players(player_id),
    playing_status  VARCHAR(24) NOT NULL, -- PLAYING_XI | SUBSTITUTE | CONCUSSION_SUB | IMPACT_PLAYER
    batting_order   SMALLINT,
    is_captain      BOOLEAN NOT NULL DEFAULT FALSE,
    is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (match_id, team_id, player_id)
);

CREATE TABLE match_permissions (
    match_id        UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role            VARCHAR(24) NOT NULL, -- OWNER | SCORER | CO_SCORER | TEAM_MANAGER | SPECTATOR | TOURNAMENT_ADMIN
    granted_by      UUID REFERENCES users(user_id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (match_id, user_id)
);

CREATE TABLE fixtures (
    fixture_id      UUID PRIMARY KEY,
    tournament_id   UUID NOT NULL REFERENCES tournaments(tournament_id) ON DELETE CASCADE,
    match_id        UUID UNIQUE REFERENCES matches(match_id) ON DELETE SET NULL,
    stage           VARCHAR(32) NOT NULL, -- GROUP | LEAGUE | QF | SF | FINAL | PLAYOFF
    group_name      VARCHAR(32),
    round_no        SMALLINT NOT NULL,
    slot_no         SMALLINT NOT NULL,
    team_a_id       UUID REFERENCES teams(team_id),
    team_b_id       UUID REFERENCES teams(team_id),
    scheduled_at    TIMESTAMPTZ,
    venue           VARCHAR(150),
    officials_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
    next_fixture_id UUID REFERENCES fixtures(fixture_id),
    next_slot       CHAR(1) CHECK (next_slot IN ('A', 'B'))
);

-- Innings
CREATE TABLE innings (
    innings_id       UUID PRIMARY KEY,
    match_id         UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_no       SMALLINT NOT NULL,         -- 1, 2, 3, 4 (or 101+ for Super Overs)
    is_super_over    BOOLEAN NOT NULL DEFAULT FALSE,
    super_over_round SMALLINT,
    batting_team_id  UUID NOT NULL REFERENCES teams(team_id),
    bowling_team_id  UUID NOT NULL REFERENCES teams(team_id),
    target_runs      INTEGER,                   -- NULL for 1st innings / Test unrestricted
    revised_overs_balls INTEGER,                -- DLS/rain revised legal balls quota
    status           VARCHAR(24) NOT NULL DEFAULT 'NOT_STARTED', -- NOT_STARTED | LIVE | COMPLETED | DECLARED | FORFEITED
    end_reason       VARCHAR(32),               -- ALL_OUT | OVERS_COMPLETED | TARGET_REACHED | DECLARED | ABANDONED | FORFEIT
    is_follow_on     BOOLEAN NOT NULL DEFAULT FALSE,
    started_at       TIMESTAMPTZ,
    ended_at         TIMESTAMPTZ,
    UNIQUE (match_id, innings_no)
);

-- Event-Sourced Delivery Log (AUTHORITATIVE SOURCE OF TRUTH)
CREATE TABLE deliveries (
    delivery_id       UUID PRIMARY KEY,
    client_event_id   UUID NOT NULL UNIQUE,      -- Idempotency guarantee across offline retries
    innings_id        UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    seq_no            INTEGER NOT NULL,          -- Strict 1..N monotonic sequence per innings
    over_number       SMALLINT NOT NULL,         -- 0-indexed over (Over 1 = 0)
    ball_in_over_seq  SMALLINT NOT NULL,         -- includes illegal deliveries in this over
    legal_ball_no     INTEGER NOT NULL,          -- cumulative legal balls AFTER this delivery
    striker_id        UUID NOT NULL REFERENCES players(player_id),
    non_striker_id    UUID NOT NULL REFERENCES players(player_id),
    bowler_id         UUID NOT NULL REFERENCES players(player_id),
    bat_runs          SMALLINT NOT NULL DEFAULT 0 CHECK (bat_runs >= 0),
    is_four           BOOLEAN NOT NULL DEFAULT FALSE,
    is_six            BOOLEAN NOT NULL DEFAULT FALSE,
    extra_runs_total  SMALLINT NOT NULL DEFAULT 0 CHECK (extra_runs_total >= 0),
    penalty_runs      SMALLINT NOT NULL DEFAULT 0 CHECK (penalty_runs >= 0),
    total_runs        SMALLINT NOT NULL CHECK (total_runs >= 0),
    is_legal_delivery BOOLEAN NOT NULL,
    is_free_hit       BOOLEAN NOT NULL DEFAULT FALSE,
    is_overthrow      BOOLEAN NOT NULL DEFAULT FALSE,
    is_dead_ball      BOOLEAN NOT NULL DEFAULT FALSE,
    completed_runs    SMALLINT NOT NULL DEFAULT 0, -- physical runs run between wickets
    batters_crossed   BOOLEAN NOT NULL DEFAULT FALSE,
    commentary_auto   TEXT,
    commentary_manual TEXT,
    spatial_data      JSONB,                     -- optional {wagon: {angle, dist, zone}, pitch: {x, y, length, line}}
    scored_by_user_id UUID NOT NULL REFERENCES users(user_id),
    is_voided         BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE when undone/superseded (kept for audit)
    superseded_by_id  UUID REFERENCES deliveries(delivery_id),
    recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_deliveries_active_seq ON deliveries(innings_id, seq_no) WHERE NOT is_voided;
CREATE INDEX idx_deliveries_bowler ON deliveries(bowler_id) WHERE NOT is_voided;
CREATE INDEX idx_deliveries_striker ON deliveries(striker_id) WHERE NOT is_voided;

CREATE TABLE extras (
    extra_id     UUID PRIMARY KEY,
    delivery_id  UUID NOT NULL REFERENCES deliveries(delivery_id) ON DELETE CASCADE,
    extra_type   VARCHAR(16) NOT NULL, -- WIDE | NO_BALL | BYE | LEG_BYE | PENALTY_BATTING | PENALTY_FIELDING
    runs         SMALLINT NOT NULL CHECK (runs >= 0),
    penalty_part SMALLINT NOT NULL DEFAULT 0,
    run_part     SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_extras_delivery ON extras(delivery_id);

CREATE TABLE wickets (
    wicket_id         UUID PRIMARY KEY,
    delivery_id       UUID NOT NULL UNIQUE REFERENCES deliveries(delivery_id) ON DELETE CASCADE,
    player_out_id     UUID NOT NULL REFERENCES players(player_id),
    dismissal_type    VARCHAR(24) NOT NULL, -- BOWLED | CAUGHT | CAUGHT_AND_BOWLED | LBW | STUMPED | HIT_WICKET | RUN_OUT | OBSTRUCTING_FIELD | HIT_BALL_TWICE | TIMED_OUT | RETIRED_OUT | RETIRED_HURT
    credited_to_bowler BOOLEAN NOT NULL,
    fielder_1_id      UUID REFERENCES players(player_id),
    fielder_2_id      UUID REFERENCES players(player_id), -- relay run-out assist
    end_dismissed     VARCHAR(12),          -- STRIKER | NON_STRIKER
    incoming_batter_id UUID REFERENCES players(player_id),
    notes             TEXT
);

-- Non-delivery lifecycle events
CREATE TABLE match_events (
    event_id      UUID PRIMARY KEY,
    client_event_id UUID UNIQUE,
    match_id      UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_id    UUID REFERENCES innings(innings_id) ON DELETE CASCADE,
    event_type    VARCHAR(32) NOT NULL, -- TOSS | INNINGS_START | DECLARATION | RAIN_DELAY | DLS_REVISION | RETIRED_RETURN | SUB_CHANGED | SUPER_OVER_START | PENALTY_EVENT | MATCH_END
    payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
    actor_user_id UUID NOT NULL REFERENCES users(user_id),
    occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_match_events_match ON match_events(match_id, occurred_at);

-- Immutable Correction Audit Log
CREATE TABLE correction_audit (
    audit_id      UUID PRIMARY KEY,
    match_id      UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_id    UUID REFERENCES innings(innings_id) ON DELETE CASCADE,
    action        VARCHAR(24) NOT NULL, -- UNDO_LAST | EDIT_DELIVERY | SWAP_STRIKE | CHANGE_BOWLER | CHANGE_BATTER | RESTORE_STATE
    target_delivery_id UUID REFERENCES deliveries(delivery_id),
    before_json   JSONB,
    after_json    JSONB,
    reason        TEXT,
    actor_user_id UUID NOT NULL REFERENCES users(user_id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fast Read-Model Projections (rebuilt deterministically inside TX)
CREATE TABLE innings_snapshots (
    innings_id        UUID PRIMARY KEY REFERENCES innings(innings_id) ON DELETE CASCADE,
    total_runs        INTEGER NOT NULL DEFAULT 0,
    wickets_lost      SMALLINT NOT NULL DEFAULT 0,
    legal_balls       INTEGER NOT NULL DEFAULT 0,
    extras_byes       SMALLINT NOT NULL DEFAULT 0,
    extras_leg_byes   SMALLINT NOT NULL DEFAULT 0,
    extras_wides      SMALLINT NOT NULL DEFAULT 0,
    extras_no_balls   SMALLINT NOT NULL DEFAULT 0,
    extras_penalties  SMALLINT NOT NULL DEFAULT 0,
    striker_id        UUID,
    non_striker_id    UUID,
    current_bowler_id UUID,
    next_ball_free_hit BOOLEAN NOT NULL DEFAULT FALSE,
    last_completed_bowler_id UUID,
    last_seq_no       INTEGER NOT NULL DEFAULT 0,
    current_over_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE batting_stats (
    innings_id    UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    player_id     UUID NOT NULL REFERENCES players(player_id),
    batting_order SMALLINT,
    runs          SMALLINT NOT NULL DEFAULT 0,
    balls_faced   SMALLINT NOT NULL DEFAULT 0,
    fours         SMALLINT NOT NULL DEFAULT 0,
    sixes         SMALLINT NOT NULL DEFAULT 0,
    dots          SMALLINT NOT NULL DEFAULT 0,
    is_out        BOOLEAN NOT NULL DEFAULT FALSE,
    is_retired_hurt BOOLEAN NOT NULL DEFAULT FALSE,
    dismissal_text TEXT,
    PRIMARY KEY (innings_id, player_id)
);

CREATE TABLE bowling_stats (
    innings_id       UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    player_id        UUID NOT NULL REFERENCES players(player_id),
    legal_balls      INTEGER NOT NULL DEFAULT 0,
    maidens          SMALLINT NOT NULL DEFAULT 0,
    runs_conceded    SMALLINT NOT NULL DEFAULT 0,
    wickets          SMALLINT NOT NULL DEFAULT 0,
    wides            SMALLINT NOT NULL DEFAULT 0,
    no_balls         SMALLINT NOT NULL DEFAULT 0,
    dots             SMALLINT NOT NULL DEFAULT 0,
    fours_conceded   SMALLINT NOT NULL DEFAULT 0,
    sixes_conceded   SMALLINT NOT NULL DEFAULT 0,
    PRIMARY KEY (innings_id, player_id)
);

CREATE TABLE partnerships (
    partnership_id UUID PRIMARY KEY,
    innings_id     UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    wicket_no      SMALLINT NOT NULL,       -- 1 = opening stand, 2 = 2nd wicket, etc.
    batter_a_id    UUID NOT NULL REFERENCES players(player_id),
    batter_b_id    UUID NOT NULL REFERENCES players(player_id),
    runs           SMALLINT NOT NULL DEFAULT 0,
    legal_balls    SMALLINT NOT NULL DEFAULT 0,
    batter_a_runs  SMALLINT NOT NULL DEFAULT 0,
    batter_b_runs  SMALLINT NOT NULL DEFAULT 0,
    extras_runs    SMALLINT NOT NULL DEFAULT 0,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    started_ball   INTEGER NOT NULL,
    ended_ball     INTEGER
);

CREATE TABLE fall_of_wickets (
    innings_id     UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    wicket_no      SMALLINT NOT NULL,
    player_out_id  UUID NOT NULL REFERENCES players(player_id),
    team_score     INTEGER NOT NULL,
    legal_balls    INTEGER NOT NULL,
    delivery_id    UUID NOT NULL REFERENCES deliveries(delivery_id),
    PRIMARY KEY (innings_id, wicket_no)
);

-- Transactional Outbox for Push / Email / Exports
CREATE TABLE notification_outbox (
    outbox_id      UUID PRIMARY KEY,
    channel        VARCHAR(24) NOT NULL, -- WEB_PUSH | FCM | EMAIL
    recipient_ref  TEXT NOT NULL,
    payload        JSONB NOT NULL,
    status         VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | PROCESSING | SENT | FAILED
    attempts       SMALLINT NOT NULL DEFAULT 0,
    next_retry_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_error     TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_outbox_pending ON notification_outbox(next_retry_at) WHERE status = 'PENDING';

-- Web Push Subscriptions
CREATE TABLE push_subscriptions (
    sub_id         UUID PRIMARY KEY,
    user_id        UUID REFERENCES users(user_id) ON DELETE CASCADE,
    platform       VARCHAR(16) NOT NULL, -- WEB_PUSH | FCM | APNS
    endpoint_token TEXT NOT NULL UNIQUE,
    p256dh         TEXT,
    auth_secret    TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 4. Critical Integrity Rules & Reconciliation

1. **Zero Float Overs**: Every ball counter in Postgres (`legal_balls`, `revised_overs_balls`, `started_ball`, `ended_ball`) is strictly `INTEGER`.
2. **Score Reconciliation Invariant** (checked nightly & in integration tests):
   `innings_snapshots.total_runs = SUM(batting_stats.runs) + extras_byes + extras_leg_byes + extras_wides + extras_no_balls + extras_penalties`
3. **Voided Deliveries**: Undo marks `is_voided = TRUE` instead of `DELETE` so `correction_audit` foreign keys remain intact and full history is inspectable.
4. **LISTEN/NOTIFY Channel**:
   After every snapshot update commit:
   `SELECT pg_notify('match_updates', json_build_object('matchId', m_id, 'version', ver)::text);`
5. **Growth & Partitioning Strategy**:
   At 1M+ deliveries (~10,000 ODI innings), range-partition `deliveries` by `recorded_at` quarter or keep a clean hot-table index (`WHERE NOT is_voided`). Under 5M rows, a single Postgres 16 table with proper partial indexes performs in single-digit milliseconds!

---

## 5. Career Stats Materialized View Example
```sql
CREATE MATERIALIZED VIEW mv_player_batting_career AS
SELECT
    bs.player_id,
    m.format,
    COUNT(DISTINCT m.match_id) AS matches,
    COUNT(bs.innings_id) AS innings,
    SUM(bs.runs) AS runs,
    MAX(bs.runs) AS highest_score,
    SUM(bs.balls_faced) AS balls_faced,
    SUM(bs.fours) AS fours,
    SUM(bs.sixes) AS sixes,
    SUM(CASE WHEN NOT bs.is_out THEN 1 ELSE 0 END) AS not_outs,
    SUM(CASE WHEN bs.runs >= 100 THEN 1 ELSE 0 END) AS hundreds,
    SUM(CASE WHEN bs.runs BETWEEN 50 AND 99 THEN 1 ELSE 0 END) AS fifties
FROM batting_stats bs
JOIN innings i ON i.innings_id = bs.innings_id AND NOT i.is_super_over
JOIN matches m ON m.match_id = i.match_id
GROUP BY bs.player_id, m.format;

CREATE UNIQUE INDEX idx_mv_bat_career ON mv_player_batting_career(player_id, format);
```
Refreshed on match completion via `REFRESH MATERIALIZED VIEW CONCURRENTLY mv_player_batting_career;`.

---

## 6. Implementation Checklist
- [ ] Add `V1__initial_schema.sql` and `V2__materialized_views.sql` to `src/main/resources/db/migration/`.
- [ ] Validate schema on startup (`spring.jpa.hibernate.ddl-auto=validate`).
- [ ] Write Testcontainers reconciliation query tests confirming zero drift between `deliveries` and projection tables.
- [ ] Enable automated `pg_dump` backup script documented in [27-devops-security-deployment-and-roadmap.md](file:///d:/Umpier/docs/27-devops-security-deployment-and-roadmap.md).

