# 12 — Wickets, Dismissals & Crossing Rules (MCC Aligned)

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [11-runs-boundaries-extras-and-special-deliveries.md](file:///d:/Umpier/docs/11-runs-boundaries-extras-and-special-deliveries.md) · Next: [13-overs-strike-rotation-and-bowling-management.md](file:///d:/Umpier/docs/13-overs-strike-rotation-and-bowling-management.md)

## 1. Complete Dismissal Matrix (Current MCC Laws)

| Dismissal Type | Credited to Bowler? | Team Wicket? | Fielder Required? | Allowed on Normal | Allowed on Wide | Allowed on No-Ball | Allowed on Free Hit | Who Can Be Out? |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---|
| `BOWLED` | ✅ | ✅ | No | ✅ | ❌ | ❌ | ❌ | Striker |
| `CAUGHT` | ✅ | ✅ | Yes (`fielder_1`) | ✅ | ❌ | ❌ | ❌ | Striker |
| `CAUGHT_AND_BOWLED` | ✅ | ✅ | Auto = Bowler | ✅ | ❌ | ❌ | ❌ | Striker |
| `LBW` | ✅ | ✅ | No | ✅ | ❌ | ❌ | ❌ | Striker |
| `STUMPED` | ✅ | ✅ | Yes (WK auto-selected!) | ✅ | ✅ | ❌ | ❌ | Striker |
| `HIT_WICKET` | ✅ | ✅ | No | ✅ | ✅ | ❌ | ❌ | Striker |
| `RUN_OUT` | ❌ | ✅ | Yes (1 or 2 relay) | ✅ | ✅ | ✅ | ✅ | Striker OR Non-striker |
| `RUN_OUT` (Mankad / Non-striker end) | ❌ | ✅ | Bowler (stored as `fielder_1`) | N/A (dead/pre-delivery) | — | — | — | Non-striker |
| `OBSTRUCTING_FIELD` | ❌ | ✅ | No | ✅ | ✅ | ✅ | ✅ | Striker OR Non-striker |
| `HIT_BALL_TWICE` | ❌ | ✅ | No | ✅ | ❌ | ✅ | ✅ | Striker |
| `TIMED_OUT` | ❌ | ✅ | No | Pre-ball event | — | — | — | Incoming batter |
| `RETIRED_OUT` | ❌ | ✅ | No | Pre/post-ball event | — | — | — | Striker OR Non-striker |
| `RETIRED_HURT` | ❌ | **No** | No | Pre/post-ball event | — | — | — | Batter (can return!) |

> **Legacy Terminology Note**: Under current MCC Laws, *"Handled the ball"* is no longer a separate dismissal category — it is merged into **`OBSTRUCTING_FIELD`**. Old imported datasets mapping `HANDLED_THE_BALL` convert cleanly to `OBSTRUCTING_FIELD` with an informational note.

---

## 2. Smart Scorecard Dismissal Strings (Auto-Generated)

| Dismissal | Scorecard Display |
|---|---|
| `BOWLED` | `b <Bowler>` |
| `CAUGHT` | `c <Fielder> b <Bowler>` |
| `CAUGHT_AND_BOWLED` | `c & b <Bowler>` |
| `LBW` | `lbw b <Bowler>` |
| `STUMPED` | `st †<WK> b <Bowler>` |
| `HIT_WICKET` | `hit wicket b <Bowler>` |
| `RUN_OUT` (1 fielder) | `run out (<Fielder>)` |
| `RUN_OUT` (2 fielders / relay) | `run out (<F1> / <F2>)` |
| `OBSTRUCTING_FIELD` | `obstructing the field` |
| `HIT_BALL_TWICE` | `hit the ball twice` |
| `TIMED_OUT` | `timed out` |
| `RETIRED_OUT` | `retired out` |
| `RETIRED_HURT` | `retired hurt` *(not out!)* |

---

## 3. Exact Crossing & Next-Striker Rules (Never Generic!)

This is one of the most common bugs in cricket scoring apps. Umpier implements exact MCC rules:

### A. Caught Dismissal (MCC Law 18.11 — Updated Oct 2022!)
- **Default (`mcc2022NewBatterTakesStrike = true`)**: Regardless of whether the batters crossed in the air, the **incoming batter takes strike** at the striker's end (unless the dismissal occurred on the **final ball of the over**, in which case ends swap so the surviving non-striker takes strike for the next over!).
- Optional legacy toggle in rules JSON for older tournaments using pre-2022 crossing rule.

### B. Bowled, LBW, Stumped, Hit Wicket, Caught & Bowled
- Dismissed batter was the **striker**.
- **Incoming batter takes the striker's end**. (Surviving non-striker stays at non-striker's end — then over-end swap runs afterward if ball 6!)

### C. Run Out (Striker OR Non-Striker)
Must ask scorer two explicit values (pre-filled with smart defaults):
1. `completedRuns` (0, 1, 2, 3...) — physical runs completed *before* the wicket fell.
2. `endDismissed` (`STRIKER` or `NON_STRIKER`) — which end's wicket was broken.
3. `battersCrossed` (`boolean`) — whether batters had crossed on the attempted run.

Resolution algorithm (before end-of-over swap):
```ts
// Determine where the surviving batter stands after the run out
// 1. Track physical positions after completedRuns (even = unchanged, odd = swapped).
// 2. Apply battersCrossed (if true, surviving batter reached the opposite end).
// 3. Incoming batter always fills whichever end was vacated by the dismissed batter!
const survivorAtStrikerEnd = computeSurvivorEnd({
  playerOutId, strikerId, completedRuns, battersCrossed, endDismissed
});
nextStrikerId = survivorAtStrikerEnd ? survivorId : incomingBatterId;
nextNonStrikerId = survivorAtStrikerEnd ? incomingBatterId : survivorId;
// THEN if over is completed (6 legal balls), swap nextStrikerId <-> nextNonStrikerId!
```
**Example**:
- Ball 3 of over. `A` (striker) hits ball, runs **1** completed, tries 2nd, `A` is **run out** at the **non-striker's end** before crossing on the 2nd.
- `B` is already safe at the striker's end.
- Incoming batter `C` goes to non-striker's end → **`B` faces ball 4.**

### D. Run Out on Non-Striker (Mankad)
- `isLegalDelivery = false`, `runs = 0`, `ballsFaced = 0`, **no bowler wicket**.
- `fielder_1_id = bowlerId`.
- Incoming batter replaces non-striker; `striker` remains on strike.

### E. Retired Hurt vs Retired Out
- **`RETIRED_HURT`**: `wicketsLost` **unchanged**, player added to `retiredHurtQueue`, can **return later** at fall of any subsequent wicket (via `RETIRED_RETURN` event).
- **`RETIRED_OUT`**: `wicketsLost + 1`, `isOut = true`, cannot return, **not** credited to bowler.

---

## 4. Fielder Attribution & Fielding Stats
Every `CAUGHT`, `CAUGHT_AND_BOWLED`, `STUMPED`, and `RUN_OUT` updates automatic career fielding counts directly from `wickets` joined with non-voided `deliveries`:
- **Catches**: `CAUGHT` (`fielder_1_id`) + `CAUGHT_AND_BOWLED` (`bowler_id`)
- **Stumpings**: `STUMPED` (`fielder_1_id`)
- **Run-outs**: `RUN_OUT` (`fielder_1_id` and `fielder_2_id` credit assist separately in analytics).

---

## 5. Implementation Checklist
- [ ] Encode full Dismissal Matrix as a declarative constant table shared conceptually by TS and Java.
- [ ] Auto-select Wicketkeeper for `STUMPED` and Bowler for `CAUGHT_AND_BOWLED` in the Dismissal Sheet.
- [ ] Hide/disable invalid dismissals on Free Hit and Wide balls with a clear tooltip explaining why.
- [ ] Add golden test vectors covering Caught on ball 5 vs ball 6, Run-out non-striker crossed/not-crossed, Run-out on Wide, Stumped on Wide, and Retired Hurt return.

