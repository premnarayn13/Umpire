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
