# 15 — Custom & Street Cricket Rules Module

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [14-innings-match-engine-and-formats-deep-dive.md](file:///d:/Umpier/docs/14-innings-match-engine-and-formats-deep-dive.md) · Next: [16-live-scoring-ui-and-ux-workflows.md](file:///d:/Umpier/docs/16-live-scoring-ui-and-ux-workflows.md)

## 1. Design Isolation Principle

Grassroots cricket in India, UK, Australia, and Pakistan has dozens of beloved local rules — **one-tip-one-hand**, **last-man batting**, **box-cricket wall runs**, **retire at 25/30**, **direct roof-out**, and **custom wide/no-ball penalties**.

**Strict Architectural Boundary**:
- Custom rules **never** modify or branch inside `StandardRulesEvaluator`.
- When `rules.customStreetRules.enabled === true`, a thin decorator `CustomStreetRulesEvaluator` wraps rule checks and exposes only explicit, documented overrides.
- Matches using custom street rules carry a clean badge (`CUSTOM RULES`) so tournament leaderboards can optionally filter to **Official Standard Matches Only**.

---

## 2. Supported Custom Rules Catalog

| Rule Toggle | Type | Behavior |
|---|---|---|
| `oneTipOneHandOut` | `boolean` | Enables a `One-Tip 1-Hand` toggle inside Caught dismissal sheet (credited to bowler + fielder, displays `c (1T1H) <F> b <B>`). |
| `directCatchOut` | `boolean` | Standard direct catch (default `true`; can be toggled `false` for tiny-yard variants!). |
| `lastManBatting` | `boolean` | When `wicketsLost === playersPerTeam - 1`, last remaining batter continues **solo** (`lastManSoloMode = true`). Striker & non-striker both reference that batter (no strike rotation; partnership tracks solo stand). Max wickets becomes `playersPerTeam`. |
| `lastManStandingRunner` | `boolean` | Allows an already-dismissed teammate as non-striker runner only (rare variant; runner cannot face). |
| `oneBounceBoundaryRuns` | `number \| null` | Supports custom boundary value (e.g., `2` or `3` for one-bounce boundary in narrow gully pitches). |
| `directWallSixDisabled` | `boolean` | Treats ball hitting side wall/net as `1`/`2` runs or `OUT` depending on `wallRule`. |
| `wallBonusRuns` | `number \| null` | Box/indoor cricket preset (e.g., back wall on bounce = `4`, full toss = `6`). |
| `widePenaltyRuns` | `number` | Override wide penalty (e.g., `0` runs re-ball, `1` run, or `2` runs). |
| `noBallPenaltyRuns` | `number` | Override NB penalty (e.g., `1` or `2`). |
| `retireAtScore` | `number \| null` | Auto-prompts **`RETIRED_HURT` (Mandatory Retire)** as soon as a batter reaches e.g. `25`, `30`, or `50` runs (can return after all others bat — common in corporate/school cricket!). |
| `maxRunsPerDelivery` | `number \| null` | Caps single-ball runs (e.g., max `4` or `6`). |
| `customWicketLimit` | `number \| null` | Allows e.g. 5-a-side with 3 wickets max or unlimited wickets (batting pairs). |
| `pairsCricketMode` | `boolean` | Junior/indoor cricket: each pair bats a fixed N overs; losing a wicket deducts `-5` runs instead of ending the pair's innings! |

---

## 3. Built-In One-Tap Street Presets

Users shouldn't have to flip 12 switches every Saturday morning. Ship ready-made presets:

1. **Gully / Street Tennis (6 Ov)**: `6 overs`, `6 players`, `lastManBatting: true`, `oneTipOneHandOut: true`, `freeHitEnabled: false`, `widePenaltyRuns: 1`.
2. **Box Cricket (8 Ov)**: `8 overs`, `7 players`, `wallBonusRuns: 4`, `allowConsecutiveOvers: false`, `maxOversPerBowler: 2`, `directCatchOut: true`.
3. **Corporate Retire-30 (10 Ov)**: `10 overs`, `11 players`, `retireAtScore: 30`, `freeHitEnabled: true`, `maxOversPerBowler: 2`.
4. **Junior Pairs Cricket (16 Ov)**: `4 pairs × 4 overs`, `wicketPenaltyRuns: -5`, no player eliminated.
5. **Save My Custom Preset**: Users save their own ground's rules locally/cloud for instant reuse!

---

## 4. UI Behavior During Scoring
- Only controls relevant to **enabled** custom rules appear on the Live Scoring screen (e.g., the `1T1H` button is invisible in standard T20!).
- When `retireAtScore` triggers, a non-blocking prompt banner appears: *"Player A reached 30! Retire now & rotate next batter?"* (`Retire` / `Continue`).
- When `lastManSoloMode` activates, the UI collapses the Non-Striker card into a crisp badge: **`LAST MAN BATTING`** so the scorer isn't confused by seeing the same name twice!

---

## 5. Implementation Checklist
- [ ] Create `CustomStreetRulesEvaluator` wrapping standard evaluator in both TS and Java.
- [ ] Build 4 built-in street presets + user-saved custom preset storage in `users.preferences` JSONB.
- [ ] Handle `lastManSoloMode` cleanly in batting stats, partnerships, and strike rotation.
- [ ] Tag matches with `is_custom_rules` flag so official analytics can filter cleanly.

