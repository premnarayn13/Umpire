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
