# 09 — Match Setup, Formats & Configurable Rules Engine

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [08-team-and-player-management.md](file:///d:/Umpier/docs/08-team-and-player-management.md) · Next: [10-event-sourced-scoring-engine-core.md](file:///d:/Umpier/docs/10-event-sourced-scoring-engine-core.md)

## 1. Golden Rule: Zero Hardcoded Formats

Umpier **never** writes `if (format === "T20") overs = 20;` inside the scoring engine. Every format preset simply emits a validated JSON document stored in `match_rules.rules_json` (`JSONB` in Postgres). Both the TypeScript and Java scoring engines evaluate **only** the resolved `MatchRules` object.

---

## 2. Format Presets

| Preset | Innings / Match | Overs / Innings | Balls / Over | Players / Side | Max Wickets | Free Hit on NB | Max Overs / Bowler | Powerplays |
|---|---:|---:|---:|---:|---:|---|---:|---|
| **T20 (Standard)** | 2 | 20 | 6 | 11 | 10 | Yes (`FOOT`, `ALL` configurable) | 4 | 0.1–6.0 |
| **ODI (Standard)** | 2 | 50 | 6 | 11 | 10 | Yes | 10 | P1: 1–10, P2: 11–40, P3: 41–50 |
| **Test Match** | 4 | `null` (unlimited) | 6 | 11 | 10 | No | `null` | None (follow-on enabled) |
| **T10** | 2 | 10 | 6 | 11 | 10 | Yes | 2 | 0.1–2.0 |
| **Custom / Street** | 1 or 2 | Custom (e.g. 5–12) | 6 (or custom) | 2–15 | Custom or `last_man_batting` | Toggleable | Custom / Unlimited | Optional |

---

## 3. Canonical `MatchRules` JSON Schema (Shared Zod + Java Record)

```json
{
  "schemaVersion": 1,
  "format": "T20",
  "inningsCount": 2,
  "oversPerInnings": 20,
  "ballsPerOver": 6,
  "playersPerTeam": 11,
  "maxWickets": 10,
  "ballType": "TENNIS",
  "category": "TOURNAMENT",
  "bowlerConstraints": {
    "allowConsecutiveOvers": false,
    "maxOversPerBowler": 4,
    "allowIncompleteOverResume": true
  },
  "extras": {
    "widePenaltyRuns": 1,
    "wideCountsAsLegal": false,
    "noBallPenaltyRuns": 1,
    "noBallCountsAsLegal": false,
    "freeHitEnabled": true,
    "freeHitTrigger": "ALL_NO_BALLS",
    "freeHitOnWideOfFreeHit": true
  },
  "boundaries": {
    "fourRuns": 4,
    "sixRuns": 6
  },
  "testRules": {
    "followOnEnabled": false,
    "followOnMinLead": 200,
    "declarationsEnabled": false
  },
  "tieBreaker": {
    "superOverEnabled": true,
    "superOverOvers": 1,
    "superOverMaxWickets": 2,
    "repeatSuperOverOnTie": true
  },
  "powerplays": [
    { "name": "PP1", "startOver": 1, "endOver": 6, "maxOutsideCircle": 2 }
  ],
  "customStreetRules": {
    "enabled": false,
    "oneTipOneHandOut": false,
    "directCatchOut": true,
    "lastManBatting": false,
    "oneBounceBoundaryRuns": null,
    "retireAtScore": null,
    "maxRunsPerDelivery": null,
    "wallBonusRuns": null
  }
}
```

### Rules Immutability Guard
- Before the 1st delivery (`status IN ('SETUP', 'TOSS')`), `rules_json` can be edited freely.
- Once scoring begins (`status === 'LIVE'`), core structural rules (balls/over, penalty values) are locked to prevent retroactive corruption. Rain revisions create an explicit `DLS_REVISION` event in `match_events` overriding `innings.revised_overs_balls` and `innings.target_runs`.

---

## 4. Match Creation Wizard (2 Modes)

### Mode A: Quick Match (`< 20 seconds`)
Single screen:
1. Team A & Team B names (autocomplete existing or type new inline).
2. Overs (`5` / `6` / `8` / `10` / `Custom`) + Players per side (`5` / `7` / `11` / `Custom`).
3. Toggle street presets (`One-tip one-hand`, `Last man batting`, `Wide/NB penalty`).
4. Toss winner & Bat/Bowl button → **Start Scoring!** (Add batter/bowler names on the fly if desired!)

### Mode B: Professional Match Wizard (4 Clean Steps)
1. **Match Details**: Title, Team A, Team B, Date/Time, Venue, Ball Type (`Tennis`/`Leather`/`Other`), Category (`Friendly`/`Tournament`/`Practice`), Format Preset (`T20`/`ODI`/`Test`/`Custom`).
2. **Rules Review**: Fine-tune bowler max overs, free hit, powerplays, super over, custom rules.
3. **Toss Management**: Toss-winning team + Decision (`Bat` / `Bowl`). Automatically assigns `innings 1 batting_team_id` & `bowling_team_id` (plus digital **Virtual Coin Toss** animation!).
4. **Playing XI & Opening Setup**:
   - Select Playing XI (enforces `<= playersPerTeam` in standard mode).
   - Designate **Captain (`C`)**, **Wicketkeeper (`WK`)**, and **Substitutes** (plus optional Impact/Concussion sub slots).
   - Drag-and-drop initial Batting Order.
   - Pick **Opening Striker**, **Opening Non-Striker**, and **Opening Bowler**.

---

## 5. Toss Auto-Assignment Logic
```ts
export function resolveFirstInningsTeams(
  teamAId: string,
  teamBId: string,
  tossWinnerId: string,
  decision: 'BAT' | 'BOWL'
): { battingTeamId: string; bowlingTeamId: string } {
  const otherTeamId = tossWinnerId === teamAId ? teamBId : teamAId;
  return decision === 'BAT'
    ? { battingTeamId: tossWinnerId, bowlingTeamId: otherTeamId }
    : { battingTeamId: otherTeamId, bowlingTeamId: tossWinnerId };
}
```
Recorded as an immutable `TOSS` event in `match_events`.

---

## 6. Implementation Checklist
- [ ] Define `MatchRulesSchema` in `packages/shared-types` (Zod) and `MatchRules.java` record (Jakarta Validation).
- [ ] Seed format preset templates (`T20`, `ODI`, `TEST`, `T10`, `STREET_GULLY`, `BOX_CRICKET`).
- [ ] Build Quick Match 1-screen form and Pro 4-step wizard (with virtual coin toss!).
- [ ] Enforce XI count, unique captain/WK, and valid opening pair/bowler before entering `LIVE`.

