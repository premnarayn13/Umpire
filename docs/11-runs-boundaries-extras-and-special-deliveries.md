# 11 — Runs, Boundaries, Extras & Special Deliveries

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [10-event-sourced-scoring-engine-core.md](file:///d:/Umpier/docs/10-event-sourced-scoring-engine-core.md) · Next: [12-wickets-dismissals-and-crossing-rules.md](file:///d:/Umpier/docs/12-wickets-dismissals-and-crossing-rules.md)

## 1. Normal Runs (0, 1, 2, 3, 4, 5, 6)

| Input | Team Runs | Batter Runs | Balls Faced | Legal Ball | Bowler Conceded | Dot Ball? |
|---|---:|---:|---:|:---:|---:|:---:|
| `0` | +0 | +0 | +1 | Yes | +0 | Yes |
| `1` | +1 | +1 | +1 | Yes | +1 | No |
| `2` | +2 | +2 | +1 | Yes | +2 | No |
| `3` | +3 | +3 | +1 | Yes | +3 | No |
| `4` (boundary) | +4 | +4 | +1 | Yes | +4 | No (`fours++`) |
| `4` (all-run) | +4 | +4 | +1 | Yes | +4 | No (`isBoundaryFour=false`!) |
| `5` (all-run / overthrow) | +5 | +5 | +1 | Yes | +5 | No |
| `6` (boundary) | +6 | +6 | +1 | Yes | +6 | No (`sixes++`) |

**Subtle MCC Rule Handled**: An **all-run 4** (`completedRuns=4, isBoundaryFour=false`) credits 4 batter runs but does **not** increment the `4s` boundary count! Same for rare 5-run hits/overthrows.

---

## 2. Special Boundary & Overthrow Matrix

| Situation | How Input Represents It | Team | Batter | Extras | `4s`/`6s` | Legal? |
|---|---|---:|---:|---:|---:|:---:|
| Clean Four | `batRuns=4, isBoundaryFour=true` | +4 | +4 | 0 | `4s +1` | Yes |
| Clean Six | `batRuns=6, isBoundarySix=true` | +6 | +6 | 0 | `6s +1` | Yes |
| Overthrow → 1 run completed + 4 boundary | `batRuns=5, completedRuns=1, isOverthrow=true, isBoundaryFour=true` | +5 | +5 | 0 | `4s +1` (Law 19.8) | Yes |
| Deflection off batter running + boundary | `batRuns=6, completedRuns=2, isOverthrow=true, isBoundaryFour=true` (if batters crossed before throw!) | +6 | +6 | 0 | `4s +1` | Yes |
| Misfield to boundary (ball hit with bat) | `batRuns=4, isBoundaryFour=true` | +4 | +4 | 0 | `4s +1` | Yes |
| Bye reaching boundary | `batRuns=0, extras=[{BYE, 4}], isBoundaryFour=true` | +4 | 0 | `BYE +4` | **No** batter `4` | Yes |
| Leg bye reaching boundary | `batRuns=0, extras=[{LEG_BYE, 4}], isBoundaryFour=true` | +4 | 0 | `LB +4` | **No** batter `4` | Yes |
| Wide going to boundary | `batRuns=0, extras=[{WIDE, penalty:1, runPart:4}]` | +5 | 0 | `WD +5` | **No** batter `4` | No |
| No-ball hit for Six | `batRuns=6, isBoundarySix=true, extras=[{NO_BALL, penalty:1}]` | +7 | +6 | `NB +1` | `6s +1` | No |
| No-ball + Bye boundary (not hit) | `batRuns=0, extras=[{NO_BALL, penalty:1}, {BYE, runPart:4}]` | +5 | 0 | `NB +1, BYE +4` | No batter `4` | No |

---

## 3. Complete Extras Truth Table

| Extra Type | Team Runs | Batter Runs | Batter `ballsFaced` | Bowler Runs Conceded | Counts as Legal Ball? | Breaks Maiden? |
|---|---:|---:|:---:|---:|:---:|:---:|
| **Wide (`WD`)** | `widePenalty + runPart` | `0` | **No** | `widePenalty + runPart` | **No** | **Yes** |
| **No-Ball (`NB`)** | `nbPenalty + batRuns + bye/lbPart` | `batRuns` | **Yes** (MCC Law!) | `nbPenalty + batRuns` | **No** | **Yes** |
| **Bye (`B`)** | `runPart` | `0` | **Yes** | **`0`** | **Yes** | **No** |
| **Leg Bye (`LB`)** | `runPart` | `0` | **Yes** | **`0`** | **Yes** | **No** |
| **Penalty (Batting awarded, e.g., ball hits helmet)** | `+5` (default) | `0` | Per underlying ball | **`0`** | Per underlying ball | **No** |
| **Penalty (Fielding awarded, e.g., pitch damage)** | `+5` to batting team | `0` | N/A (separate event) | **`0`** | N/A | **No** |

> **Important MCC Scoring Nuance**:
> On a **No-Ball**, the striker **IS** credited with a ball faced (`ballsFaced + 1`) even though the ball is NOT a legal ball for the bowler's over! On a **Wide**, the striker is **NOT** credited with a ball faced. Umpier implements this accurately.

---

## 4. Free Hit State Machine

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> FreeHit : No-Ball bowled (when rules.freeHitEnabled)
    FreeHit --> FreeHit : Wide bowled (or another No-Ball) or Dead Ball
    FreeHit --> Normal : Legal delivery completed (or Innings Ends)
```

### Free Hit Rules Configurable per Format
- `freeHitTrigger`:
  - `ALL_NO_BALLS` (modern T20I/ODI ICC playing conditions — default)
  - `FOOT_FAULT_ONLY` (legacy competitions)
- **Allowed dismissals on a Free Hit**: `RUN_OUT`, `HIT_BALL_TWICE`, `OBSTRUCTING_FIELD`.
- **Blocked dismissals on a Free Hit**: `BOWLED`, `CAUGHT`, `CAUGHT_AND_BOWLED`, `LBW`, `STUMPED`, `HIT_WICKET`.
- UI displays a prominent **yellow `⚡ FREE HIT` banner** across the ScoreHeader and automatically grays out disallowed dismissals in the Wicket Panel!

---

## 5. Dead Ball & Unfair Play / Penalty Events
- **Dead Ball**:
  - Recorded as a visible event in ball history (`0.4 [DB]`) so spectators know what happened.
  - Zero runs, zero wickets, zero legal ball increment, zero ball faced, `nextBallFreeHit` **preserved**.
- **5-Run Penalty Event** (e.g., ball strikes wicketkeeper's helmet grounded behind them, deliberate distraction, ball tampering):
  - Can be attached to a delivery **or** logged as a standalone `PENALTY_EVENT` in `match_events` so it is **never double-counted**.
  - Explicitly attributed to `extrasBreakdown.penalties` (never charged to the bowler's runs conceded!).

---

## 6. Combined No-Ball + Bye / Leg-Bye Case
Example: Front-foot No-Ball that misses the bat and wicketkeeper, batters run 2 byes.
- `extras`: `[{ type: "NO_BALL", penaltyRuns: 1, runPart: 0 }, { type: "BYE", penaltyRuns: 0, runPart: 2 }]`
- Team Total: `+3`
- Bowler Conceded: **`+1`** (only the NB penalty — byes are NOT charged to the bowler!)
- Batter Runs: `0`, `ballsFaced`: `+1`
- Legal Ball: `No`, `nextBallFreeHit`: `true`, Strike rotates (`completedRuns = 2` → same end).

---

## 7. Implementation Checklist
- [ ] Implement `calculateDeliveryRuns()` pure function supporting compound extras (`NB + B`, `NB + LB`, `NB + bat runs`, `WD + completed`).
- [ ] Implement `updateFreeHitState()` respecting `DEAD_BALL`, `WIDE`, `NO_BALL`, and `freeHitTrigger`.
- [ ] Support `isBoundaryFour`/`isBoundarySix` separate from `batRuns` so all-run 4s/5s and overthrows score cleanly.
- [ ] Add golden test vectors for every row in Section 2, 3, and 6.

