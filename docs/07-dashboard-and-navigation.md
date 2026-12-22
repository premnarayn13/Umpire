# 07 — Dashboard & Navigation Architecture

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [06-design-system-and-ui-ux.md](file:///d:/Umpier/docs/06-design-system-and-ui-ux.md) · Next: [08-team-and-player-management.md](file:///d:/Umpier/docs/08-team-and-player-management.md)

## 1. Navigation Map (Shared Across Web/PWA, Windows & React Native)

```mermaid
flowchart TD
    Splash["Splash / Boot\n(Hydrate IndexedDB / SQLite)"] --> Check{"Session or Guest?"}
    Check -->|First visit| Auth["Auth Screen\n(Sign In · Google · Continue as Guest)"]
    Check -->|Active| Home["Home Dashboard"]
    Auth --> Home

    Home --> NewMatch["Create New Match\n(Quick / Pro Wizard)"]
    Home --> Continue["Continue Unfinished Match"]
    Home --> LiveList["Live Matches (Public & Followed)"]
    Home --> Teams["Teams & Players Hub"]
    Home --> Stats["Analytics & Career Stats"]
    Home --> Tourn["Tournaments & Fixtures"]
    Home --> Settings["Settings & Default Rules"]

    NewMatch --> Toss["Toss & Decision"] --> XI["Playing XI & Openers"] --> Scoring["LIVE SCORING SCREEN"]
    Continue --> Scoring

    Scoring --> SC["Scorecard"]
    Scoring --> Comm["Commentary & Ball Log"]
    Scoring --> MatchStats["Match Analytics"]
    Scoring --> Result["Match Result → Save History"]
```

---

## 2. Platform-Adaptive App Shell

| Platform | Primary Navigation | Secondary Controls |
|---|---|---|
| **Mobile (PWA & RN)** | Bottom Tabs: `Home` · `Matches` · `Teams` · `Tournaments` · `More` | Floating `+ Match` primary CTA button; top header bell & profile avatar. |
| **Windows Desktop / Tablet** | Collapsible Left Sidebar: `Dashboard` · `Matches` · `Teams` · `Players` · `Statistics` · `Tournaments` · `Settings` | WCO title bar with `Ctrl+K` Global Search, Sync Pill, Theme Toggle (`Light`/`Outdoor`/`Dark`), Quick `+ New Match` button. |
| **During Live Scoring** | Chrome minimized! Full-bleed viewport with compact top bar (`Back` · `Lock` · `Sync` · `More Menu`). | Prevents accidental tab taps while scoring mid-over. |

---

## 3. Home Dashboard Layout & Widgets

Every primary action must be **1 tap away** from the dashboard:

1. **Quick Action Bar** (top row on Windows, 2×2 prominent cards on Mobile):
   - **Create New Match** (`Pro` wizard)
   - **Quick Street Match** (`< 20s` instant start with preset custom rules)
   - **Continue Match** (highlights most recent `LIVE` / `PAUSED` / `INNINGS_BREAK` local match with score badge)
   - **Join Live / Enter Share Code** (spectator or co-scorer QR/code scanner)
2. **Active & Continue Matches Carousel**:
   - Shows local unsynced badge (`3 balls pending`), score (`112/3 · 13.4 ov`), and single-tap `Resume` button.
3. **Live Matches Feed**:
   - Followed/public ongoing matches updating in real time over WebSocket.
4. **Recent Completed Matches**:
   - Compact result cards (`CW won by 6 wickets`) linking directly to full Scorecard & Replay.
5. **Shortcuts Row**:
   - `My Teams` · `My Players` · `Statistics` · `Tournaments`.
6. **Guest Upgrade Nudge** (only when `is_guest === true` and `completedMatches >= 1`):
   - Subtle dismissible card: *"Back up your matches & stats across devices — Create free account."*

---

## 4. Universal Route Table (Web URLs & Expo Router)

| Route | Screen | Auth Required? |
|---|---|---|
| `/` | Home Dashboard | Session or Guest |
| `/auth` | Login / Signup / Google / Guest | Public |
| `/matches` | Live / Upcoming / History tabs | Session or Guest |
| `/matches/new` | Create Match Wizard (`?mode=quick\|pro`) | Session or Guest |
| `/matches/:matchId/setup` | Toss, XI, Openers, Rules review | Owner / Admin |
| `/matches/:matchId/score` | **Live Scoring Cockpit** | Owner / Scorer / Co-Scorer |
| `/matches/:matchId/scorecard` | Full Scorecard, FOW, Partnerships | Auth or Public |
| `/matches/:matchId/analytics` | Charts, Wagon Wheel, Pitch Map | Auth or Public |
| `/matches/:matchId/replay` | Ball-by-ball Match Replay | Auth or Public |
| `/live/:shareCode` | Public Read-Only Spectator View | **Public (No Login)** |
| `/overlay/:shareCode` | Windows/OBS Broadcast Scoreboard Pop-out | **Public (No Login)** |
| `/teams`, `/teams/:teamId` | Team list & detail / squad editor | Session or Guest |
| `/players`, `/players/:playerId` | Player directory & career profile | Session or Guest |
| `/tournaments`, `/tournaments/:id` | Tournaments, fixtures, points table, NRR | Auth (public view optional) |
| `/stats` | Global player & team leaderboards | Session or Guest |
| `/settings` | Theme, mode, sound/haptics, backup, rules presets | Session or Guest |

---

## 5. `Ctrl+K` Command Palette (Windows Desktop Productivity)
On Windows/Desktop (`Ctrl+K` or `Cmd+K`), scorers and organizers can instantly jump to any team, player, match, tournament, or action (`"New 10-over match"`, `"Switch to Outdoor High Contrast"`, `"Export CSV"`).

---

## 6. Implementation Checklist
- [ ] Mirror route hierarchy between `apps/web-pwa` (React Router v7 / TanStack Router) and `apps/mobile-rn` (Expo Router).
- [ ] Wire `Continue Match` directly to local IndexedDB/SQLite first so it renders immediately offline.
- [ ] Add `Ctrl+K` command palette on Windows Desktop shell.
- [ ] Verify 1-tap accessibility to all 8 core dashboard actions.

