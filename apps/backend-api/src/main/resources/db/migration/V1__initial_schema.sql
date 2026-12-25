-- Umpier PostgreSQL 16+ Unified Schema (V1)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE media_assets (
    media_id      UUID PRIMARY KEY,
    owner_user_id UUID,
    mime_type     VARCHAR(64) NOT NULL,
    byte_size     INTEGER NOT NULL CHECK (byte_size <= 524288),
    sha256_hex    CHAR(64) NOT NULL,
    storage_kind  VARCHAR(16) NOT NULL DEFAULT 'POSTGRES',
    s3_key        TEXT,
    bytes         BYTEA,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    user_id         UUID PRIMARY KEY,
    display_name    VARCHAR(100) NOT NULL,
    email           CITEXT UNIQUE,
    password_hash   TEXT,
    auth_provider   VARCHAR(24) NOT NULL DEFAULT 'LOCAL',
    provider_sub    TEXT,
    avatar_media_id UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    is_guest        BOOLEAN NOT NULL DEFAULT FALSE,
    default_mode    VARCHAR(24) NOT NULL DEFAULT 'PRO',
    preferences     JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    token_id     UUID PRIMARY KEY,
    user_id      UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash   CHAR(64) NOT NULL UNIQUE,
    device_name  VARCHAR(120),
    family_id    UUID NOT NULL,
    revoked_at   TIMESTAMPTZ,
    expires_at   TIMESTAMPTZ NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_user ON refresh_tokens(user_id) WHERE revoked_at IS NULL;

CREATE TABLE password_reset_tokens (
    reset_id    UUID PRIMARY KEY,
    user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE teams (
    team_id         UUID PRIMARY KEY,
    owner_user_id   UUID NOT NULL REFERENCES users(user_id),
    name            VARCHAR(100) NOT NULL,
    short_name      VARCHAR(10) NOT NULL,
    logo_media_id   UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    home_ground     VARCHAR(150),
    category        VARCHAR(32) NOT NULL DEFAULT 'CLUB',
    captain_id      UUID,
    vice_captain_id UUID,
    is_archived     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_teams_owner ON teams(owner_user_id) WHERE NOT is_archived;
CREATE INDEX idx_teams_name_trgm ON teams USING GIN (name gin_trgm_ops);

CREATE TABLE players (
    player_id       UUID PRIMARY KEY,
    owner_user_id   UUID NOT NULL REFERENCES users(user_id),
    claimed_user_id UUID REFERENCES users(user_id),
    full_name       VARCHAR(100) NOT NULL,
    photo_media_id  UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    batting_style   VARCHAR(16) NOT NULL DEFAULT 'RIGHT_HAND',
    bowling_style   VARCHAR(32) NOT NULL DEFAULT 'NONE',
    primary_role    VARCHAR(24) NOT NULL DEFAULT 'ALL_ROUNDER',
    status          VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_players_owner ON players(owner_user_id);
CREATE INDEX idx_players_name_trgm ON players USING GIN (full_name gin_trgm_ops);

CREATE TABLE team_players (
    team_id         UUID NOT NULL REFERENCES teams(team_id) ON DELETE CASCADE,
    player_id       UUID NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    jersey_number   SMALLINT CHECK (jersey_number BETWEEN 0 AND 999),
    default_order   SMALLINT,
    is_captain      BOOLEAN NOT NULL DEFAULT FALSE,
    is_vice_captain BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (team_id, player_id)
);

CREATE TABLE tournaments (
    tournament_id   UUID PRIMARY KEY,
    owner_user_id   UUID NOT NULL REFERENCES users(user_id),
    name            VARCHAR(120) NOT NULL,
    logo_media_id   UUID REFERENCES media_assets(media_id) ON DELETE SET NULL,
    format          VARCHAR(32) NOT NULL,
    start_date      DATE,
    end_date        DATE,
    venue           VARCHAR(150),
    overs_per_match SMALLINT,
    rules_config    JSONB NOT NULL DEFAULT '{}'::jsonb,
    status          VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tournament_teams (
    tournament_id UUID NOT NULL REFERENCES tournaments(tournament_id) ON DELETE CASCADE,
    team_id       UUID NOT NULL REFERENCES teams(team_id),
    group_name    VARCHAR(32),
    seed          SMALLINT,
    PRIMARY KEY (tournament_id, team_id)
);

CREATE TABLE matches (
    match_id           UUID PRIMARY KEY,
    owner_user_id      UUID NOT NULL REFERENCES users(user_id),
    tournament_id      UUID REFERENCES tournaments(tournament_id) ON DELETE SET NULL,
    title              VARCHAR(150) NOT NULL,
    team_a_id          UUID NOT NULL REFERENCES teams(team_id),
    team_b_id          UUID NOT NULL REFERENCES teams(team_id),
    venue              VARCHAR(150),
    match_date         TIMESTAMPTZ NOT NULL DEFAULT now(),
    format             VARCHAR(24) NOT NULL,
    category           VARCHAR(24) NOT NULL DEFAULT 'FRIENDLY',
    ball_type          VARCHAR(16) NOT NULL DEFAULT 'TENNIS',
    operating_mode     VARCHAR(16) NOT NULL DEFAULT 'PRO',
    status             VARCHAR(24) NOT NULL DEFAULT 'SETUP',
    toss_winner_id     UUID REFERENCES teams(team_id),
    toss_decision      VARCHAR(8),
    winner_team_id     UUID REFERENCES teams(team_id),
    result_type        VARCHAR(32),
    result_summary     TEXT,
    share_code         VARCHAR(16) UNIQUE,
    is_public          BOOLEAN NOT NULL DEFAULT FALSE,
    is_custom_rules    BOOLEAN NOT NULL DEFAULT FALSE,
    weather_meta       JSONB,
    active_scorer_id   UUID REFERENCES users(user_id),
    scorer_lease_until TIMESTAMPTZ,
    state_version      BIGINT NOT NULL DEFAULT 0,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (team_a_id <> team_b_id)
);
CREATE INDEX idx_matches_status ON matches(status, match_date DESC);
CREATE INDEX idx_matches_owner ON matches(owner_user_id, match_date DESC);
CREATE INDEX idx_matches_public ON matches(share_code) WHERE is_public;

CREATE TABLE match_rules (
    match_id       UUID PRIMARY KEY REFERENCES matches(match_id) ON DELETE CASCADE,
    schema_version SMALLINT NOT NULL DEFAULT 1,
    rules_json     JSONB NOT NULL
);

CREATE TABLE match_players (
    match_id        UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    team_id         UUID NOT NULL REFERENCES teams(team_id),
    player_id       UUID NOT NULL REFERENCES players(player_id),
    playing_status  VARCHAR(24) NOT NULL,
    batting_order   SMALLINT,
    is_captain      BOOLEAN NOT NULL DEFAULT FALSE,
    is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (match_id, team_id, player_id)
);

CREATE TABLE match_permissions (
    match_id   UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role       VARCHAR(24) NOT NULL,
    granted_by UUID REFERENCES users(user_id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (match_id, user_id)
);

CREATE TABLE fixtures (
    fixture_id      UUID PRIMARY KEY,
    tournament_id   UUID NOT NULL REFERENCES tournaments(tournament_id) ON DELETE CASCADE,
    match_id        UUID UNIQUE REFERENCES matches(match_id) ON DELETE SET NULL,
    stage           VARCHAR(32) NOT NULL,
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

CREATE TABLE innings (
    innings_id          UUID PRIMARY KEY,
    match_id            UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_no          SMALLINT NOT NULL,
    is_super_over       BOOLEAN NOT NULL DEFAULT FALSE,
    super_over_round    SMALLINT,
    batting_team_id     UUID NOT NULL REFERENCES teams(team_id),
    bowling_team_id     UUID NOT NULL REFERENCES teams(team_id),
    target_runs         INTEGER,
    revised_overs_balls INTEGER,
    status              VARCHAR(24) NOT NULL DEFAULT 'NOT_STARTED',
    end_reason          VARCHAR(32),
    is_follow_on        BOOLEAN NOT NULL DEFAULT FALSE,
    started_at          TIMESTAMPTZ,
    ended_at            TIMESTAMPTZ,
    UNIQUE (match_id, innings_no)
);

CREATE TABLE deliveries (
    delivery_id       UUID PRIMARY KEY,
    client_event_id   UUID NOT NULL UNIQUE,
    innings_id        UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    seq_no            INTEGER NOT NULL,
    over_number       SMALLINT NOT NULL,
    ball_in_over_seq  SMALLINT NOT NULL,
    legal_ball_no     INTEGER NOT NULL,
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
    completed_runs    SMALLINT NOT NULL DEFAULT 0,
    batters_crossed   BOOLEAN NOT NULL DEFAULT FALSE,
    commentary_auto   TEXT,
    commentary_manual TEXT,
    spatial_data      JSONB,
    event_payload     JSONB NOT NULL,
    scored_by_user_id UUID NOT NULL REFERENCES users(user_id),
    is_voided         BOOLEAN NOT NULL DEFAULT FALSE,
    superseded_by_id  UUID REFERENCES deliveries(delivery_id),
    recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_deliveries_active_seq ON deliveries(innings_id, seq_no) WHERE NOT is_voided;
CREATE INDEX idx_deliveries_bowler ON deliveries(bowler_id) WHERE NOT is_voided;
CREATE INDEX idx_deliveries_striker ON deliveries(striker_id) WHERE NOT is_voided;

CREATE TABLE extras (
    extra_id     UUID PRIMARY KEY,
    delivery_id  UUID NOT NULL REFERENCES deliveries(delivery_id) ON DELETE CASCADE,
    extra_type   VARCHAR(24) NOT NULL,
    runs         SMALLINT NOT NULL CHECK (runs >= 0),
    penalty_part SMALLINT NOT NULL DEFAULT 0,
    run_part     SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_extras_delivery ON extras(delivery_id);

CREATE TABLE wickets (
    wicket_id          UUID PRIMARY KEY,
    delivery_id        UUID NOT NULL UNIQUE REFERENCES deliveries(delivery_id) ON DELETE CASCADE,
    player_out_id      UUID NOT NULL REFERENCES players(player_id),
    dismissal_type     VARCHAR(24) NOT NULL,
    credited_to_bowler BOOLEAN NOT NULL,
    fielder_1_id       UUID REFERENCES players(player_id),
    fielder_2_id       UUID REFERENCES players(player_id),
    end_dismissed      VARCHAR(12),
    incoming_batter_id UUID REFERENCES players(player_id),
    notes              TEXT
);

CREATE TABLE match_events (
    event_id        UUID PRIMARY KEY,
    client_event_id UUID UNIQUE,
    match_id        UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_id      UUID REFERENCES innings(innings_id) ON DELETE CASCADE,
    event_type      VARCHAR(32) NOT NULL,
    payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
    actor_user_id   UUID NOT NULL REFERENCES users(user_id),
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_match_events_match ON match_events(match_id, occurred_at);

CREATE TABLE correction_audit (
    audit_id           UUID PRIMARY KEY,
    match_id           UUID NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_id         UUID REFERENCES innings(innings_id) ON DELETE CASCADE,
    action             VARCHAR(24) NOT NULL,
    target_delivery_id UUID REFERENCES deliveries(delivery_id),
    before_json        JSONB,
    after_json         JSONB,
    reason             TEXT,
    actor_user_id      UUID NOT NULL REFERENCES users(user_id),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE innings_snapshots (
    innings_id               UUID PRIMARY KEY REFERENCES innings(innings_id) ON DELETE CASCADE,
    total_runs               INTEGER NOT NULL DEFAULT 0,
    wickets_lost             SMALLINT NOT NULL DEFAULT 0,
    legal_balls              INTEGER NOT NULL DEFAULT 0,
    extras_byes              SMALLINT NOT NULL DEFAULT 0,
    extras_leg_byes          SMALLINT NOT NULL DEFAULT 0,
    extras_wides             SMALLINT NOT NULL DEFAULT 0,
    extras_no_balls          SMALLINT NOT NULL DEFAULT 0,
    extras_penalties         SMALLINT NOT NULL DEFAULT 0,
    striker_id               UUID,
    non_striker_id           UUID,
    current_bowler_id        UUID,
    next_ball_free_hit       BOOLEAN NOT NULL DEFAULT FALSE,
    last_completed_bowler_id UUID,
    last_seq_no              INTEGER NOT NULL DEFAULT 0,
    current_over_summary     JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE batting_stats (
    innings_id      UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    player_id       UUID NOT NULL REFERENCES players(player_id),
    batting_order   SMALLINT,
    runs            SMALLINT NOT NULL DEFAULT 0,
    balls_faced     SMALLINT NOT NULL DEFAULT 0,
    fours           SMALLINT NOT NULL DEFAULT 0,
    sixes           SMALLINT NOT NULL DEFAULT 0,
    dots            SMALLINT NOT NULL DEFAULT 0,
    is_out          BOOLEAN NOT NULL DEFAULT FALSE,
    is_retired_hurt BOOLEAN NOT NULL DEFAULT FALSE,
    dismissal_text  TEXT,
    PRIMARY KEY (innings_id, player_id)
);

CREATE TABLE bowling_stats (
    innings_id     UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    player_id      UUID NOT NULL REFERENCES players(player_id),
    legal_balls    INTEGER NOT NULL DEFAULT 0,
    maidens        SMALLINT NOT NULL DEFAULT 0,
    runs_conceded  SMALLINT NOT NULL DEFAULT 0,
    wickets        SMALLINT NOT NULL DEFAULT 0,
    wides          SMALLINT NOT NULL DEFAULT 0,
    no_balls       SMALLINT NOT NULL DEFAULT 0,
    dots           SMALLINT NOT NULL DEFAULT 0,
    fours_conceded SMALLINT NOT NULL DEFAULT 0,
    sixes_conceded SMALLINT NOT NULL DEFAULT 0,
    PRIMARY KEY (innings_id, player_id)
);

CREATE TABLE partnerships (
    partnership_id UUID PRIMARY KEY,
    innings_id     UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    wicket_no      SMALLINT NOT NULL,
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
    innings_id    UUID NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    wicket_no     SMALLINT NOT NULL,
    player_out_id UUID NOT NULL REFERENCES players(player_id),
    team_score    INTEGER NOT NULL,
    legal_balls   INTEGER NOT NULL,
    delivery_id   UUID NOT NULL REFERENCES deliveries(delivery_id),
    PRIMARY KEY (innings_id, wicket_no)
);

CREATE TABLE notification_outbox (
    outbox_id     UUID PRIMARY KEY,
    channel       VARCHAR(24) NOT NULL,
    recipient_ref TEXT NOT NULL,
    payload       JSONB NOT NULL,
    status        VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    attempts      SMALLINT NOT NULL DEFAULT 0,
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_error    TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_outbox_pending ON notification_outbox(next_retry_at) WHERE status = 'PENDING';

CREATE TABLE push_subscriptions (
    sub_id         UUID PRIMARY KEY,
    user_id        UUID REFERENCES users(user_id) ON DELETE CASCADE,
    platform       VARCHAR(16) NOT NULL,
    endpoint_token TEXT NOT NULL UNIQUE,
    p256dh         TEXT,
    auth_secret    TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
