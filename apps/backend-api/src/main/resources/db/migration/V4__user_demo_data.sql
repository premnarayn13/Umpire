-- Per-user isolated demo data tracking & cleanup (V4)
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS demo_seeded BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE players
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE matches
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tournaments
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_teams_owner_demo ON teams(owner_user_id) WHERE is_demo;
CREATE INDEX IF NOT EXISTS idx_players_owner_demo ON players(owner_user_id) WHERE is_demo;
CREATE INDEX IF NOT EXISTS idx_matches_owner_demo ON matches(owner_user_id) WHERE is_demo;
CREATE INDEX IF NOT EXISTS idx_tournaments_owner_demo ON tournaments(owner_user_id) WHERE is_demo;

