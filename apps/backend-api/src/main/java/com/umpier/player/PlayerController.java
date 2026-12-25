package com.umpier.player;

import com.umpier.common.id.UuidV7Generator;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/players")
public class PlayerController {

    private final JdbcTemplate jdbc;

    public PlayerController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record PlayerDto(UUID playerId, String fullName, String battingStyle, String bowlingStyle, String primaryRole, String status) {}
    public record CreatePlayerRequest(UUID playerId, @NotBlank @Size(min = 1, max = 100) String fullName, String battingStyle, String bowlingStyle, String primaryRole, String status) {}

    @GetMapping
    public List<PlayerDto> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String q) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        if (q != null && !q.isBlank()) {
            return jdbc.query("""
                    SELECT player_id, full_name, batting_style, bowling_style, primary_role, status
                    FROM players
                    WHERE owner_user_id = ? AND full_name ILIKE ?
                    ORDER BY full_name ASC
                    LIMIT 50
                    """,
                    (rs, i) -> new PlayerDto(
                            rs.getObject("player_id", UUID.class),
                            rs.getString("full_name"),
                            rs.getString("batting_style"),
                            rs.getString("bowling_style"),
                            rs.getString("primary_role"),
                            rs.getString("status")
                    ),
                    ownerId, "%" + q.trim() + "%"
            );
        }
        return jdbc.query("""
                SELECT player_id, full_name, batting_style, bowling_style, primary_role, status
                FROM players
                WHERE owner_user_id = ?
                ORDER BY created_at DESC
                """,
                (rs, i) -> new PlayerDto(
                        rs.getObject("player_id", UUID.class),
                        rs.getString("full_name"),
                        rs.getString("batting_style"),
                        rs.getString("bowling_style"),
                        rs.getString("primary_role"),
                        rs.getString("status")
                ),
                ownerId
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PlayerDto create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreatePlayerRequest req) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        UUID playerId = req.playerId() != null ? req.playerId() : UuidV7Generator.generate();
        String bat = defaultVal(req.battingStyle(), "RIGHT_HAND");
        String bowl = defaultVal(req.bowlingStyle(), "NONE");
        String role = defaultVal(req.primaryRole(), "ALL_ROUNDER");
        String status = defaultVal(req.status(), "ACTIVE");
        jdbc.update("""
                INSERT INTO players (player_id, owner_user_id, full_name, batting_style, bowling_style, primary_role, status)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (player_id) DO UPDATE SET full_name = EXCLUDED.full_name,
                    batting_style = EXCLUDED.batting_style, bowling_style = EXCLUDED.bowling_style,
                    primary_role = EXCLUDED.primary_role, status = EXCLUDED.status, updated_at = now()
                """,
                playerId, ownerId, req.fullName().trim(), bat, bowl, role, status
        );
        return new PlayerDto(playerId, req.fullName().trim(), bat, bowl, role, status);
    }

    private String defaultVal(String val, String fallback) {
        return (val == null || val.isBlank()) ? fallback : val.trim().toUpperCase();
    }
}

