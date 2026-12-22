# 16 — Live Scoring UI & UX Workflows (Mobile + Windows)

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [15-custom-street-cricket-rules-module.md](file:///d:/Umpier/docs/15-custom-street-cricket-rules-module.md) · Next: [17-undo-edit-correction-and-audit-trail.md](file:///d:/Umpier/docs/17-undo-edit-correction-and-audit-trail.md)

## 1. The Golden Ergonomic Goal

> **Normal delivery (0, 1, 2, 3, 4, 6): 1 single tap (or 1 key press on Windows).**
> **Complex delivery (WD+2, NB+4, Run Out): 2–3 guided taps, zero page navigation.**

---

## 2. Mobile Layout (`< 640px` — PWA & React Native)

```text
┌─────────────────────────────────────┐
│ ←  CW vs MI         🔒  ● Synced  ⋮ │  Compact Header (44px)
├─────────────────────────────────────┤
│ CHENNAI WARRIORS            [LIVE]  │
│ 142/4          17.3 / 20 Ov         │  Score Hero (tabular-nums)
│ Need 39 off 15 balls  CRR 8.11      │  RRR 15.60  (or Proj: 162)
│ [⚡ FREE HIT banner when active]     │
├─────────────────────────────────────┤
│ ● Player A *   54 (32)  4×6 6×2 168 │  Striker Card (emerald bar)
│   Player B     21 (15)  4×2 6×0 140 │  Non-striker  (tap = swap)
│ P'ship: 48 (27)                     │
├─────────────────────────────────────┤
│ 🏏 Bowler X   3.3-0-28-2  Ec 8.00   │  Current Bowler (tap = menu)
├─────────────────────────────────────┤
│ Over 18:  [1] [4] [W] [0] [2] [1]   │  Scrollable Ball Strip (tap = edit)
├─────────────────────────────────────┤
│ [  0  ]  [  1  ]  [  2  ]  [  3  ]  │
│ [  4  ]  [  6  ]  [ WD  ]  [ NB  ]  │  Thumb-Zone Keypad
│ [  B  ]  [ LB  ]  [  W  ]  [MORE ]  │  (min 56dp height per button!)
├─────────────────────────────────────┤
│ [↶ UNDO] [🎙 VOICE] [📊 SCORECARD]  │  Utility Bar (48dp)
└─────────────────────────────────────┘
```

### Smart One-Tap Extras & Overthrow Bar
- Tapping `WD` immediately records a simple **1-run Wide**? *Wait — best UX:* open a tiny crisp **in-place popover** right above the keypad: `[WD (1)]` `[WD+1]` `[WD+2]` `[WD+3]` `[WD+4B]` `[+ Wicket]` — **2 quick taps total**!
- Same for `NB`: `[NB (1)]` `[NB+1]` `[NB+2]` `[NB+4]` `[NB+6]` `[NB+B]` `[NB+LB]` `[+ Run Out]`.
- `MORE` drawer holds rare actions: `5 Runs`, `All-Run 4`, `Overthrow`, `Dead Ball`, `Penalty (+5)`, `Swap Strike`, `Retire Batter`, `Replace Bowler`, `Rain Delay / Pause`, `Declare Innings`, `End Match`.

---

## 3. Windows Desktop Cockpit (`>= 1024px` — Split-Pane + Hotkeys)

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Umpier | CW vs MI (LIVE)        [● Synced] [Share] [Overlay] [🔒] [⋮]  │  WCO Title Bar
├──────────────────┬─────────────────────────────┬────────────────────────┤
│ MATCH STATE      │       142 / 4  (17.3/20)    │ [Log] [Card] [Charts]  │
│ Target: 181      │   Need 39 off 15 · RRR 15.6 │                        │
│ ───────────────  │  Over 18: [1][4][W][0][2]   │ 17.3 • 1 run           │
│ BATTING          │ ─────────────────────────── │ 17.2 • 4 FOUR (Cover)  │
│ * Player A 54(32)│  [0]   [1]   [2]   [3]      │ 17.1 • W CAUGHT        │
│   Player B 21(15)│  [4]   [6]   [5]   [W]      │ 16.6 • 2 runs          │
│ P'ship: 48 (27)  │  [WD]  [NB]  [B]   [LB]     │ 16.5 • 0 dot           │
│ ───────────────  │  [OT]  [DB]  [P+5] [UNDO]   │ ────────────────────── │
│ BOWLING          │ ─────────────────────────── │ + Add commentary note  │
│ Bowler X 3.3-0-28│ [Optional Wagon Wheel tap]  │                        │
│                  │   [🎙 Voice] [⇄ Swap]       │ [Mini Worm Sparkline]  │
└──────────────────┴─────────────────────────────┴────────────────────────┘
```

### Windows Keyboard Scoring Hotkey Map (Active When Not Typing in an Input!)
| Key | Action |
|---|---|
| `0`, `1`, `2`, `3`, `4`, `5`, `6` | Record normal runs (4 & 6 = boundary) |
| `W` | Open Wicket / Dismissal panel |
| `I` or `E` | Open Wide quick-picker |
| `N` | Open No-Ball quick-picker |
| `B` | Open Bye quick-picker |
| `L` | Open Leg Bye quick-picker |
| `O` | Open Overthrow helper |
| `D` | Record Dead Ball |
| `S` | Swap Strike (with confirmation toast) |
| `Ctrl+Z` (or `Backspace`) | **Undo Last Delivery** |
| `Space` | Toggle Scoring Pad Screen Lock |
| `M` | Toggle Mic (Voice Scoring) |
| `Tab` (panel) | Jump between Scorecard / Log / Charts |

---

## 4. Dismissal Panel Flow (`W` Button)

1. Pre-filtered grid of valid dismissal types (invalid types on Free Hit / Wide are muted with badge).
2. Smart pre-selection:
   - `STUMPED` → auto-selects **Wicketkeeper** as `fielder_1`.
   - `CAUGHT_AND_BOWLED` → auto-selects **Bowler**.
   - `RUN_OUT` → reveals `Who's Out` (`Striker`/`Non-striker`), `End Dismissed`, `Completed Runs (0–3)`, `Batters Crossed?` toggle, and optional `Relay Fielder 2`.
   - `CAUGHT` + street rule `oneTipOneHandOut` → shows `1T1H` pill.
3. Optional **Incoming Batter** selector (sorted by predefined batting order with `Retired Hurt` returning players highlighted at the top in amber!). If dismissed on ball 6 of an over, UI prompts for **New Batter + New Bowler** cleanly in one combined modal!
4. Confirm button: **`CONFIRM WICKET`** (high-contrast crimson, disabled until required fields valid).

---

## 5. Optional Spatial Input (Advanced Analytics Mode Only)
When `operating_mode === 'ANALYTICS'`, scoring a run (`1–6`) can optionally pop a compact, **skippable** radial **Wagon Wheel** overlay (1 quick tap = shot direction + auto zone name, or tap anywhere outside / wait 1.5s / hit `Enter` to skip immediately so scoring tempo never slows down!).

---

## 6. Accidental Tap Protection (Screen Lock & Feedback)
- **Screen Lock (`🔒`)**: Blurs keypad slightly with a centered **`Hold 1.5s or Slide to Unlock`** bar — crucial when carrying a phone in the pocket or scoring in drizzle.
- **Keep Screen Awake**: Activates Wake Lock API (Web/PWA) or `expo-keep-awake` (RN) while on `/score`.
- **Feedback**: Subtle press animation + optional click/chime audio + haptic vibration (configurable in Settings).
- **Double-Tap Guard**: `120 ms` debounce after recording a delivery prevents double-entry from nervous screen taps (never blocks fast deliberate typing on Windows keyboard!).

---

## 7. Implementation Checklist
- [ ] Build shared headless scoring controller hook `useLiveScorer(matchId)` in `packages/api-client`.
- [ ] Build Mobile touch keypad + quick-popovers for WD/NB/B/LB + Dismissal Bottom Sheet.
- [ ] Build Windows 3-column cockpit + keyboard hotkey hook (respecting active input focus).
- [ ] Implement Screen Lock + Wake Lock + Haptics + subtle Audio Chime preferences.
- [ ] Build Projector / Broadcast Pop-out Window (`/overlay/:shareCode`).

