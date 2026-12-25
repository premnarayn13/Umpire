-- Per-Team & Overall Player Career Statistics Views (V3)
-- Supports players who belong to MULTIPLE teams across different matches:
-- Yesterday Team A, Today Team B, Tomorrow Team A -> stats tracked per team AND overall!

CREATE MATERIALIZED VIEW mv_player_batting_by_team AS
SELECT
    bs.player_id,
    i.batting_team_id AS team_id,
    m.format,
    m.is_custom_rules,
    COUNT(DISTINCT m.match_id) AS matches,
    COUNT(bs.innings_id) AS innings,
    SUM(bs.runs) AS runs,
    MAX(bs.runs) AS highest_score,
    SUM(bs.balls_faced) AS balls_faced,
    SUM(bs.fours) AS fours,
    SUM(bs.sixes) AS sixes,
    SUM(CASE WHEN NOT bs.is_out THEN 1 ELSE 0 END) AS not_outs,
    SUM(CASE WHEN bs.runs >= 100 THEN 1 ELSE 0 END) AS hundreds,
    SUM(CASE WHEN bs.runs BETWEEN 50 AND 99 THEN 1 ELSE 0 END) AS fifties
FROM batting_stats bs
JOIN innings i ON i.innings_id = bs.innings_id AND NOT i.is_super_over
JOIN matches m ON m.match_id = i.match_id
GROUP BY bs.player_id, i.batting_team_id, m.format, m.is_custom_rules;

CREATE UNIQUE INDEX idx_mv_bat_by_team ON mv_player_batting_by_team(player_id, team_id, format, is_custom_rules);

CREATE MATERIALIZED VIEW mv_player_bowling_by_team AS
SELECT
    bw.player_id,
    i.bowling_team_id AS team_id,
    m.format,
    m.is_custom_rules,
    COUNT(DISTINCT m.match_id) AS matches,
    COUNT(bw.innings_id) AS innings,
    SUM(bw.legal_balls) AS legal_balls,
    SUM(bw.maidens) AS maidens,
    SUM(bw.runs_conceded) AS runs_conceded,
    SUM(bw.wickets) AS wickets,
    SUM(bw.wides) AS wides,
    SUM(bw.no_balls) AS no_balls
FROM bowling_stats bw
JOIN innings i ON i.innings_id = bw.innings_id AND NOT i.is_super_over
JOIN matches m ON m.match_id = i.match_id
GROUP BY bw.player_id, i.bowling_team_id, m.format, m.is_custom_rules;

CREATE UNIQUE INDEX idx_mv_bowl_by_team ON mv_player_bowling_by_team(player_id, team_id, format, is_custom_rules);

-- Per-team fielding stats view (catches, stumpings, run-outs)
CREATE VIEW v_player_fielding_by_team AS
SELECT
    COALESCE(w.fielder_1_id, d.bowler_id) AS player_id,
    i.bowling_team_id AS team_id,
    SUM(CASE WHEN w.dismissal_type IN ('CAUGHT', 'CAUGHT_AND_BOWLED') THEN 1 ELSE 0 END) AS catches,
    SUM(CASE WHEN w.dismissal_type = 'STUMPED' THEN 1 ELSE 0 END) AS stumpings,
    SUM(CASE WHEN w.dismissal_type = 'RUN_OUT' THEN 1 ELSE 0 END) AS run_outs
FROM wickets w
JOIN deliveries d ON d.delivery_id = w.delivery_id AND NOT d.is_voided
JOIN innings i ON i.innings_id = d.innings_id AND NOT i.is_super_over
WHERE w.dismissal_type IN ('CAUGHT', 'CAUGHT_AND_BOWLED', 'STUMPED', 'RUN_OUT')
GROUP BY COALESCE(w.fielder_1_id, d.bowler_id), i.bowling_team_id;

