# 24 — Exports (PDF/Excel/CSV), Notifications, Match Replay & Utilities

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [23-voice-scoring-commentary-and-rain-dls.md](file:///d:/Umpier/docs/23-voice-scoring-commentary-and-rain-dls.md) · Next: [25-api-contract-and-websocket-spec.md](file:///d:/Umpier/docs/25-api-contract-and-websocket-spec.md)

## 1. Scorecard PDF, Excel & CSV Exports

### PDF Scorecard (`OpenHTMLtoPDF` on Spring Boot + Client Print Fallback)
- **Server-side (authoritative, pixel-crisp A4/Letter)**: `GET /api/v1/matches/{id}/export/pdf` renders a styled HTML/CSS template containing:
  - Header: Tournament badge, match title, date, venue, toss, result banner, Player of the Match.
  - Both innings: Full Batting Table, Extras breakdown, DNB, Bowling Table, Fall of Wickets, Partnerships.
  - Mini visual charts (embedded SVG Manhattan & Worm!).
  - Officials footer & Umpier watermark + QR link back to live/archive match page.
- **Offline Client Fallback**: Browser `@media print` clean stylesheet on Windows/Web PWA, `expo-print` on React Native!

### Excel (`.xlsx`) & CSV Exports
- **Excel (`Apache POI`)**: Multi-sheet workbook:
  1. `Summary` (match metadata, result, awards)
  2. `Batting` (all innings)
  3. `Bowling` (all innings)
  4. `Ball-by-Ball` (complete raw delivery log — analysts love this!)
  5. `Partnerships & FOW`
- **CSV Export**: UTF-8 RFC 4180 CSV for ball-by-ball logs, tournament points table, and player career stats (one-tap download on Windows!).
- **Raw Match JSON Export / Import**: Full portable match snapshot (works offline for backup/device transfer!).

---

## 2. Match Replay Engine (`/matches/:id/replay`)

Because every delivery is an immutable event in sequence, Umpier gets a **built-in time-travel Match Replay** nearly for free!
- Timeline scrubber slider (`Ball 0.1` → `Ball 20.0`) with wicket markers (`W`) and boundary ticks (`4`/`6`).
- Controls: `Play` / `Pause`, `Step Back`, `Step Forward`, Speed (`1×`, `2×`, `4×`), Jump to Next Wicket / Over.
- Computes `replayInnings(events.slice(0, cursor))` in < 2 ms so Scoreboard, Batter Cards, Bowler Card, Worm Chart, and Wagon Wheel all animate forward/backward seamlessly!

---

## 3. Push Notifications (Web Push VAPID + FCM/APNs)

Queued cleanly via Postgres `notification_outbox` (zero blocking on scoring!):

| Notification Trigger | Recipient | Opt-in Default |
|---|---|---|
| Match starting in 30 minutes | Teams / Followers | ON |
| Match Live / Toss result | Followed matches | ON |
| Innings break / Target set | Followed matches | ON |
| Wicket fallen / Milestone (50, 100) | Followers (toggleable per match!) | Optional (anti-spam) |
| Match completed + final result | Teams / Followers | ON |
| Co-scorer lease handed over | Previous active scorer | ON |
| Password reset / account security | User | Always ON |

- **Windows Desktop PWA**: Receives native Windows Toast notifications via Web Push VAPID!
- **Android / iOS RN**: Delivered via Expo Push / FCM / APNs.

---

## 4. Practical Match-Day Utilities
- **Match Timer & Innings Pace Clock**: Live elapsed innings duration + optional 85-min T20 over-rate countdown with amber warning when behind schedule!
- **Ground & Venue Directory**: Save reusable grounds (name, pitch type, boundary dimensions, city, GPS notes) linked to matches.
- **Weather Metadata Hook**: Optional server-side pluggable weather provider (e.g., Open-Meteo free API, no key required!) storing temp/humidity/wind snapshot into `matches.weather_meta JSONB` at match start — gracefully skipped when offline.
- **Player Availability Check-in**: Simple RSVP status (`AVAILABLE` / `MAYBE` / `OUT`) for club teams before fixtures.
- **Cloud Backup & Restore**: One-tap full account export (all teams, players, matches as JSON ZIP) from Settings.

---

## 5. Implementation Checklist
- [ ] Build server HTML/CSS → PDF scorecard template + `@media print` offline fallback.
- [ ] Build Apache POI `.xlsx` multi-sheet exporter + CSV downloader.
- [ ] Build `/matches/:id/replay` interactive timeline scrubber powered by `replayInnings()`.
- [ ] Wire `notification_outbox` scheduled dispatcher for Web Push (VAPID) + FCM.
- [ ] Add optional Match Timer + reusable Grounds directory + Open-Meteo weather snapshot.

