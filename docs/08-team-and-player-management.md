# 08 — Team & Player Management

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [07-dashboard-and-navigation.md](file:///d:/Umpier/docs/07-dashboard-and-navigation.md) · Next: [09-match-setup-formats-and-rules-engine.md](file:///d:/Umpier/docs/09-match-setup-formats-and-rules-engine.md)

## 1. Team Management

### 1.1 Team Schema & Validation
| Field | Validation | Example |
|---|---|---|
| `name` | 2–100 chars, required | `Chennai Warriors` |
| `short_name` | 2–6 chars uppercase (auto-suggested from initials) | `CW` |
| `logo_media_id` | Optional image (client crops square, compresses to WebP ≤ 256 KB) | Uploaded crest or auto-generated color monogram |
| `home_ground` | Optional, max 150 chars | `Chepauk Nets` |
| `category` | `CLUB` \| `COLLEGE` \| `SCHOOL` \| `STREET` \| `CORPORATE` | `CLUB` |
| `captain_id` | Must belong to team squad (nullable) | Player UUID |
| `vice_captain_id` | Must belong to team squad & `!= captain_id` | Player UUID |

### 1.2 Capabilities
- **Create, Edit, Archive (soft-delete)**: Teams referenced by historical matches are **never hard-deleted** — `is_archived = true` preserves scorecard integrity.
- **Reusable Squads & Saved Combinations**: Save multiple lineups (e.g., *"Weekend XI"*, *"Box Cricket 7"*) as quick presets inside `team_players.default_order`.
- **Quick-Create Inline During Match Setup**: For street/casual matches, users can type `"Team A"` + `"Team B"` and quickly add player names on one screen without visiting the Teams module!
- **Import Players**: Copy players from any previous match or another team owned by the user in two taps.
- **Bulk Paste Import** (killer Windows/Tournament feature): Paste a CSV or newline-separated player list (`Name, Jersey, Role`) to populate a squad in seconds.

---

## 2. Player Management

### 2.1 Player Profile Fields
| Field | Values |
|---|---|
| `full_name` | 1–100 chars (required) |
| `photo_media_id` | Optional compressed avatar (`bytea` in Postgres via `MediaStoragePort`) |
| `jersey_number` | Integer `0–999` (stored per team in `team_players` so a player can wear different numbers across teams!) |
| `batting_style` | `RIGHT_HAND` \| `LEFT_HAND` |
| `bowling_style` | `NONE` \| `RIGHT_ARM_FAST` \| `RIGHT_ARM_MEDIUM` \| `RIGHT_ARM_OFF_SPIN` \| `RIGHT_ARM_LEG_SPIN` \| `LEFT_ARM_FAST` \| `LEFT_ARM_MEDIUM` \| `LEFT_ARM_ORTHODOX` \| `LEFT_ARM_WRIST_SPIN` |
| `primary_role` | `BATTER` \| `BOWLER` \| `ALL_ROUNDER` \| `WICKETKEEPER` |
| `status` | `ACTIVE` \| `SUBSTITUTE` \| `INACTIVE` |

### 2.2 Automatic Career Stats & Deduplication
- Career stats (matches, runs, SR, average, wickets, economy, catches, run-outs, stumpings) are **never manually typed** — they are aggregated directly from recorded deliveries via `mv_player_batting_career` & `mv_player_bowling_career` in Postgres.
- **Smart Duplicate Detection**: When adding `"Rohit S"`, trigram search (`pg_trgm`) suggests existing matches from your directory so you don't accidentally split a player's career across two profiles.
- **Merge Players Utility**: Owner/Admin can merge duplicate player records atomically (rewires `team_players`, `match_players`, `deliveries`, `wickets`, recalculates affected snapshots).
- **Claimable Profiles (Future-Friendly)**: `players.claimed_user_id` lets a real player register later and link their historical grassroots stats via an invite code approved by the team manager.

---

## 3. Offline Team & Player Creation
- Both teams and players use client-generated **UUIDv7** IDs so a scorer can create a brand-new team and 11 players completely offline at the ground and immediately start scoring.
- On reconnect, the outbox pushes `CREATE_TEAM` → `CREATE_PLAYER` → `ADD_TO_TEAM` → `CREATE_MATCH` → `DELIVERIES` in strict topological dependency order!

---

## 4. Implementation Checklist
- [ ] Build Team CRUD + Archive + Logo cropper/WebP compressor.
- [ ] Build Player CRUD + `pg_trgm` fuzzy search + duplicate warning banner.
- [ ] Build Bulk Paste CSV player importer for Windows/Tournament organizers.
- [ ] Implement topological offline sync ordering (teams/players before matches/deliveries).
- [ ] Add player profile detail page with tabs: *Overview* · *Batting* · *Bowling* · *Fielding* · *Match Log*.

