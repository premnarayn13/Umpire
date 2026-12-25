package com.umpier.team;

import com.umpier.common.error.DomainException;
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
@RequestMapping("/api/v1/teams")
public class TeamController {

    private final JdbcTemplate jdbc;

    public TeamController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record TeamDto(UUID teamId, String name, String shortName, String homeGround, String category, UUID captainId, UUID viceCaptainId, int playerCount) {}
    public record CreateTeamRequest(UUID teamId, @NotBlank @Size(min = 2, max = 100) String name, @NotBlank @Size(min = 2, max = 10) String shortName, String homeGround, String category) {}
    public record SquadMemberInput(UUID playerId, Integer jerseyNumber, Integer defaultOrder, boolean isCaptain, boolean isViceCaptain) {}

    @GetMapping
    public List<TeamDto> list(@AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return jdbc.query("""
