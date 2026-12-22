# 22 — Tournament Management, Fixtures & Exact NRR

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [21-statistics-engine-and-advanced-analytics.md](file:///d:/Umpier/docs/21-statistics-engine-and-advanced-analytics.md) · Next: [23-voice-scoring-commentary-and-rain-dls.md](file:///d:/Umpier/docs/23-voice-scoring-commentary-and-rain-dls.md)

## 1. Supported Tournament Formats

| Format | Fixture Generation Algorithm |
|---|---|
| **League (Single Round-Robin)** | Circle Method (Berger tables) — guarantees balanced home/away & handles odd team counts with automatic `BYE`! |
| **Double Round-Robin** | Two legs of Circle Method. |
| **Knockout (Single Elimination)** | Power-of-2 bracket (`4`, `8`, `16`, `32`) with auto-seeding + preliminary play-in round for non-power-of-2 counts! |
| **Group Stage + Knockout** | Split into Groups A/B/C/D → Round-Robin inside each group → Top `K` auto-populate QF/SF/Final `fixtures.next_fixture_id`! |
| **Custom Tournament** | Manual fixture creation & custom stage names (e.g., IPL-style Qualifier 1, Eliminator, Qualifier 2, Final). |

---

## 2. Tournament Configuration Schema (`tournaments.rules_config JSONB`)

```json
{
  "points": {
    "win": 2,
    "tie": 1,
    "noResult": 1,
    "loss": 0,
    "bonusPointEnabled": false
  },
  "nrr": {
    "allOutUsesFullQuota": true,
    "useRevisedQuotaOnDls": true
  },
  "qualification": {
    "teamsPerGroupAdvancing": 2,
    "tieBreakers": ["POINTS", "WINS", "NRR", "HEAD_TO_HEAD"]
  },
  "matchRulesTemplate": { "...": "inherited by every created fixture match" }
}
```

---

## 3. Exact Net Run Rate (NRR) Algorithm

Naive apps get NRR wrong by using actual overs bowled when a team is **bowled out early**! Umpier implements official ICC tournament NRR rules:

\[
\text{NRR} = \frac{\sum \text{Runs Scored}}{\sum \text{Effective Overs Faced}} - \frac{\sum \text{Runs Conceded}}{\sum \text{Effective Overs Bowled}}
\]

### Critical Rules Implemented
1. **Compute from summed totals across ALL completed league matches** — **NOT** the average of individual match run rates!
2. **All-Out Full-Quota Rule** (`allOutUsesFullQuota = true`):
   - If Team A is **bowled out** in `16.2` overs of a `20`-over match (scoring `120`), Team A's **Effective Balls Faced = `120`** (`20.0` overs), NOT `98` (`16.2`)!
   - *(Note: If Team B successfully chases `121` in `15.3` overs, Team B's effective balls faced = actual `93` balls = `15.5` overs.)*
3. **Rain / DLS Revised Matches**:
   - Use `revised_overs_balls` as the quota for all-out treatment.
   - If `parScore` adjustment applies (DLS Team 1 reduced score), use competition-adjusted `target - 1` as Team 1 runs for NRR!
4. **No Result / Abandoned Matches**: Excluded completely from both numerator and denominator.
5. **Super Overs**: Excluded from NRR totals!
6. **Display**: Formatted to **3 decimal places** with explicit sign (`+1.245`, `-0.412`, `0.000`).

```ts
export function effectiveBallsForNrr(
  innings: TournamentInningsSummary,
  rules: NrrRules
): number {
  const quota = rules.useRevisedQuotaOnDls && innings.revisedLegalBallsQuota
    ? innings.revisedLegalBallsQuota
    : innings.scheduledLegalBallsQuota;
  if (innings.endReason === 'ALL_OUT' && rules.allOutUsesFullQuota) {
    return quota;
  }
  return innings.legalBalls;
}
```

---

## 4. Points Table & Auto-Advancing Knockout Brackets
- Columns: `Pos` · `Team` · `P` · `W` · `L` · `T` · `NR` · `Pts` · **`NRR`** · `Form (last 5)`.
- Highlight qualification zone with an emerald left border line (e.g., Top 4).
- When a match linked to `fixtures.match_id` reaches `COMPLETED`:
  1. Server updates points table inside Postgres and broadcasts `/topic/tournaments/{id}`.
  2. If the fixture has `next_fixture_id` & `next_slot` (`'A'`/`'B'`), **automatically places the winner** into the next knockout match slot!
  3. **Tournament Leaderboards**: Orange Cap (Most Runs), Purple Cap (Most Wickets), Best SR, Best Economy, Most Sixes, MVP Points Table!

---

## 5. Fixture Management & Officials
- Assign date, time, venue/ground, Umpire 1, Umpire 2, Match Referee, and assigned Scorer.
- Conflict detector warns organizer if the same team or ground is double-booked at overlapping times!
- One-tap **"Start Scoring"** button from any upcoming fixture launches the Match Setup Wizard pre-filled with teams, venue, and tournament rules template.
- Printable **Tournament Schedule & Points Table PDF** + shareable public tournament URL (`/tournaments/:id/public`).

---

## 6. Implementation Checklist
- [ ] Implement Circle Method round-robin generator + Power-of-2 knockout bracket builder.
- [ ] Implement exact `calculateTournamentStandings()` + `effectiveBallsForNrr()` with unit tests matching real ICC/IPL standings edge cases.
- [ ] Add automatic winner propagation via `fixtures.next_fixture_id`.
- [ ] Build visual SVG Knockout Bracket + sortable Points Table + Orange/Purple Cap tabs.

