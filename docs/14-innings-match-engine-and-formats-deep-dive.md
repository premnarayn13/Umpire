# 14 — Innings, Match State Machine & Formats Deep Dive

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [13-overs-strike-rotation-and-bowling-management.md](file:///d:/Umpier/docs/13-overs-strike-rotation-and-bowling-management.md) · Next: [15-custom-street-cricket-rules-module.md](file:///d:/Umpier/docs/15-custom-street-cricket-rules-module.md)

## 1. Match Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> SETUP
    SETUP --> TOSS
    TOSS --> LIVE : Innings 1 Openers Selected
    LIVE --> INNINGS_BREAK : Innings Completed / Declared
    INNINGS_BREAK --> LIVE : Next Innings Started
    LIVE --> PAUSED : Rain / Bad Light / Manual Pause
    PAUSED --> LIVE : Resumed (optional DLS revision)
    INNINGS_BREAK --> SUPER_OVER_SETUP : Limited-Overs Tie & Super Over Enabled
    SUPER_OVER_SETUP --> LIVE : Super Over Innings Started
    LIVE --> COMPLETED : Target Reached / Final Innings Ended
    PAUSED --> ABANDONED : Match Called Off
    PAUSED --> NO_RESULT : Rain Washout
    SETUP --> ABANDONED : Forfeit / Cancelled
```

---

## 2. Innings Completion Conditions

### Limited-Overs (T20 / ODI / T10 / Custom)
An innings ends **immediately** when ANY holds:
1. **`ALL_OUT`**: `wicketsLost >= effectiveMaxWickets` (respecting `lastManBatting` in custom rules where `effectiveMaxWickets = playersPerTeam`!).
2. **`OVERS_COMPLETED`**: `legalBalls >= (revisedLegalBallsQuota ?? oversPerInnings * ballsPerOver)`.
3. **`TARGET_REACHED`**: `targetRuns !== null && totalRuns >= targetRuns` (winning innings ends instantaneously — even on a Wide or No-Ball!).
4. **`FORFEITED` / `ABANDONED` / `NO_RESULT`**: Admin action event.

### Multi-Day / Test Cricket (4 Innings)
- **No overs cap** (`oversPerInnings = null`).
- Additional end reason: **`DECLARED`** (captain declares innings closed via `DECLARATION` event).
- **Follow-On Engine**:
  - After Innings 2 ends, calculate lead: `lead = inn1.totalRuns - inn2.totalRuns`.
  - If `lead >= rules.testRules.followOnMinLead` (200 for 5-day Test, 150 for 4-day, 100 for 3-day, 75 for 2-day), prompt Team A captain: *"Enforce Follow-On?"*
  - If enforced → Innings 3 batting team = Team B (`is_follow_on = true`); Innings 4 (if needed) = Team A!
- **Draw Support**: Match timer / scheduled days end without all-out or target reached → `result_type = 'DRAW'`.

---

## 3. Target Calculation & Match Result Formatter

### Target (2-Innings Limited-Overs)
```
target = innings1.totalRuns + 1
```
*(Or explicit `revisedTarget` set by the Rain/DLS module — never overwritten by naive math.)*

### Automatic Match Result Logic (Standard Limited-Overs)
| Condition | `result_type` | Formatted `result_summary` |
|---|---|---|
| Chasing team reaches `target` | `WICKETS` | `"<Team B> won by <W> wicket(s) (<B> balls left)"` |
| Chasing team finishes `< target - 1` | `RUNS` | `"<Team A> won by <R> run(s)"` |
| Chasing team finishes `=== target - 1` | `TIE` | `"Match tied"` (triggers Super Over prompt if enabled!) |
| Super Over decides winner | `SUPER_OVER` | `"Match tied (<Winner> won Super Over)"` |
| Tied after Super Over(s) | `TIE` | `"Match tied (Super Over tied)"` |
| Admin abandons before result | `ABANDONED` / `NO_RESULT` | `"No result — rain"` |
| Forfeit / Conceded | `FORFEIT` / `CONCEDED` | `"<Winner> won by forfeit"` |

*(Grammar helper handles singular `"1 run"` / `"1 wicket"` / `"1 ball"` properly!)*

### Test Cricket Result Logic
- If Team batting 4th reaches `target` → won by wickets.
- If Team batting 4th is all out short → won by runs.
- If Team batting 2nd (or following on in 3rd) finishes all out still behind Team A's single innings → **`"<Team A> won by an innings and <X> run(s)"`**.
- Otherwise at scheduled end → **`"Match drawn"`**.

---

## 4. Super Over Tie-Break Flow

1. Regular match ends in `TIE` and `rules.tieBreaker.superOverEnabled === true`.
2. Show prominent prompt: **"Start Super Over?"** or **"Leave as Tie"**.
3. **Batting order per MCC/ICC convention**: The team that **batted second** in the main match bats **first** in Super Over Round 1 (and alternates if Round 2 is needed!).
4. Super Over innings rows use `innings_no = 101, 102` (Round 1), `103, 104` (Round 2), with `is_super_over = true` and `super_over_round = 1`.
5. **Crucial Statistics Separation**: Super Over runs/wickets **never** pollute main-match batting/bowling career aggregates (`WHERE NOT i.is_super_over` in views) — displayed in a dedicated **Super Over** tab on the scorecard!
6. Defaults: `1 over (6 legal balls)`, `2 wickets max` (3 nominated batters, 1 nominated bowler).
7. Repeat automatically on tied Super Over when `repeatSuperOverOnTie === true`.

---

## 5. Single-Innings Practice / Net Matches
When `inningsCount === 1`, the match completes immediately when Innings 1 ends (target is `null`), displaying full batting, bowling, partnerships, and analytics — perfect for practice sessions and intra-squad trials!

---

## 6. Implementation Checklist
- [ ] Implement `evaluateInningsEnd()` and `evaluateMatchResult()` as pure functions in TS & Java.
- [ ] Implement Test cricket Follow-On prompt and `"won by an innings and X runs"` formatter.
- [ ] Implement Super Over wizard (3 batters, 1 bowler, auto batting-first swap, excluded from career stats).
- [ ] Support `DECLARATION`, `FORFEIT`, `ABANDONED`, `CONCEDED`, and `NO_RESULT` admin flows.

