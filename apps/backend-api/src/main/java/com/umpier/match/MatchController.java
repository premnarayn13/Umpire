package com.umpier.match;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umpier.common.error.DomainException;
import com.umpier.common.id.UuidV7Generator;
import com.umpier.scoring.model.MatchRules;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/matches")
public class MatchController {

    private static final String SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RNG = new SecureRandom();

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public MatchController(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public record MatchSummaryDto(UUID matchId, String title, UUID teamAId, String teamAName, UUID teamBId, String teamBName, String format, String status, String venue, String shareCode, String operatingMode) {}
    public record CreateMatchRequest(UUID matchId, @NotBlank String title, @NotNull UUID teamAId, @NotNull UUID teamBId, String venue, @NotBlank String format, String category, String ballType, String operatingMode, MatchRules rules) {}
    public record TossRequest(@NotNull UUID tossWinnerId, @NotBlank String decision) {}

    @GetMapping
    public List<MatchSummaryDto> list(@AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return jdbc.query("""
                SELECT m.match_id, m.title, m.team_a_id, ta.name AS team_a_name, m.team_b_id, tb.name AS team_b_name,
                       m.format, m.status, m.venue, m.share_code, m.operating_mode
                FROM matches m
                JOIN teams ta ON ta.team_id = m.team_a_id
                JOIN teams tb ON tb.team_id = m.team_b_id
                WHERE m.owner_user_id = ?
                ORDER BY m.match_date DESC
                LIMIT 50
                """,
                (rs, i) -> new MatchSummaryDto(
                        rs.getObject("match_id", UUID.class),
                        rs.getString("title"),
                        rs.getObject("team_a_id", UUID.class),
                        rs.getString("team_a_name"),
                        rs.getObject("team_b_id", UUID.class),
                        rs.getString("team_b_name"),
                        rs.getString("format"),
                        rs.getString("status"),
                        rs.getString("venue"),
                        rs.getString("share_code"),
                        rs.getString("operating_mode")
                ),
                ownerId
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MatchSummaryDto create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateMatchRequest req) {
        if (req.teamAId().equals(req.teamBId())) {
            throw new DomainException("SAME_TEAM", "Team A and Team B must be different.", HttpStatus.BAD_REQUEST);
        }
        UUID ownerId = UUID.fromString(jwt.getSubject());
        UUID matchId = req.matchId() != null ? req.matchId() : UuidV7Generator.generate();
        MatchRules rules = req.rules() != null ? req.rules() : MatchRules.standardT20();
        String shareCode = generateShareCode();
        String rulesJson;
        try {
            rulesJson = mapper.writeValueAsString(rules);
        } catch (JsonProcessingException e) {
            throw new DomainException("RULES_SERIALIZATION_ERROR", "Invalid rules payload.", HttpStatus.BAD_REQUEST);
        }

        jdbc.update("""
                INSERT INTO matches (match_id, owner_user_id, title, team_a_id, team_b_id, venue, format, category, ball_type, operating_mode, status, share_code, is_custom_rules)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SETUP', ?, ?)
                """,
                matchId, ownerId, req.title().trim(), req.teamAId(), req.teamBId(), req.venue(),
                req.format().toUpperCase(),
                req.category() == null ? "FRIENDLY" : req.category().toUpperCase(),
                req.ballType() == null ? "TENNIS" : req.ballType().toUpperCase(),
                req.operatingMode() == null ? "PRO" : req.operatingMode().toUpperCase(),
                shareCode, rules.customStreetEnabled()
        );
        jdbc.update("INSERT INTO match_rules (match_id, schema_version, rules_json) VALUES (?, 1, ?::jsonb)", matchId, rulesJson);
        jdbc.update("INSERT INTO match_permissions (match_id, user_id, role, granted_by) VALUES (?, ?, 'OWNER', ?)", matchId, ownerId, ownerId);

        String teamAName = jdbc.queryForObject("SELECT name FROM teams WHERE team_id = ?", String.class, req.teamAId());
        String teamBName = jdbc.queryForObject("SELECT name FROM teams WHERE team_id = ?", String.class, req.teamBId());
        return new MatchSummaryDto(matchId, req.title().trim(), req.teamAId(), teamAName, req.teamBId(), teamBName,
                req.format().toUpperCase(), "SETUP", req.venue(), shareCode,
                req.operatingMode() == null ? "PRO" : req.operatingMode().toUpperCase());
    }

    @PostMapping("/{matchId}/toss")
    @Transactional
    public void recordToss(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID matchId, @Valid @RequestBody TossRequest req) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        String decision = req.decision().toUpperCase();
        if (!"BAT".equals(decision) && !"BOWL".equals(decision)) {
            throw new DomainException("INVALID_TOSS_DECISION", "Toss decision must be BAT or BOWL.", HttpStatus.BAD_REQUEST);
        }
        int updated = jdbc.update(
                "UPDATE matches SET toss_winner_id = ?, toss_decision = ?, status = 'TOSS', updated_at = now() WHERE match_id = ? AND owner_user_id = ?",
                req.tossWinnerId(), decision, matchId, ownerId
        );
        if (updated == 0) {
            throw new DomainException("MATCH_NOT_FOUND", "Match not found.", HttpStatus.NOT_FOUND);
        }
    }

    private String generateShareCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) {
            sb.append(SLUG_CHARS.charAt(RNG.nextInt(SLUG_CHARS.length())));
        }
        return sb.toString();
    }
}

