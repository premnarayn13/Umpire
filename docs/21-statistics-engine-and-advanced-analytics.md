# 21 — Statistics Engine & Advanced Analytics

> Back to [README.md](file:///d:/Umpier/README.md) · Prev: [20-realtime-live-sharing-and-spectator-mode.md](file:///d:/Umpier/docs/20-realtime-live-sharing-and-spectator-mode.md) · Next: [22-tournament-management-fixtures-and-nrr.md](file:///d:/Umpier/docs/22-tournament-management-fixtures-and-nrr.md)

## 1. Two-Tier Analytics Architecture

- **Match-Level Analytics**: Computed instantly on client from `inningsEvents` (works 100% offline!).
- **Career, Team & Tournament Analytics**: Served from **PostgreSQL materialized views & indexed aggregation queries** (filtered cleanly by `format`, `category`, `is_custom_rules`, `is_super_over = false`, and date range).

---

## 2. Player Career Statistics Matrix

| Category | Metrics Tracked Automatically |
|---|---|
| **Batting** | Matches, Innings, Not Outs, Runs, Highest Score (`HS*` if not out), Average, Strike Rate, Balls Faced, 4s, 6s, 50s, 100s, Ducks, Dot-Ball %, Boundary %, Phase SR (Powerplay/Middle/Death) |
| **Bowling** | Matches, Innings, Overs (`O`), Legal Balls, Maidens, Runs Conceded, Wickets, Best Figures (`BBI`, e.g., `4/19`), Economy, Average, Strike Rate, 3W/4W/5W hauls, Wides, No-Balls, Dot-Ball % |
| **Fielding** | Catches (`CAUGHT` + `C&B`), Stumpings, Run-Outs (primary + relay assists) |
| **Form & Consistency** | Last-5-innings rolling average, consistency index (stddev of scores), boundary-to-run ratio |

### Head-to-Head Comparisons
- **Player vs Player** (e.g., compare two batters or two bowlers side-by-side across radar/bar metrics).
- **Batter vs Bowler Matchup** (computed directly from `deliveries WHERE striker_id = A AND bowler_id = B AND NOT is_voided`): Runs, Balls, Dismissals, SR, Dots, 4s, 6s.
- **Team vs Team Head-to-Head**: Wins, Losses, Ties, Highest/Lowest totals, Avg score, Biggest win margin.

---

## 3. Team Analytics
- Total matches, W / L / T / NR, **Win %**.
- Highest & lowest team totals, average 1st vs 2nd innings score.
- Average batting RR & bowling economy.
- Best partnerships & top bowling figures in team history.
- Recent form strip (`W W L W W`).

---

## 4. Visual Chart Suite (Recharts on Web/PWA + Victory Native / SVG on RN)

| Chart | Type | Data Source | Interactive Detail |
|---|---|---|---|
| **Manhattan Chart** | Vertical Bar (with red wicket markers!) | Runs & wickets per over | Tap bar → jump to over commentary |
| **Worm Chart** | Dual Line Chart (both innings overlay!) | Cumulative score per over + wicket dots | Hover/tap shows both teams at over `N` |
| **Run Rate Progression** | Line Chart | CRR per over vs required pace | Highlights momentum swings |
| **Run Distribution** | Donut / Pie Chart | `0s`, `1s`, `2s`, `3s`, `4s`, `6s`, `Extras` | Per match or per player |
| **Scoring Phases** | Stacked Bar Chart | Powerplay vs Middle vs Death runs & wickets | Side-by-side team comparison |
| **Partnership Graph** | Horizontal Diverging Bar | Each wicket stand + individual contributions | Color-coded by batter |
| **Player Consistency** | Area / Trend Line | Runs or wickets across last N matches | Filter by format/season |
| **Match Momentum Index** | Centered Bar/Wave (`+` Batting / `-` Bowling) | Transparent rolling over delta vs par RR + wicket weight (`-8 pts/wicket`) | Visually explains turning points |

---

## 5. Optional Spatial Analytics (Advanced Mode — `deliveries.spatial_data JSONB`)

Stored only when the scorer/analyst opts in — **zero overhead for Quick/Pro scoring**:

```json
{
  "wagon": {
    "angleDeg": 122,
    "distancePct": 100,
    "zone": "EXTRA_COVER",
    "shotType": "DRIVE"
  },
  "pitch": {
    "x": 0.12,
    "y": 0.68,
    "line": "OFF_STUMP",
    "length": "GOOD",
    "variation": "OUTSWINGER"
  }
}
```

### Wagon Wheel Visualization
- Circular SVG field diagram divided into **8 standard cricket zones**:
  `Fine Leg`, `Square Leg`, `Mid-Wicket`, `Long-On`, `Long-Off`, `Extra Cover`, `Point`, `Third Man`.
- Toggleable overlays by run value (`All` · `1s/2s/3s` · `4s` · `6s` · `Wickets`).
- Also renders **Zone Breakdown Bar** (% of runs on Off-side vs Leg-side, Behind square vs Down the ground).

### Pitch Map Visualization
- Top-down 22-yard strip heatmap showing landing spots color-coded by result (`Dot`, `Runs`, `Boundary`, `Wicket`).
- Grid counts: **Yorker / Full / Good / Short** × **Wide Off / Off / Stumps / Leg / Wide Leg**.

---

## 6. Dot-Ball Pressure Analysis
- Tracks consecutive dot-ball streaks and highlights **pressure wickets** (wickets falling within 2 balls of a `>= 4` dot streak!).
- Displays team dot-ball % per phase.

---

## 7. Implementation Checklist
- [ ] Create Postgres materialized views for batting/bowling/fielding career aggregates (filtered cleanly by `is_super_over = false`).
- [ ] Build chart components with responsive SVG sizing for both Mobile and Windows Desktop.
- [ ] Build reusable SVG **Wagon Wheel** (input + viewer) and **Pitch Map** (input + viewer) components.
- [ ] Add Player vs Player, Team vs Team, and Batter vs Bowler comparison pages.

