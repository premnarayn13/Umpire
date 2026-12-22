# 02 — Cross-Platform Strategy: React + PWA + React Native + Windows UI

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [01-rd-vision-and-architecture.md](file:///d:/Umpier/docs/01-rd-vision-and-architecture.md) · Next: [03-backend-springboot-architecture.md](file:///d:/Umpier/docs/03-backend-springboot-architecture.md)

## 1. The R&D Challenge

The requirement asks for:
- **React + Spring Boot**
- **Mobile UI** (Android & iOS, touch-first, offline-capable)
- **Windows UI** (desktop-class scoring cockpit, keyboard shortcuts, installable app)
- **PWA concept working alongside React Native**

Rather than choosing *either* PWA *or* React Native and compromising UX, Umpier combines them cleanly via a **Shared Core Monorepo** so you get **native mobile polish AND instant zero-install Windows/Web PWA delivery** with minimal duplicated code.

---

## 2. Option Comparison (R&D Evaluation)

| Approach | Shared Logic | Shared UI | Offline Quality | Windows Desktop UX | Verdict |
|---|---|---|---|---|---|
| **A. Separate React Web + Separate RN App** | Low | None | High | High | Too much duplicated scoring logic. |
| **B. Expo + React Native Web (single UI codebase)** | 100% | ~85% | High | Medium (DOM/keyboard quirks, bundle size) | Good for simple apps; weaker for dense Windows desktop tables/charts/PWA SEO. |
| **C. Monorepo: React Vite PWA + Expo RN + Shared TS Packages** *(Recommended)* | **100%** (Engine, Types, API, Sync, Tokens, Hooks) | Shared tokens & head-less hooks; platform-native views | **Excellent** (Dexie IndexedDB + `expo-sqlite`) | **Excellent** (Window Controls Overlay, shortcuts, split-pane, crisp SEO/OG cards) | **Best engineering ROI & UX on every platform.** |
| **D. Tauri / Electron Wrapper for Windows** | 100% | 100% of `web-pwa` | Excellent | Native `.exe` + system tray | **Phase 6 optional** wrapper around the exact same `apps/web-pwa` build if an installer `.exe`/Microsoft Store listing is needed. |

---

## 3. Code Sharing Breakdown

```mermaid
flowchart LR
    subgraph Shared["~70% Shared Code (100% Pure TS)"]
        T["packages/shared-types\nZod + DTOs + Enums"]
        E["packages/core-engine\nScoring + Rules + NRR + Commentary"]
        A["packages/api-client\nREST + JWT + Sync Outbox + Hooks"]
        K["packages/ui-tokens\nColors + Spacing + Fonts + Themes"]
    end

    subgraph Targets["Platform Presentation (~30% Thin UI)"]
        W["apps/web-pwa\nReact + Vite + Tailwind\n(Mobile Web, iOS/Android PWA,\nWindows Edge/Chrome App)"]
        M["apps/mobile-rn\nExpo + React Native + NativeWind\n(Play Store & App Store)"]
        D["Optional: Tauri v2\n(Windows .exe / MSIX)"]
    end

    Shared --> W
    Shared --> M
    W -.->|"wraps dist/"| D
```

### What Lives in `packages/` vs `apps/`
- **Never duplicate**: Scoring reducer, strike rotation, dismissal matrix, NRR math, Zod validation, offline outbox queue, WebSocket STOMP reconnection, commentary templates, voice grammar parser.
- **Keep platform-optimized**: Navigation shells, bottom sheets vs modals, haptic feedback (`expo-haptics` vs `navigator.vibrate`), file saving/printing, speech recognition adapter, push notification registration.

---

## 4. `StorageAdapter` Abstraction (IndexedDB ↔ SQLite)

Both `apps/web-pwa` and `apps/mobile-rn` plug their native local DB into the exact same interface inside `packages/api-client`:

```ts
export interface StorageAdapter {
  // Matches & snapshots
  saveMatchLocal(match: LocalMatchRecord): Promise<void>;
  getMatchLocal(matchId: string): Promise<LocalMatchRecord | null>;
  listLocalMatches(): Promise<LocalMatchSummary[]>;

  // Event-sourced deliveries (append-only locally)
  appendDeliveryEvent(event: DeliveryEventEnvelope): Promise<void>;
  listInningsEvents(inningsId: string): Promise<DeliveryEventEnvelope[]>;
  replaceInningsEvents(inningsId: string, events: DeliveryEventEnvelope[]): Promise<void>;

  // Offline Outbox Queue
  enqueueOutbox(item: OutboxMutation): Promise<void>;
  peekOutboxBatch(limit: number): Promise<OutboxMutation[]>;
  markOutboxSynced(clientEventIds: string[]): Promise<void>;
  markOutboxFailed(clientEventId: string, error: string): Promise<void>;

  // Key-value metadata (guest profile, active scorer lock, last sync cursor)
  getMeta<T>(key: string): Promise<T | null>;
  setMeta<T>(key: string, value: T): Promise<void>;
}
```

- **Web / Mobile PWA / Windows Desktop PWA**: Implemented with **Dexie.js (IndexedDB)** using transactional multi-table writes (`events` + `outbox` in a single atomic IndexedDB transaction). Requests persistent storage via `navigator.storage.persist()` so browsers don't evict an active match.
- **React Native (Android / iOS)**: Implemented with **`expo-sqlite` (JSI synchronous/WAL mode)** using `BEGIN IMMEDIATE` transactions.

---

## 5. `apps/web-pwa` — PWA & Windows Desktop UI Implementation

### 5.1 Web App Manifest (`manifest.webmanifest`)
Configure `vite-plugin-pwa` with:
- `display: "standalone"` and `display_override: ["window-controls-overlay", "standalone", "minimal-ui"]` — enables a **native Windows titlebar** where live match status / search sits right inside the title bar!
- `orientation: "any"` — portrait for phones, landscape/split-pane for tablets & Windows.
- `shortcuts`: Quick jump icons on Windows taskbar & Android home screen long-press:
  - *New Quick Match* (`/matches/new?mode=quick`)
  - *Continue Match* (`/matches/continue`)
  - *My Teams* (`/teams`)
- `icons`: Standard `192x192`, `512x512`, `maskable` icons, plus Windows tile sizes.
- `share_target`: Accept shared match JSON or live links directly into Umpier.
- `protocol_handlers`: Optional `web+umpier://match/{id}` deep linking on Windows/Chrome.

### 5.2 Service Worker Caching Strategy (Workbox)
| Resource Type | Strategy | TTL / Notes |
|---|---|---|
| App shell (`index.html`, JS, CSS, fonts) | `Precache` + `StaleWhileRevalidate` | Instant cold load offline; silent update toast ("New version ready — Reload"). |
| Team/Player logos (`/api/v1/media/**`) | `CacheFirst` | Max 200 entries, 30 days. |
| GET reference data (`/teams`, `/players`, `/matches/{id}`) | `NetworkFirst` (3s timeout) + IndexedDB fallback | Always fresh online; seamless offline. |
| Mutations (`POST /deliveries`, `POST /matches`) | **Bypass SW cache** → handled explicitly by App Outbox Queue | Prevents silent duplicate POSTs; guarantees ordering & UI status indicators. |
| WebSocket `/ws` | Direct network only | Auto-managed reconnect state machine. |

### 5.3 Windows Desktop UI Enhancements
When viewport width `>= 1024px` (or `pointer: fine`):
- **App Shell**: Collapsible left navigation rail (240 px expanded / 68 px icon-only), top Window Controls Overlay bar showing connection badge (`ONLINE` / `OFFLINE · 4 queued`), current match quick-switch, and user/guest indicator.
- **Live Scoring Cockpit (3-Column Grid)**:
  - Left (25%): Active batting pair, partnership bar, fall of wickets, current bowler & available bowlers.
  - Center (45%): Large tabular-nums scoreboard, current over ball strip, run/extra/wicket control pad with **keyboard hotkey badges** (`0-6`, `W`, `D`/`I` wide, `N` no-ball, `B` bye, `L` leg-bye, `Ctrl+Z` undo, `Space` screen lock toggle).
  - Right (30%): Live tabs — *Ball History & Commentary* | *Mini Scorecard* | *Worm/Manhattan Chart* | *Sync & Audit*.
- **Multi-Window Spectator Board**: Button to open a clean **Projector / Scoreboard Pop-out Window** (`/overlay/{matchId}`) ideal for college grounds, club pavilions, or OBS live streams!

### 5.4 Update Flow & PWA Install UX
- Suppress aggressive auto-popup banners on the first screen.
- Show a subtle **"Install Umpier App"** button on the Dashboard / Windows titlebar when `beforeinstallprompt` fires (and concise iOS Safari "Add to Home Screen" guide sheet when `isIOS && !isStandalone`).
- Never force-reload mid-over when a new service worker installs — show a non-blocking banner: *"Update ready — apply between overs."*

---

## 6. `apps/mobile-rn` — React Native (Expo) Implementation

### 6.1 Stack Choices
- **Expo SDK 52+** with New Architecture (Fabric + TurboModules) enabled.
- **Expo Router** (file-based routing mirroring `web-pwa` URL structure for universal deep links).
- **NativeWind v4** (Tailwind classes synced directly with `packages/ui-tokens`).
- **FlashList** for smooth 60 fps ball-by-ball commentary & player lists.
- **expo-sqlite** (WAL mode) + **expo-haptics** (tactile confirmation on Run/Wicket/Undo) + **expo-keep-awake** (prevents screen sleep during an active over!) + **expo-speech / voice recognition** adapter.
- **EAS Build / Update** for OTA JS patches (again, never auto-reloading mid-match).

### 6.2 Platform Parity Checklist
| Capability | Web / Mobile PWA | Windows Desktop PWA | React Native (iOS/Android) |
|---|---|---|---|
| Full Offline Scoring | IndexedDB (Dexie) | IndexedDB (Dexie) | SQLite (`expo-sqlite`) |
| Keep Screen Awake | Wake Lock API | Wake Lock API | `expo-keep-awake` |
| Haptic Feedback | `navigator.vibrate` (Android) | N/A (optional audio chime) | `expo-haptics` |
| Live Share | Web Share API + Copy Link | Copy Link + QR + WhatsApp URL | Native Share Sheet + QR |
| Voice Scoring | Web Speech API (Chrome/Edge) | Web Speech API (Edge/Chrome) | Native Speech Recognition module |
| Push Notifications | Web Push (VAPID) | Windows Toast via Web Push | Expo / FCM / APNs |
| Keyboard Hotkeys | Touch-first (optional BT kb) | Full first-class hotkey map | External BT keyboard support |
| Printable PDF Scorecard | `@media print` + jsPDF | Native print + PDF save | `expo-print` + Share |

---

## 7. Optional Native Windows Packaging (Future R&D Path)
If users ever demand a standalone `.exe` / `.msix` installer (e.g., offline tournament desk laptops):
- Drop **Tauri v2** (~5–8 MB installer using Windows WebView2) around `apps/web-pwa/dist`.
- Reuse 100% of the React code with zero UI rewrites.
- Add native file-system backup export and thermal/desktop scorecard printing plugins only if needed.

---

## 8. Implementation Checklist
- [ ] Configure `pnpm-workspace.yaml` and `turbo.json` with shared TSConfig & ESLint rules.
- [ ] Build `packages/ui-tokens` generating CSS custom properties (Web/PWA) and JS theme object (RN/NativeWind).
- [ ] Define `StorageAdapter` + contract tests verifying identical behavior between Dexie (fake-indexeddb) and SQLite.
- [ ] Configure `vite-plugin-pwa` with `window-controls-overlay`, icons, shortcuts, and Workbox caching rules.
- [ ] Verify Lighthouse PWA score = 100 and offline match scoring test passes in Edge (Windows) and Chrome (Android).

