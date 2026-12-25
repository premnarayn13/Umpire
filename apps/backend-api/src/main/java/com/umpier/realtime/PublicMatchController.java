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
