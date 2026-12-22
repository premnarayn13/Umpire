# 26 — Testing Strategy & Golden Cricket Scenarios

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [25-api-contract-and-websocket-spec.md](file:///d:/Umpier/docs/25-api-contract-and-websocket-spec.md) · Next: [27-devops-security-deployment-and-roadmap.md](file:///d:/Umpier/docs/27-devops-security-deployment-and-roadmap.md)

## 1. Testing Pyramid & Golden Vector Architecture

```text
          ▲
         /E2E\          Playwright (Mobile PWA + Windows Desktop + Offline Mode) & Maestro (RN)
        /-----\
       /Integr.\        Spring Boot + Testcontainers (Real PostgreSQL 16 + Flyway + STOMP)
      /---------\
     /  Golden   \      SHARED JSON SCENARIOS executed identically by BOTH Vitest (TS) & JUnit 5 (Java)!
    /   Vectors   \
   /---------------\
  /    Unit Tests   \   Pure TS/Java reducers, strike math, NRR, voice grammar, UI components
 /───────────────────\
```

### Why `packages/test-vectors/` Is Umpier's Secret Weapon
Each `.json` file encodes:
- `rules` (`MatchRules`)
- `initialState` (teams, players, openers, bowler)
- `events[]` (exact sequence of deliveries, extras, wickets, undos, declarations)
- `expected` (exact score, wickets, `legalBalls`, `oversDisplay`, `strikerId`, `nonStrikerId`, `nextBallFreeHit`, every batter line, every bowler line including `maidens`, extras breakdown, FOW, partnerships, and `resultSummary`)!

**CI runs the exact same JSON suite against BOTH `packages/core-engine` (TS) AND `com.umpier.scoring` (Java).**
If TS and Java ever disagree by even 1 run, 1 dot ball, or 1 strike swap, the build turns red immediately!

---

## 2. Mandatory Cricket Edge-Case Test Matrix (All Must Pass Before v1.0!)

### Core Scoring & Extras
| ID | Scenario | Expected Assertion |
|---|---|---|
| `TC-01` | Six legal dot balls | `legalBalls +6`, `overs = 1.0`, `bowler.maidens = 1`, `runs = 0` |
| `TC-02` | 4 dots + `1 bye` + 1 dot | `totalRuns = 1`, `byes = 1`, `batterRuns = 0`, `bowler.runs = 0`, **`maidens = 1`** |
| `TC-03` | 5 dots + `1 wide` + 1 dot | `totalRuns = 1`, `wides = 1`, `legalBalls = 6`, `bowler.runs = 1`, **`maidens = 0`** |
| `TC-04` | `Wide + 2 completed runs` | `totalRuns = 3`, `batterRuns = 0`, `batter.ballsFaced = 0`, `legalBalls` unchanged, strike **unchanged** |
| `TC-05` | `Wide + 1 completed run` | `totalRuns = 2`, strike **swapped** (unless ball 6 — impossible since illegal!) |
| `TC-06` | `No-ball + 4 bat runs` | `totalRuns = 5`, `batterRuns = 4`, `fours = 1`, `ballsFaced = 1`, `noBalls = 1`, `legalBalls` unchanged, `freeHit = true` |
| `TC-07` | `No-ball + 2 byes` | `totalRuns = 3`, `batterRuns = 0`, `bowler.runs = 1`, `byes = 2`, `noBalls = 1`, `ballsFaced = 1`, `freeHit = true` |
| `TC-08` | `Wide` bowled on a Free Hit | `nextBallFreeHit` **stays `true`**! |
| `TC-09` | `Dead ball` bowled on a Free Hit | Zero stats/balls changed; `nextBallFreeHit` **stays `true`**! |
| `TC-10` | All-run `4` (not boundary) | `batterRuns = 4`, **`fours = 0`** |
| `TC-11` | Overthrow: 1 run completed + boundary 4 | `totalRuns = 5`, `batterRuns = 5`, `fours = 1`, strike swapped per `completedRuns` |
| `TC-12` | Six from the bat | `batterRuns = 6`, `sixes = 1`, `totalRuns = 6`, strike unchanged (unless end of over) |
| `TC-13` | 5-run helmet penalty | `totalRuns +5`, `penalties +5`, `bowler.runs` **unchanged**, maiden preserved |

### Wickets, Crossing & Free Hits
| ID | Scenario | Expected Assertion |
|---|---|---|
| `TC-14` | `Bowled` on normal ball | `wickets +1`, `bowler.wickets +1`, incoming batter at striker end |
| `TC-15` | `Caught` (MCC 2022) batters crossed, ball 3 | **Incoming batter takes strike** (not surviving batter!) |
| `TC-16` | `Caught` (MCC 2022), ball 6 | Over swaps ends → **surviving non-striker takes strike** next over! |
| `TC-17` | `Run out` at non-striker end after 1 run completed | `wickets +1`, `bowler.wickets = 0`, incoming batter at non-striker end |
| `TC-18` | `Run out` on a `Wide` | `totalRuns +1`, `wides +1`, `wickets +1`, `legalBalls` unchanged, `bowler.wickets = 0` |
| `TC-19` | `Stumped` on a `Wide` | `totalRuns +1`, `wides +1`, `wickets +1`, **`bowler.wickets +1`**, `stumping +1` to WK |
| `TC-20` | `Caught` attempted on Free Hit | Engine **rejects** with `INVALID_DISMISSAL_ON_FREE_HIT` |
| `TC-21` | `Run out` on Free Hit | Allowed! `wickets +1`, `bowler.wickets = 0`, `freeHit` cleared (legal ball) |
| `TC-22` | `Retired hurt` then returns at next wicket | `wicketsLost` unchanged on departure; player resumes prior score/balls on return! |
| `TC-23` | `Mankad` (Run out non-striker pre-ball) | `legalBalls` unchanged, `bowler.wickets = 0`, `wickets +1` |

### Over, Innings, Match & Formats
| ID | Scenario | Expected Assertion |
|---|---|---|
| `TC-24` | 6 legal balls + 2 wides + 1 no-ball | Over completes cleanly at `1.0` (9 delivery events, 6 legal balls) |
| `TC-25` | Same bowler attempts consecutive over | Rejected with `CONSECUTIVE_BOWLER` |
| `TC-26` | Target achieved via `Wide` when 1 needed | Innings & match end **immediately** (`TARGET_REACHED`, won by wickets) |
| `TC-27` | 10th wicket falls on ball `19.6` | Match ends cleanly (does NOT prompt for new batter or new bowler!) |
| `TC-28` | Tie → Super Over → Tie → Super Over 2 | Round 2 alternates batting first; career stats exclude Super Overs! |
| `TC-29` | Test follow-on (Team A 450, Team B 200) | Prompts follow-on (`lead=250 >= 200`); innings 3 = Team B; innings victory string formatted |
| `TC-30` | Street cricket: `lastManBatting` | Solo batter remains at `9/9` wickets, no strike swap, out on 10th wicket (`playersPerTeam`) |

### Undo, Reconciliation, Offline & Sync
| ID | Scenario | Expected Assertion |
|---|---|---|
| `TC-31` | Undo a `Wide` | Exact restore of runs, wides, bowler figures, maiden eligibility |
| `TC-32` | Undo a `Wicket` on ball `X.6` | Restores dismissed batter, partnership, removes FOW, reopens over `X` |
| `TC-33` | Edit ball `8.2` (`4 → 2`) mid-innings | Replays cleanly, reconciliation invariant holds, `correction_audit` written |
| `TC-34` | Score full 2-over match offline, kill tab, reopen | 100% state recovered from IndexedDB / SQLite |
| `TC-35` | Dropped HTTP response retry (same `clientEventId`) | Postgres inserts **zero duplicates**, returns original `serverSeq` |
| `TC-36` | Exact Tournament NRR (all-out in 16.2 of 20 ov) | Uses full `20.0` (120 balls) quota in denominator |
| `TC-37` | Voice parser `"wicket caught"` vs `"four"` | Wicket requires confirm; `"four"` parses cleanly to `batRuns: 4, isBoundaryFour: true` |

---

## 3. Reconciliation Property Test (Randomized Fuzzing!)
In both TS (`fast-check`) and Java (`jqwik`), generate **500 random valid matches** (mix of 0–6, WD, NB, B, LB, wickets, dead balls, undos) and assert after **every single ball**:
1. `totalRuns === sum(batters.runs) + wides + noBalls + byes + legByes + penalties`
2. `sum(partnerships.runs) === totalRuns`
3. `sum(bowlers.legalBalls) === innings.legalBalls`
4. `sum(bowlers.wickets) <= innings.wicketsLost`
5. `TS engine state === Java engine state` (periodic parity check!)
6. Zero `NaN`, `Infinity`, negative counts, or duplicate FOW numbers!

---

## 4. Performance & Load Targets
- **k6 Load Test**: 1,000 simulated WebSocket spectators subscribing to `/topic/matches/{shareCode}` while 1 scorer submits 1 delivery every 3 seconds → p95 fan-out latency `< 400 ms`, DB CPU `< 25%`.
- **Lighthouse CI**: PWA Installable, Offline-ready, Performance `>= 90`, Accessibility `>= 95`.

---

## 5. Implementation Checklist
- [ ] Populate `packages/test-vectors/` with JSON specs covering `TC-01` through `TC-37`.
- [ ] Wire Vitest runner in `packages/core-engine` and JUnit 5 `@MethodSource` runner in `com.umpier.scoring`.
- [ ] Add randomized property-based reconciliation tests (`fast-check` + `jqwik`).
- [ ] Build Playwright E2E suite testing Mobile viewport (`390×844`), Windows Desktop (`1440×900`), and Offline mode.
- [ ] Add ArchUnit + Testcontainers Postgres 16 CI step.

