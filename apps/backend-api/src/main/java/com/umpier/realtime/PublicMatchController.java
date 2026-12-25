package com.umpier.realtime;

import com.umpier.common.error.DomainException;
import com.umpier.scoring.engine.OversFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Read-only public spectator endpoints (no login required, zero PII exposed).
 */
@RestController
@RequestMapping("/api/v1/public/matches")
public class PublicMatchController {

    private final JdbcTemplate jdbc;

    public PublicMatchController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record PublicMatchDto(
            String shareCode,
            String title,
            String teamAName,
            String teamBName,
            String format,
            String venue,
            String status,
            String resultSummary,
            long stateVersion,
            List<PublicInningsDto> innings
    ) {}

    public record PublicInningsDto(
            int inningsNo,
            String battingTeamName,
            int totalRuns,
            int wicketsLost,
            String overs,
            Integer targetRuns,
            boolean freeHit
    ) {}

    @GetMapping("/{shareCode}")
    public ResponseEntity<PublicMatchDto> getPublicMatch(
            @PathVariable String shareCode,
            @RequestParam(required = false) Long sinceVersion
    ) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT m.match_id, m.share_code, m.title, ta.name AS team_a_name, tb.name AS team_b_name,
                       m.format, m.venue, m.status, m.result_summary, m.state_version
                FROM matches m
                JOIN teams ta ON ta.team_id = m.team_a_id
                JOIN teams tb ON tb.team_id = m.team_b_id
                WHERE m.share_code = ? AND m.is_public = TRUE
                """, shareCode);

        if (rows.isEmpty()) {
            throw new DomainException("PUBLIC_MATCH_NOT_FOUND", "Match not found or sharing is disabled.", HttpStatus.NOT_FOUND);
        }

        Map<String, Object> m = rows.get(0);
        long version = ((Number) m.get("state_version")).longValue();
        if (sinceVersion != null && sinceVersion >= version) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).build();
        }

        UUID matchId = (UUID) m.get("match_id");
        List<PublicInningsDto> innings = jdbc.query("""
                SELECT i.innings_no, t.name AS batting_team,
                       COALESCE(s.total_runs, 0) AS total_runs,
                       COALESCE(s.wickets_lost, 0) AS wickets_lost,
                       COALESCE(s.legal_balls, 0) AS legal_balls,
                       i.target_runs,
                       COALESCE(s.next_ball_free_hit, FALSE) AS free_hit
                FROM innings i
                JOIN teams t ON t.team_id = i.batting_team_id
                LEFT JOIN innings_snapshots s ON s.innings_id = i.innings_id
                WHERE i.match_id = ?
                ORDER BY i.innings_no ASC
                """,
                (rs, idx) -> new PublicInningsDto(
                        rs.getInt("innings_no"),
                        rs.getString("batting_team"),
                        rs.getInt("total_runs"),
                        rs.getInt("wickets_lost"),
                        OversFormatter.format(rs.getInt("legal_balls")),
                        (Integer) rs.getObject("target_runs"),
                        rs.getBoolean("free_hit")
                ),
                matchId
        );

        return ResponseEntity.ok(new PublicMatchDto(
                (String) m.get("share_code"),
                (String) m.get("title"),
                (String) m.get("team_a_name"),
                (String) m.get("team_b_name"),
                (String) m.get("format"),
                (String) m.get("venue"),
                (String) m.get("status"),
                (String) m.get("result_summary"),
                version,
                innings
        ));
    }
}

