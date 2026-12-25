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
