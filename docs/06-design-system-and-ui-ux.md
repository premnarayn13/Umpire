# 06 — Design System & UI/UX Architecture

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [05-authentication-authorization-and-guest-mode.md](file:///d:/Umpier/docs/05-authentication-authorization-and-guest-mode.md) · Next: [07-dashboard-and-navigation.md](file:///d:/Umpier/docs/07-dashboard-and-navigation.md)

## 1. Visual Identity & Core Principles

Cricket scoring happens in **harsh midday sunlight**, **dim floodlit grounds**, and **indoor tournament desks on Windows laptops**. Every design decision in Umpier optimizes for:

1. **Instant Glanceability** — Score, overs, wickets, and run rate readable from arm's length in 0.2 seconds.
2. **Fat-Finger Safety on Mobile** — Primary keypad buttons ≥ `56×56 dp` with generous gap and destructive/wicket actions visually isolated.
3. **Keyboard Speed on Windows** — Full cockpit density at `1280px+`, crisp tabular tables, visible keycap hints.
4. **Semantic Ball Colors** — Consistent color language across the ball strip, charts, commentary badges, and scorecards.

---

## 2. Three-Theme Token System (`packages/ui-tokens`)

| Token | Light Theme (Default) | Outdoor High-Contrast (Sunlight) | Dark Theme (Floodlights / Night) |
|---|---|---|---|
| `--bg-canvas` | `#F4F6F9` | `#FFFFFF` | `#0B1120` |
| `--bg-surface` | `#FFFFFF` | `#F8FAFC` | `#131C31` |
| `--bg-elevated` | `#EBF0F6` | `#E2E8F0` | `#1E293B` |
| `--text-primary` | `#0F172A` | `#000000` | `#F1F5F9` |
| `--text-secondary` | `#475569` | `#1E293B` | `#94A3B8` |
| `--brand-primary` | `#0F766E` (Pitch Emerald) | `#065F46` | `#14B8A6` |
| `--border-subtle` | `#CBD5E1` | `#0F172A` (2px crisp) | `#334155` |

### Semantic Cricket Delivery Tokens (Never Rely on Color Alone — Always Pair with Label/Glyph!)
| Event | Badge BG | Text | Label |
|---|---|---|---|
| Dot ball (`0`) | `#E2E8F0` / `#334155` | Primary | `•` or `0` |
| Singles / 2 / 3 / 5 | Surface | Primary | `1`, `2`, `3`, `5` |
| Four (`4`) | `#0284C7` (Sky Blue) | `#FFFFFF` | `4` (thick ring) |
| Six (`6`) | `#7C3AED` (Royal Violet) | `#FFFFFF` | `6` (bold glow) |
| Wicket (`W`) | `#DC2626` (Crimson) | `#FFFFFF` | `W` |
| Wide (`WD`) | `#D97706` (Amber) | `#FFFFFF` | `WD`, `WD+2` |
| No-ball (`NB`) | `#EA580C` (Orange) | `#FFFFFF` | `NB`, `NB+4` |
| Bye / Leg Bye | `#4F46E5` (Indigo) | `#FFFFFF` | `B2`, `LB1` |
| Free Hit Banner | `#FACC15` (Yellow) | `#0F172A` | `⚡ FREE HIT` |
| Penalty (`+5`) | `#BE123C` (Rose) | `#FFFFFF` | `P+5` |

---

## 3. Typography System

- **UI & Headings**: `Inter` (clean geometric sans, crisp on Windows ClearType & mobile Retina).
- **Scoreboard Display & Numbers**: `JetBrains Mono` or `Inter` with mandatory `font-variant-numeric: tabular-nums lining-nums`.
- **Scale**:
  - Hero Match Score (`142/4`): `44px / 700` mobile, `56px / 700` Windows cockpit, `72px+` projector overlay.
  - Overs / Target: `18px / 600`.
  - Keypad Labels: `24px / 700`.
  - Scorecard Table Cells: `14px / 500` (`tabular-nums`).
  - Micro Badges (`LIVE`, `C`, `WK`, `FREE HIT`): `11px / 700 uppercase tracking-wider`.

---

## 4. Responsive Breakpoints & Layout Modes

| Breakpoint | Device | Shell | Live Scoring Layout |
|---|---|---|---|
| `< 640px` | Phones (PWA & RN) | Bottom tab bar (hidden during Live Scoring to maximize keypad space!) | Single stacked column; thumb-zone sticky keypad at bottom. |
| `640px–1023px` | Foldables / Tablets | Slim left rail | 2-column (Score + Batting/Bowling left, Keypad + Over strip right). |
| `1024px–1439px` | Windows Laptops | Collapsible left sidebar + WCO title bar | 3-column cockpit (Match State · Control Pad · Commentary/Scorecard tabs). |
| `>= 1440px` | Desktop / Tournament Desk | Expanded sidebar + dual-panel density | 3-column + live mini Worm/Manhattan sparkline always visible. |

---

## 5. Core Reusable Component Catalog

- **ScoreHeader**: Team crest, score/wickets, overs (`17.3/20`), CRR, RRR, target banner, live pulse dot, sync pill (`Synced` / `Offline · 3 queued` / `Syncing…`).
- **BallStrip**: Horizontal scrollable chips for current over (auto-scrolls to newest; tap any chip to inspect/edit!).
- **BatterCard**: Striker indicator (`*` + emerald left bar), runs `(balls)`, 4s, 6s, SR, partnership delta.
- **BowlerCard**: Name, `O - M - R - W`, economy, dots, wides/no-balls.
- **KeypadButton**: Tactile press scale (`0.96`), optional hotkey badge (`[4]`) on pointer-fine desktop devices, minimum `56px` height.
- **DismissalSheet / Modal**: Responsive (bottom sheet on mobile, centered modal on Windows) with step-by-step smart defaults.
- **ScreenLockOverlay**: Slide-to-unlock or long-press `1.5s` pill so pocket/rain drops never record phantom runs!
- **UndoToast**: Sticky 6-second snackbar after every delivery with instant `UNDO` action.
- **EmptyState / Skeleton**: Crisp zero-layout-shift skeletons for scorecards and analytics.

---

## 6. Motion & Micro-Feedback Guidelines
- Score digit roll/flip: subtle `150ms ease-out` numeric crossfade.
- Boundary `4` / `6`: brief tasteful pulse highlight (disabled when `prefers-reduced-motion: reduce`).
- Wicket `W`: subtle shake + distinct crimson flash + optional short haptic pulse (`[40, 30, 60] ms` on RN/Android).
- Respect system reduced-motion setting strictly.

---

## 7. Accessibility (WCAG 2.1 AA)
- Color contrast ≥ `4.5:1` standard, ≥ `7:1` in Outdoor High-Contrast theme.
- Full `aria-live="polite"` announcements on score updates for spectator screen readers.
- Full `Tab` / `Shift+Tab` / `Enter` / `Escape` focus trapping on Windows modals and dismissal panels.
- Explicit `aria-label` on icon-only buttons (`"Undo last delivery"`, `"Lock scoring pad"`).

---

## 8. Implementation Checklist
- [ ] Export `packages/ui-tokens` as both `tokens.css` (Tailwind v4 / CSS vars) and `tokens.ts` (React Native NativeWind).
- [ ] Build Storybook (or Ladle) visual catalog covering all 3 themes and delivery badges.
- [ ] Test Outdoor High-Contrast theme directly on a phone screen outside in sunlight!
- [ ] Verify keyboard focus rings and modal escape handling on Windows Edge/Chrome.

