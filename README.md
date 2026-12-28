<div align="center">

# 🏏 Umpier

<br />

<img src="apps/web-pwa/public/images/app-logo.png" width="150" height="150" alt="Umpier Emblem" style="border-radius: 30px; box-shadow: 0 12px 35px rgba(0, 100, 0, 0.35); border: 2.5px solid rgba(37, 211, 102, 0.65);" />

<br />

### *Score Every Ball • Master Every Rule • Own Every Match*

**An offline-first, event-sourced cricket scoring and match management platform powered by React 18, Spring Boot 3.4, WebSocket STOMP, and Neon PostgreSQL.**

<br />

[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.4.5-6DB33F?style=for-the-badge&logo=springboot)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk)](https://openjdk.org/)
[![Neon Postgres](https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_First-25D366?style=for-the-badge&logo=pwa)](https://github.com/premnarayn13/Umpire)

<br />

📦 **Repository**: [https://github.com/premnarayn13/Umpire](https://github.com/premnarayn13/Umpire)

---

</div>

## 💡 What Makes Umpier Different?

Most cricket apps are simple run counters that break on real match edge cases. **Umpier** is engineered as a rules-driven, event-sourced cricket engine:

```
+---------------------------------------------------------------------------------------------+
|                                   THE 3 CORE DIFFERENCES                                    |
+---------------------------+-----------------------------+-----------------------------------+
| 1. EVENT-SOURCED ENGINE   | 2. REAL MCC LAWS & EDGE     | 3. MULTI-TEAM & OFFLINE-FIRST     |
+---------------------------+-----------------------------+-----------------------------------+
| Deliveries are the single | Handles Wide + Stumping,    | Players belong to multiple teams  |
| source of truth. Every    | Free Hit blocks, MCC Law    | with separate per-team stats +    |
| scorecard, undo & replay  | 18.11 catch crossing,       | overall career rollup, and full   |
| is 100% reconstructable.  | Direct Hit & Retired Hurt.  | offline PWA scoring & sync.       |
+---------------------------+-----------------------------+-----------------------------------+
```

### 🏏 Comparison: Umpier vs Basic Score Counters

| Feature | Basic Cricket Counters | Umpier Scoring Engine |
| :--- | :--- | :--- |
| **Score Storage** | Mutable total integer | **Immutable delivery event log** with full state replay |
| **Overs Math** | Error-prone float decimals (`5.5`) | **Integer `legalBalls`** — never confuses `5.6` with `6.0` |
| **Extras & Wickets** | Generic `+1` / generic `Wicket` | **Wide+Stump, NB+RunOut, Free Hit, Direct Hit, Relay, Law 18.11** |
| **Undo & Edit** | Subtracting runs leaves stale stats | **Transactional event reversal & deterministic replay** |
| **Player Teams** | Locked to a single squad | **Multi-team memberships** with per-team + overall career stats |
| **Formats** | Hardcoded T20 only | **Configurable Rules Engine** (T20, ODI, Test, Street, Box) |
| **Tournaments** | Manual spreadsheets | **Circle Method fixtures + Exact ICC Net Run Rate** |
| **Network Drops** | Lost deliveries mid-over | **Offline-first PWA** + persistent session until explicit logout |

---

## 💻 Tech Stack Overview

| Layer | Technology | Architectural Role in Umpier |
| :--- | :--- | :--- |
| **Frontend PWA** | React 18.3, Vite 5.4, TypeScript | Tactile 4×3 scoring console, Match Hub, Tournaments, Replay |
| **Design System** | Custom CSS Tokens (`tokens.css` / `tokens.ts`) | 6-Green Turf + WhatsApp Green (`#25D366`) + Warm Sandal, 3-level fonts |
| **Backend REST API** | Spring Boot 3.4.5, Java 21 | Pure Java scoring engine, Auth, Teams, Players, Matches, Sync |
| **Auth & Security** | Spring Security, Nimbus HS256 JWT, Argon2 | Persistent 30-day access + 365-day refresh tokens, Guest Mode |
| **Database & Migrations** | Neon Serverless PostgreSQL, Flyway (`V1`–`V4`) | Event-sourced schema, materialized views, per-user demo isolation |
| **Realtime Updates** | WebSocket STOMP (`/ws`) + `pg_notify` | Live spectator scoreboard fan-out & read-only share links |
| **Cloud Hosting** | Vercel (Frontend), Render (Docker Backend) | Global edge PWA delivery + containerized Java 21 API |

---

## 📱 Why We Built Umpier as a PWA

Umpier is built for scorers standing out on sunny cricket grounds as well as desktop analysts:

- **1-Tap Installation**: Install directly from Chrome/Edge/Safari on Android, iOS, or Windows without app-store delays.
- **Persistent Login Session**: Sign in once (Email/Password or Guest Mode) and stay logged into the Dashboard across app restarts until you explicitly click **Log Out**.
- **Per-User Isolated Demo Mode**: Every fresh account receives its own conflict-free demo squads, players, tournaments, and matches in PostgreSQL, removable anytime via **Profile → Clear Demo Data**.
- **Fixed Mobile Top Navbar & Zero-Scroll Keypad**: Uniform 4×3 tactile keypad keeps scoring fast with one hand on mobile or keyboard hotkeys (`0–6`, `W`, `I`, `N`, `B`, `L`, `D`, `S`, `Ctrl+Z`) on Windows.

---

## 🔄 How Event-Sourced Scoring & Offline Sync Work

Every delivery flows through a pure deterministic engine shared in spirit between TypeScript (`scoringEngine.ts`) and Java (`DeliveryProcessor.java`):

```mermaid
sequenceDiagram
    autonumber
    actor Scorer as Scorer (Mobile / Desktop)
    participant UI as Umpier PWA
    participant Cache as Local Storage
    participant API as Spring Boot API (Render)
    participant DB as Neon PostgreSQL

    Scorer->>UI: Tap ball outcome (e.g. 4, WD+Stump, OUT)
    UI->>UI: Validate delivery & compute next strike
    UI->>Cache: Save event locally (instant UI update)
    UI-->>Scorer: Updated score, batter/bowler & over strip
    alt Backend Online
        UI->>API: Sync with Idempotency-Key + JWT
        API->>DB: Persist delivery, replay innings & commit
        API-->>UI: Broadcast live state via WebSocket /ws
    else Offline Ground Mode
        Cache->>Cache: Retain full event log locally
        Note over Cache: Full match can be scored offline
    end
```

---

## 🗺️ Application Tour: 10 Core Views

| # | Workspace View | Core Purpose | Key Controls & Capabilities |
| :-: | :--- | :--- | :--- |
| **1** | **🔐 Login & Guest Gate** | Frictionless onboarding with persistent session | Sign In, Create Account, Guest Mode; lands straight on Dashboard |
| **2** | **🏠 Home Dashboard** | Central hub for matches and workspace | Categorized Matches dropdown (`All`, `Live`, `Unfinished`, `Upcoming`, `Completed`) |
| **3** | **🏏 Live Scoring Console** | One/two-tap ball-by-ball scorer | Uniform 4×3 tactile keypad, WhatsApp-mint On-Strike card, structured `OUT` modal |
| **4** | **📊 Match Hub** | Full match center & visual analytics | Clickable batting/bowling scorecards (ball logs), Manhattan, Worm, FOW, Partnerships |
| **5** | **⚙️ Match Setup Wizard** | 3-step configurable match launcher | Format presets (T20/ODI/Test/Street/Box), overlap guard, toss, openers |
| **6** | **🛡️ Teams & Squads** | Multi-team club & roster management | Team logo badges, multi-team checkboxes, team Live/Upcoming/Past matches & tournaments |
| **7** | **👤 Players Hub** | Individual & multi-team career profiles | Per-team + overall career table, match performance by date & team, upcoming schedule |
| **8** | **🏆 Tournaments** | League & knockout competition manager | Circle Method fixtures, exact ICC NRR standings, knockout bracket, Orange/Purple Cap |
| **9** | **⏪ Match Replay** | Time-travel delivery reconstruction | Step through any innings ball-by-ball with state snapshots |
| **10** | **🎨 Design System** | Visual token & typography reference | 6-Green + WhatsApp Green + Warm Sandal palette and Outfit / Plus Jakarta Sans / Inter scale |

---

## 📐 Cricket Rules & Mathematical Engine

### Core Calculations (Integer Legal Balls — Never Float Overs)

```text
Overs Display       = floor(legalBalls / ballsPerOver) + "." + (legalBalls % ballsPerOver)
Current Run Rate    = (totalRuns * ballsPerOver) / legalBalls
Required Run Rate   = ((targetRuns - totalRuns) * ballsPerOver) / (quotaBalls - legalBalls)
Batting Strike Rate = (runs * 100) / ballsFaced
Bowling Economy     = (runsConceded * ballsPerOver) / legalBalls
Net Run Rate (ICC)  = (runsFor / effOversFor) - (runsAgainst / effOversAgainst)
                      * All-out innings use FULL quota overs per ICC playing conditions
```

### Dismissal & Strike Rotation Rules

```mermaid
graph TD
    Ball["Delivery Event"] --> Validate["Validate Bowler Quota & Free Hit"]
    Validate --> Runs["Compute Bat Runs + Extras + Penalties"]
    Runs --> Wicket{"Wicket?"}
    Wicket -->|Caught| Law18["MCC Law 18.11: New Batter Takes Strike"]
    Wicket -->|Run Out| RunOut["Check End Dismissed + Crossed + Direct Hit"]
    Wicket -->|Wide + Stump| WideStump["+1 Wide, Bowler Credit, Legal Balls Unchanged"]
    Wicket -->|None| Rotate["Odd Completed Runs Swap Strike (Boundaries Don't)"]
    Law18 --> OverEnd{"Legal Balls == 6?"}
    RunOut --> OverEnd
    WideStump --> OverEnd
    Rotate --> OverEnd
    OverEnd -->|Yes| SwapEnds["Swap Ends + Mark Maiden if 0 Bowler Runs + Pick Next Bowler"]
    OverEnd -->|No| Save["Commit Event & Update Scorecard"]
```

---

## 🚀 How to Clone and Run Locally

### 1. Prerequisites
- **Node.js** 18+ (for React PWA)
- **Java 21+** and **Maven 3.9+** (for Spring Boot API)
- A **PostgreSQL 16+** database (e.g., free [Neon](https://neon.tech/) project or local Docker via `infra/docker/docker-compose.yml`)

### 2. Clone the Repository
```bash
git clone https://github.com/premnarayn13/Umpire.git
cd Umpire
```

### 3. Configure Database Environment (`.env.local` in repo root)
```env
DB_URL=jdbc:postgresql://<your-neon-host>/umpier?sslmode=require
DB_USERNAME=<your-db-user>
DB_PASSWORD=<your-db-password>
DB_POOL_MAX=6
DB_POOL_MIN=0
PG_NOTIFY_ENABLED=true
```
*(Flyway automatically applies `V1`–`V4` migrations on startup — no manual SQL execution needed.)*

### 4. Run Backend (Spring Boot API)
```bash
cd apps/backend-api
mvn spring-boot:run
```
Backend runs on **`http://localhost:8080`** (`GET /api/v1/health`).

### 5. Run Frontend (React PWA)
```bash
cd apps/web-pwa
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 📁 Project Directory Layout

```text
Umpire/
├── apps/
│   ├── web-pwa/                     # React 18 + Vite 5 + TypeScript PWA
│   │   ├── public/images/           # app-logo.png, team-logo.jpg, stadium/grass/pitch BGs
│   │   ├── src/
│   │   │   ├── components/          # LoginView, LiveScoringView, MatchHubView, Teams, Players, etc.
│   │   │   ├── config/api.ts        # VITE_API_BASE_URL + authFetch silent JWT refresh
│   │   │   ├── data/                # TypeScript models & seedStore
│   │   │   ├── engine/              # scoringEngine.ts, playerStatsEngine.ts, dlsCalculator, voiceParser
│   │   │   └── styles/app.css       # Turf + WhatsApp Green + Sandal responsive stylesheet
│   │   └── vercel.json              # Vercel SPA rewrites & service-worker cache headers
│   └── backend-api/                 # Spring Boot 3.4.5 + Java 21 REST & WebSocket API
│       ├── Dockerfile               # Multi-stage Java 21 container for Render deployment
│       └── src/main/
│           ├── java/com/umpier/     # scoring engine, auth, demo, team, player, match, sync, realtime
│           └── resources/db/migration/ # Flyway V1..V4 SQL migrations
├── packages/
│   ├── ui-tokens/                   # Shared CSS & TS design tokens
│   └── test-vectors/                # Golden JSON scoring test vectors (TC-01, TC-02)
├── docs/                            # 27 R&D & implementation specification documents
├── infra/docker/                    # Optional local Postgres 16 + Mailpit compose stack
└── render.yaml                      # Render Blueprint deployment configuration
```

---

## 📚 Architecture & R&D Documentation

Full module-by-module design specifications live in [`docs/`](docs/):
- [01–04: Monorepo, Cross-Platform PWA, UI Design System & PostgreSQL Schema](docs/01-architecture-and-monorepo.md)
- [05–09: Scoring Engine, Match State, Wickets, Strike Rotation & Undo Replay](docs/05-scoring-engine-core.md)
- [10–14: Auth, Team/Player Multi-Membership, Match Setup & Live Scoring UX](docs/10-auth-users-and-guest-mode.md)
- [15–20: Scorecards, Analytics, Tournaments/NRR, Live WebSocket Sync & Offline](docs/15-scorecards-and-partnerships.md)
- [21–27: Voice, DLS, Exports, Replay, API Contract, Golden Tests & DevOps](docs/25-rest-and-websocket-api-contract.md)

---

<div align="center">

<br />

### 🏏 Umpier — Every Ball Counted. Every Rule Respected.

*Built for street cricket, schools, colleges, clubs, and tournament organizers.*

<br />

**[📦 GitHub Repo](https://github.com/premnarayn13/Umpire)** &nbsp;•&nbsp; **[🐛 Report an Issue](https://github.com/premnarayn13/Umpire/issues)** &nbsp;•&nbsp; **[⭐ Star on GitHub](https://github.com/premnarayn13/Umpire)**

<br />

<sub>Copyright © 2026 Umpier. Distributed under the MIT License.</sub>

</div>
