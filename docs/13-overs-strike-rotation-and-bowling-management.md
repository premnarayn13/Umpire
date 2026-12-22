# 13 — Overs, Strike Rotation & Bowling Management

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [12-wickets-dismissals-and-crossing-rules.md](file:///d:/Umpier/docs/12-wickets-dismissals-and-crossing-rules.md) · Next: [14-innings-match-engine-and-formats-deep-dive.md](file:///d:/Umpier/docs/14-innings-match-engine-and-formats-deep-dive.md)

## 1. Internal Ball Representation (Never Store Float Overs!)

Storing `5.5` as a `float` causes catastrophic arithmetic bugs (`5.5 + 0.1 = 5.6` instead of `6.0`, rounding errors in CRR/NRR).

**Umpier Rule**:
- Store **`legalBalls: number`** (integer) everywhere in state, APIs, and PostgreSQL.
- Format for display using a single helper:

```ts
export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const completed = Math.floor(legalBalls / ballsPerOver);
  const rem = legalBalls % ballsPerOver;
  return `${completed}.${rem}`;
}

export function ballsToFractionalOvers(legalBalls: number, ballsPerOver = 6): number {
  return legalBalls / ballsPerOver; // ONLY for run-rate division, never stored!
}
```
Examples (`ballsPerOver = 6`):
- `0` → `"0.0"`
- `30` → `"5.0"`
- `31` → `"5.1"`
- `35` → `"5.5"`
- `36` → `"6.0"`
- `120` → `"20.0"`

*(Bonus: Custom 5-ball or 8-ball historical/street overs work automatically!)*

---

## 2. Dedicated Pure Strike Rotation Function

Never scatter `if (runs % 2 === 1) swap()` inside UI buttons!

```ts
export interface StrikeInput {
  strikerId: string;
  nonStrikerId: string;
  completedRuns: number;      // physical runs completed between wickets
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isOverthrow: boolean;
  wicket: WicketInput | null;
  battersCrossed: boolean;
  endOfOver: boolean;
  lastManSoloMode: boolean;   // street cricket: single batter stays on strike
}

export function computeNextStrike(input: StrikeInput): {
  strikerId: string;
  nonStrikerId: string;
} {
  if (input.lastManSoloMode) {
    return { strikerId: input.strikerId, nonStrikerId: input.strikerId };
  }

  let s = input.strikerId;
  let ns = input.nonStrikerId;

  if (input.wicket) {
    // Handled by exact dismissal crossing logic (see Doc 12)
    ({ strikerId: s, nonStrikerId: ns } = resolvePostWicketCrease(input));
  } else {
    // Pure boundary (no physical runs ran before overthrow) -> no swap
    // Overthrow / all-run -> parity of completedRuns!
    const runsForSwap = input.isOverthrow || (!input.isBoundaryFour && !input.isBoundarySix)
      ? input.completedRuns
      : 0;
    if (runsForSwap % 2 === 1) {
      [s, ns] = [ns, s];
    }
  }

  // End-of-over swap ALWAYS happens last (unless innings ended)
  if (input.endOfOver) {
    [s, ns] = [ns, s];
  }

  return { strikerId: s, nonStrikerId: ns };
}
```

### Tricky Cases Verified Automatically
- `Wide + 1 completed run` → `completedRuns = 1` → **swap!** (Even though team runs = 2!)
- `No-Ball + 2 bat runs (no boundary)` → `completedRuns = 2` → **no swap!** (Even though team runs = 3!)
- `1 bye` on ball 6 → odd run swaps (`B` to striker), then end-of-over swaps back (`A` faces next over!).
- `Overthrow`: batters run `1`, ball deflected to boundary (`+4`) → `completedRuns = 1` (odd) → **swap!** (Wait: under Law 19.8, if throw wasn't crossed when released, count runs *actually completed* — captured cleanly via `completedRuns`!)
- **Manual Strike Swap** button on Live Scoring screen emits an explicit `SWAP_STRIKE` correction event logged in `correction_audit` if umpires ever clarify a crossing call.

---

## 3. Over Completion Lifecycle

When `currentOverLegalBalls === rules.ballsPerOver`:
1. Evaluate **Maiden Over** (`currentOverBowlerRuns === 0 && !isIncompleteOver`).
2. Record `lastCompletedBowlerId = currentBowlerId`.
3. Reset `currentOverLegalBalls = 0`, `currentOverBowlerRuns = 0`, `currentOverHistory = []`.
4. Swap ends (`strikerId ↔ nonStrikerId`).
5. **Check innings completion FIRST** (e.g., ball 120 of T20, target reached, or 10th wicket).
6. If innings continues → set `awaitingNewBowler = true` and open the **Select Next Bowler** picker!

---

## 4. Bowler Management & Maiden Logic

### 4.1 Maiden Over Truth Table
| Over Events | Total Team Runs | Runs Charged to Bowler | Maiden? |
|---|---:|---:|:---:|
| `0, 0, 0, 0, 0, 0` | 0 | 0 | **Yes** |
| `0, B1, 0, LB2, 0, 0` | 3 | 0 | **Yes** |
| `0, W, 0, 0, 0, 0` | 0 | 0 | **Yes** (wicket maiden!) |
| `0, WD, 0, 0, 0, 0, 0` | 1 | 1 | **No** |
| `0, NB, 0, 0, 0, 0, 0` | 1 | 1 | **No** |
| `0, P+5 (helmet), 0, 0, 0, 0` | 5 | 0 | **Yes** (penalties not bowler-charged) |
| Incomplete over (e.g., 2 balls bowled when target hit) | 0 | 0 | **No** (must complete full `ballsPerOver`!) |

### 4.2 Bowling Figures Display & Formulas
Format: `O - M - R - W` (e.g., `3.3 - 0 - 28 - 2`).
- **Economy**: `legalBalls > 0 ? (runsConceded * ballsPerOver) / legalBalls : null` (display `"-"` or `"0.00"` cleanly, never `NaN`/`Infinity`).
- **Bowling Average**: `wickets > 0 ? runsConceded / wickets : null` (display `"N/A"`).
- **Bowling Strike Rate**: `wickets > 0 ? legalBalls / wickets : null` (display `"N/A"`).

### 4.3 Bowler Selection Constraints & Mid-Over Replacement
- **Picker sorts** eligible bowlers first (shows remaining quota: `2.0 ov left`), visually tags ineligible bowlers:
  - Disabled badge: `"Bowled last over"` (unless `rules.bowlerConstraints.allowConsecutiveOvers === true`).
  - Disabled badge: `"Quota complete (4/4)"`.
- **Mid-Over Bowler Replacement (Injury / Throwing Removal)**:
  - Menu action → *Replace Bowler Mid-Over*.
  - Logs `BOWLER_REPLACED` event, allows a new eligible bowler (who did not bowl the *previous* completed over) to bowl the remaining legal deliveries!
  - Neither bowler gets a maiden for that partial over unless the completing bowler satisfies competition conditions (standard: partial over = no maiden credited to bowler).
  - If an innings resumes later (e.g., rain), the exact remaining balls of the incomplete over continue seamlessly.

---

## 5. Implementation Checklist
- [ ] Enforce `formatOvers()` and integer `legalBalls` across entire TS + Java codebase via lint/review.
- [ ] Build standalone `computeNextStrike()` unit tests covering 20+ permutations.
- [ ] Build Bowler Picker sheet showing live `O-M-R-W`, bowling style tag, economy, and remaining overs.
- [ ] Support `BOWLER_REPLACED` mid-over event without losing over ball count.

