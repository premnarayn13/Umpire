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
