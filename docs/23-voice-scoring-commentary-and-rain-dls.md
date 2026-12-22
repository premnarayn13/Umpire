# 23 — Voice Scoring, Automated Commentary & Rain/DLS Module

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [22-tournament-management-fixtures-and-nrr.md](file:///d:/Umpier/docs/22-tournament-management-fixtures-and-nrr.md) · Next: [24-exports-pdf-excel-csv-notifications-and-replay.md](file:///d:/Umpier/docs/24-exports-pdf-excel-csv-notifications-and-replay.md)

## 1. Voice Scoring Engine (Hands-Free With Safety Guardrails)

### Pipeline Architecture
```text
Mic Audio → Speech-to-Text Adapter → Pure Grammar Parser → Confidence Gate
   → Auto-Apply (high-conf simple run) OR Confirm Sheet (wickets/extras/ambiguous)
```
- **Web/PWA/Windows**: `SpeechRecognition` / `webkitSpeechRecognition` (works cleanly in Edge & Chrome; gracefully hides mic button on unsupported browsers).
- **React Native**: Native Speech Recognition adapter behind identical `VoiceInputAdapter` interface.
- **Zero Cloud LLM Required**: Runs a fast, deterministic, regex/token grammar parser inside `packages/core-engine` (< 1 ms, works offline where on-device STT is supported!).

### Supported Spoken Commands & Confirmation Policy
| Utterance Examples | Parsed Action | Confidence Policy |
|---|---|---|
| `"dot"`, `"dot ball"`, `"zero"`, `"no run"` | `batRuns: 0` | High-conf: 1.5s undoable countdown pill OR instant commit (user toggle) |
| `"one"`, `"single"`, `"one run"` | `batRuns: 1` | Same |
| `"two"`, `"two runs"`, `"double"` | `batRuns: 2` | Same |
| `"three"`, `"triple"` | `batRuns: 3` | Same |
| `"four"`, `"boundary"`, `"four runs"` | `batRuns: 4, isBoundaryFour: true` | Same |
| `"six"`, `"maximum"`, `"sixer"` | `batRuns: 6, isBoundarySix: true` | Same |
| `"wide"`, `"wide ball"` | `WIDE (1)` | **Confirm bar** (`Confirm` / `Edit +Runs` / `Cancel`) |
| `"wide two"`, `"wide plus two"` | `WIDE (1 + 2)` | **Confirm bar** |
| `"no ball"`, `"no ball four"`, `"no ball two"` | `NO_BALL (+batRuns)` | **Always Confirm** |
| `"bye two"`, `"leg bye one"` | `BYE` / `LEG_BYE` | **Always Confirm** |
| `"wicket"`, `"out"`, `"wicket caught"`, `"bowled"`, `"run out"` | Opens Dismissal Sheet pre-selected! | **Always Require Manual Confirmation** |
| `"undo"`, `"undo last ball"` | Prompts Undo confirmation | **Always Confirm** |

*(Also supports common mis-recognitions: `"for"` → `4` when strictly matched in cricket phrase context, `"won"` → `1`, `"too"` → `2`, `"sex"`/`"sicks"` → `6` ONLY inside strict high-priority grammar whitelist!)*

---

## 2. Event-Grounded Automatic Commentary Engine

**Non-Negotiable Rule**: Every generated commentary sentence is strictly derived from recorded structured delivery events — **never invented descriptions**.

### Template Engine (`packages/core-engine/commentary.ts`)
Input: `(deliveryEvent, prevState, nextState, playersMap)` → Output: clean, varied, deterministic commentary line.

| Event Pattern | Generated Commentary Examples |
|---|---|
| Dot ball | `"<Bowler> to <Striker>, no run."` |
| 1–3 runs | `"<Bowler> to <Striker>, <N> run(s)."` (+ optional shot zone if wagon wheel captured: `"towards Extra Cover"`) |
| Four | `"FOUR! <Striker> scores a boundary off <Bowler>."` |
| Six | `"SIX! <Striker> sends <Bowler> over the rope."` |
| Wide (+ extras) | `"WIDE! <Bowler> bowls wide (+<total> to the total)."` |
| No-Ball + bat runs | `"NO BALL! <Striker> scores <R> run(s) off the bat; free hit coming up."` |
| Wicket | `"WICKET! <PlayerOut> <dismissalText> <score> (<balls>)."` |
| Batter milestones | `"MILESTONE: <Striker> reaches 50 off <balls> balls!"` (50, 100, 150, 200) |
| Team milestones | `"<Team> reach <100/150/200> runs in <overs> overs."` |
| Required rate alert | `"Required run rate climbs to <RRR>."` (when RRR crosses integer thresholds) |
| Over summary | `"END OF OVER <N>: <R> runs, <W> wicket(s). <Team> <score>/<wkts>."` |
| Innings end | `"Innings concludes at <score>/<wkts> (<overs> overs). Target: <T>."` |

- **Manual Commentary Override/Note**: Scorer or dedicated commentator can append a quick human note (`deliveries.commentary_manual`), displayed alongside/above the auto text!

---

## 3. Rain Interruption & Isolated DLS Module

> **Critical Rule**: Never compute rain-revised targets with naive run-rate multiplication!

### Architectural Isolation
Define a clean, pluggable interface `RainTargetCalculator`:
```ts
export interface RainTargetCalculator {
  readonly methodName: 'DLS_STANDARD' | 'VJD' | 'MANUAL_OVERRIDE';
  calculateRevisedTarget(input: RainRevisionInput): RainRevisionResult;
}
```
- **MVP (Phase 3–4)**: **`MANUAL_OVERRIDE`** mode — Match official enters official revised overs & target from ICC/tournament DLS sheet; Umpier records an immutable `DLS_REVISION` event in `match_events`, updates `innings.revised_overs_balls` & `innings.target_runs`, recalculates RRR/projected immediately, and shows a crisp `"Target revised (Rain/DLS)"` badge!
- **Phase 6 (Advanced Intelligence)**: **`DLS_STANDARD`** plugin — loads official licensed/public **DLS Standard Edition Resource Percentage Table** `(oversRemaining × wicketsLost → R%)`:
  1. Compute Team 1 resources used (`R1`) accounting for any 1st-innings interruptions.
  2. Compute Team 2 resources available (`R2`).
  3. If `R2 < R1`: `Par Score = floor(S1 × (R2 / R1))`, `Target = Par + 1`.
  4. If `R2 > R1`: `Par Score = floor(S1 + G50 × (R2 - R1) / 100)`, `Target = Par + 1` (where `G50` = average 50-over score constant, e.g., 245).
  5. Display **Live Ball-by-Ball Par Score** on the Live Scoring & Spectator headers during interrupted chases!

*(Note: Verify licensing compliance before bundling any proprietary DLS Professional Edition coefficients — Standard Edition / custom VJD formulas remain strictly separated in this plugin module.)*

---

## 4. Implementation Checklist
- [ ] Build pure `parseVoiceCommand()` grammar parser + confidence matrix + unit tests.
- [ ] Build `VoiceConfirmBar` UI with mandatory manual confirm on wickets & complex extras.
- [ ] Build deterministic template-based `generateCommentary()` matching every event + milestone.
- [ ] Implement `DLS_REVISION` manual override flow + pluggable `RainTargetCalculator` interface for Phase 6.

