-- Career Statistics Materialized Views (V2)
-- Excludes Super Overs and Custom Street Rules from official career views by flag.

CREATE MATERIALIZED VIEW mv_player_batting_career AS
SELECT
    bs.player_id,
    m.format,
    m.is_custom_rules,
    COUNT(DISTINCT m.match_id) AS matches,
    COUNT(bs.innings_id) AS innings,
    SUM(bs.runs) AS runs,
    MAX(bs.runs) AS highest_score,
    SUM(bs.balls_faced) AS balls_faced,
    SUM(bs.fours) AS fours,
    SUM(bs.sixes) AS sixes,
    SUM(bs.dots) AS dots,
    SUM(CASE WHEN NOT bs.is_out THEN 1 ELSE 0 END) AS not_outs,
    SUM(CASE WHEN bs.runs >= 100 THEN 1 ELSE 0 END) AS hundreds,
    SUM(CASE WHEN bs.runs BETWEEN 50 AND 99 THEN 1 ELSE 0 END) AS fifties,
    SUM(CASE WHEN bs.is_out AND bs.runs = 0 THEN 1 ELSE 0 END) AS ducks
FROM batting_stats bs
JOIN innings i ON i.innings_id = bs.innings_id AND NOT i.is_super_over
JOIN matches m ON m.match_id = i.match_id
GROUP BY bs.player_id, m.format, m.is_custom_rules;

CREATE UNIQUE INDEX idx_mv_bat_career ON mv_player_batting_career(player_id, format, is_custom_rules);

CREATE MATERIALIZED VIEW mv_player_bowling_career AS
SELECT
    bw.player_id,
    m.format,
    m.is_custom_rules,
    COUNT(DISTINCT m.match_id) AS matches,
    COUNT(bw.innings_id) AS innings,
    SUM(bw.legal_balls) AS legal_balls,
    SUM(bw.maidens) AS maidens,
    SUM(bw.runs_conceded) AS runs_conceded,
    SUM(bw.wickets) AS wickets,
    SUM(bw.wides) AS wides,
    SUM(bw.no_balls) AS no_balls,
    SUM(bw.dots) AS dots,
    SUM(CASE WHEN bw.wickets >= 5 THEN 1 ELSE 0 END) AS five_wicket_hauls,
    SUM(CASE WHEN bw.wickets BETWEEN 3 AND 4 THEN 1 ELSE 0 END) AS three_plus_hauls
FROM bowling_stats bw
JOIN innings i ON i.innings_id = bw.innings_id AND NOT i.is_super_over
JOIN matches m ON m.match_id = i.match_id
GROUP BY bw.player_id, m.format, m.is_custom_rules;

CREATE UNIQUE INDEX idx_mv_bowl_career ON mv_player_bowling_career(player_id, format, is_custom_rules);
