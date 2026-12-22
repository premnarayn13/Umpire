# 18 — Scorecards, Partnerships, Fall of Wickets & Match Calculations

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [17-undo-edit-correction-and-audit-trail.md](file:///d:/Umpier/docs/17-undo-edit-correction-and-audit-trail.md) · Next: [19-offline-first-sync-and-conflict-resolution.md](file:///d:/Umpier/docs/19-offline-first-sync-and-conflict-resolution.md)

## 1. Exact Mathematical Formulas (Zero Division Protected!)

| Metric | Formula | Edge Case Rule |
|---|---|---|
| **Batting Strike Rate (`SR`)** | `(runs / ballsFaced) × 100` | If `ballsFaced === 0`, display `"-"` (or `0.00` only if preferred consistently). |
| **Batting Average** | `runs / dismissals` | If `dismissals === 0`, display `"-"` / `"N/A"`. |
| **Bowling Economy (`Econ`)** | `(runsConceded × ballsPerOver) / legalBalls` | If `legalBalls === 0`, display `"-"` . |
| **Bowling Average** | `runsConceded / wickets` | If `wickets === 0`, display `"N/A"`. |
| **Bowling Strike Rate** | `legalBalls / wickets` | If `wickets === 0`, display `"N/A"`. |
| **Current Run Rate (`CRR`)** | `(totalRuns × ballsPerOver) / legalBalls` | If `legalBalls === 0`, display `"0.00"`. |
| **Required Run Rate (`RRR`)** | `(runsRequired × ballsPerOver) / legalBallsRemaining` | `runsRequired = max(0, target - totalRuns)`; if `ballsRemaining === 0` display `"-"`. |
| **Wickets Remaining** | `effectiveMaxWickets - wicketsLost` | Never negative. |
| **Projected Score (Simple)** | `round((totalRuns / legalBalls) × totalQuotaBalls)` | Show only when `legalBalls >= ballsPerOver` (after 1 full over so 6 off 1 ball doesn't show `720`!). |
| **Projected Score (Rate Scenarios)** | Table showing finish at Current RR, `+2 RPO`, `10 RPO`, `12 RPO` | Useful live insight for captains & spectators! |
| **Dot Ball %** | `(dots / ballsFaced) × 100` | Safe zero-guard. |
| **Boundary %** | `((fours × 4 + sixes × 6) / runs) × 100` | Shows % of runs coming from boundaries. |

*Rounding*: Display run rates & economies to **2 decimal places** (`7.33`), strike rates to **1 or 2 decimal places** (`150.0` / `150.00`), computed using full precision before formatting.

---

## 2. Batting Scorecard Specification

Columns (all numeric columns `tabular-nums`, sticky player name on narrow phones!):
| Batter | Dismissal | R | B | 4s | 6s | SR |
|---|---|---:|---:|---:|---:|---:|
| **Player A \*** | not out | **54** | 32 | 6 | 2 | 168.75 |
| Player B | c Fielder b Bowler X | 21 | 15 | 2 | 0 | 140.00 |
| Player C | retired hurt | 18 | 12 | 3 | 0 | 150.00 |

Below table:
- **Extras**: `12 (b 2, lb 1, w 6, nb 3, p 0)`
- **Total**: **`142/4 (17.3 Ov, RR: 8.11)`**
- **Did Not Bat (DNB)**: Ordered list of remaining Playing XI batters.
- **Reconciliation Check Pill (subtle green ✓)**:
  `Total === Sum(Batter Runs) + Byes + Leg Byes + Wides + No-Balls + Penalties`

*(Expandable row on tap / Windows right-panel shows player's dot %, boundary %, scoring phases, and shot distribution!)*

---

## 3. Bowling Scorecard Specification

| Bowler | O | M | R | W | Econ | 0s | 4s | 6s | WD | NB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Bowler X** | 3.3 | 0 | 28 | **2** | 8.00 | 9 | 3 | 1 | 2 | 0 |
| Bowler Y | 4.0 | 1 | 19 | 1 | 4.75 | 14 | 1 | 0 | 0 | 1 |

On narrow mobile screens (`< 640px`), show primary columns (`Bowler | O | M | R | W | Econ`) with a sleek horizontal scroll or `"Expand Details"` toggle for `0s, 4s, 6s, WD, NB`.

---

## 4. Partnerships Table & Visual Bar

For every wicket stand (`1st`, `2nd`, ..., active current stand):
- Batter A name + **contribution `runs (balls)`**
- **Dual-sided proportional bar** showing % contribution + total partnership `runs (legalBalls, RR)`
- Batter B name + **contribution `runs (balls)`**
- *Edge case*: When `RETIRED_HURT` occurs and a new batter joins, the engine closes the previous stand cleanly and starts a new partnership pair (preserving accurate individual contributions and total runs without double counting!).
- *Edge case*: Extras earned during a partnership count toward `partnership.runs` and `partnership.extrasRuns` so `sum(partnerships.runs) === innings.totalRuns`!

---

## 5. Fall of Wickets (FOW)

Compact interactive chips + table:
```text
1-25 (Player D, 3.2 ov) · 2-61 (Player E, 8.1 ov) · 3-94 (Player F, 12.4 ov) · 4-121 (Player B, 16.2 ov)
```
Tapping any FOW chip jumps straight to that wicket delivery in the **Ball-by-Ball Commentary / Replay**!

---

## 6. Match Highlights & Auto-Computed Awards
Displayed at the top of the completed match scorecard:
- **Player of the Match (MVP)** (transparent formula): configurable points index combining Batting Runs + SR bonus + Wickets + Economy bonus + Catches/Run-outs/Stumpings!
- Top Batter, Top Bowler, Highest Partnership, Best Economy, Most Sixes, Most Fours.
- **Phase Splits Table** (configured automatically by match overs):
  - T20: **Powerplay** (`1–6`), **Middle** (`7–15`), **Death** (`16–20`).
  - ODI: **P1** (`1–10`), **P2** (`11–40`), **P3** (`41–50`).
  - Custom: Proportional `30% / 50% / 20%` rounded to whole overs.

---

## 7. Implementation Checklist
- [ ] Build pure `computeMetrics.ts` + `CricketMath.java` with strict zero-division guards.
- [ ] Build responsive Scorecard tabs (`Summary` · `1st Innings` · `2nd Innings` · `Partnerships` · `FOW` · `Super Over` if present).
- [ ] Add automatic reconciliation assertion verifying `Total = Bat + Extras + Penalties`.
- [ ] Implement transparent MVP / Player of the Match formula helper.

