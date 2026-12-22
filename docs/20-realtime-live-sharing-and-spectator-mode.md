# 20 — Real-Time Live Sharing, WebSocket & Spectator Mode

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [19-offline-first-sync-and-conflict-resolution.md](file:///d:/Umpier/docs/19-offline-first-sync-and-conflict-resolution.md) · Next: [21-statistics-engine-and-advanced-analytics.md](file:///d:/Umpier/docs/21-statistics-engine-and-advanced-analytics.md)

## 1. Real-Time Architecture (Zero Redis Required!)

```mermaid
flowchart LR
    Scorer["Scorer Device"] -->|"HTTPS Sync"| SB1["Spring Boot Node 1"]
    SB1 -->|"Commit + pg_notify('match_updates')"| PG[("PostgreSQL 16+")]
    PG -->|"LISTEN match_updates"| L1["Node 1 Listener"]
    PG -->|"LISTEN match_updates"| L2["Node 2 Listener"]
    L1 -->|"STOMP /topic/matches/{id}"| S1["Spectators (Node 1)"]
    L2 -->|"STOMP /topic/matches/{id}"| S2["Spectators (Node 2)"]
```

Using **PostgreSQL `LISTEN/NOTIFY`**:
- Works out of the box on a single instance **and** scales cleanly across multiple Spring Boot replicas with **zero Redis cluster**!
- *(Future upgrade path: swap `PgNotifyBridge` behind `RealtimeEventBus` interface for Redis Pub/Sub if scaling past ~50K concurrent sockets.)*
- **Payload Rule**: Never stuff massive full scorecards inside `pg_notify` (Postgres has an `8000`-byte `NOTIFY` cap!). Send a tiny notification `{ matchId, shareCode, stateVersion, eventKind }`, then each replica fetches the compact canonical JSON once (cached briefly per `stateVersion` in Caffeine in-memory cache!) and fans out to all subscribed spectators.

---

## 2. STOMP WebSocket Destinations

| Endpoint / Topic | Auth | Payload |
|---|---|---|
| Handshake: `wss://api.umpier.app/ws` | Optional (guest/public allowed for public matches) | STOMP v1.2 |
| `/topic/matches/{shareCode}` | Public if `is_public`, else JWT w/ role | Compact live match state delta (score, overs, active pair, bowler, last over strip, `stateVersion`) |
| `/topic/matches/{shareCode}/commentary` | Same | New commentary entry (`deliveryId`, over label, auto/manual text, badge) |
| `/topic/matches/{shareCode}/control` | Auth required | Lease changes (`LEASE_TAKEN`, `SCORER_ACTIVE`) |
| `/topic/tournaments/{tournamentId}` | Public/Auth | Updated points table & fixture status notifications |

### Graceful Fallback When WebSocket Is Blocked (Corporate / College Wi-Fi!)
1. Primary: Native WebSocket STOMP with auto-reconnect (`1s → 2s → 5s → 15s`) + heartbeat (`15s`).
2. Fallback after 3 failed upgrades: Conditional HTTP polling (`GET /api/v1/public/matches/{shareCode}?sinceVersion=42`) returning **`304 Not Modified`** when unchanged (~200 bytes!) every `5s` while tab is visible (pauses automatically when `document.hidden`!).

---

## 3. Public Share Link, QR Code & Social Sharing

- Each match gets a clean, non-guessable short slug: `umpier.app/live/cw-mi-8k4p` (stored in `matches.share_code`, unique index).
- Owner toggles **Public Live Link** ON/OFF instantly (`is_public` boolean).
- **One-Tap Share Panel**:
  - **Copy Link**
  - **WhatsApp** (`https://wa.me/?text=LIVE:+CW+142/4+(17.3)+vs+MI+...`)
  - **Telegram** (`https://t.me/share/url?url=...`)
  - **Native Web Share API** (Mobile OS share sheet)
  - **Live QR Code** (rendered client-side — stick it on the pavilion desk so spectators scan & follow!)
  - **Dynamic Open Graph Card** (server-rendered meta tags for `/live/:shareCode` so WhatsApp/Telegram link previews show live score & teams!).

---

## 4. Spectator Mode Read-Only UI (`/live/:shareCode`)

**Zero scoring controls rendered or authorized.**
Tabs:
1. **Live** — Hero score, CRR/RRR/Projected, Target bar, Current Batting & Bowling, This Over chips, live ball-by-ball mini feed.
2. **Scorecard** — Full Batting, Bowling, Extras, FOW, Partnerships.
3. **Commentary** — Reverse-chronological filterable feed (`All` · `Wickets` · `4s & 6s` · `Overs`).
4. **Charts** — Manhattan, Worm, Run Rate comparison, Phase splits.
5. **Info** — Venue, toss, Playing XI, match rules summary.

*Bonus*: Toggleable **"Live Match Sound / Milestone Alerts"** (optional chime on Wicket/6/50/100) and **Data Saver Mode** for spectators on weak 3G!

---

## 5. Broadcast / Projector Overlay (`/overlay/:shareCode`)
Clean, transparent-background-capable horizontal scoreboard strip (ideal for Windows second monitor at a ground, TV kiosk, or OBS Studio Browser Source for YouTube live streams!).
- Auto-updates live over WebSocket.
- Customizable team colors, font scale, and bottom-bar ticker vs corner bug layout.

---

## 6. High-Traffic Protection
- **Caffeine short-TTL cache (`1s` keyed by `shareCode + stateVersion`)** ensures 10,000 spectators joining the college final trigger **1 Postgres read per ball**, not 10,000!
- Bucket4j rate limiting on public REST endpoints (`60 req/min/IP`).
- Strict DTO projection: **never** serialize emails, phone numbers, internal user UUIDs, or draft private matches on `/public/**`.

---

## 7. Implementation Checklist
- [ ] Implement `PgNotifyBridge` using a dedicated JDBC `LISTEN` connection with auto-reconnect.
- [ ] Configure Spring STOMP `/ws` broker + CORS + graceful polling fallback hook in `packages/api-client`.
- [ ] Build `/live/:shareCode` spectator view + QR generator + WhatsApp/Telegram/Web Share buttons.
- [ ] Build `/overlay/:shareCode` broadcast ticker for Windows TV/OBS.
- [ ] Load-test 1,000 concurrent spectator WebSocket subscriptions in staging.

