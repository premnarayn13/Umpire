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
                SELECT t.team_id, t.name, t.short_name, t.home_ground, t.category, t.captain_id, t.vice_captain_id,
                       (SELECT COUNT(*) FROM team_players tp WHERE tp.team_id = t.team_id) AS player_count
                FROM teams t
                WHERE t.owner_user_id = ? AND NOT t.is_archived
                ORDER BY t.created_at DESC
                """,
                (rs, i) -> new TeamDto(
                        rs.getObject("team_id", UUID.class),
                        rs.getString("name"),
                        rs.getString("short_name"),
                        rs.getString("home_ground"),
                        rs.getString("category"),
                        rs.getObject("captain_id", UUID.class),
                        rs.getObject("vice_captain_id", UUID.class),
                        rs.getInt("player_count")
                ),
                ownerId
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TeamDto create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateTeamRequest req) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        UUID teamId = req.teamId() != null ? req.teamId() : UuidV7Generator.generate();
        String category = (req.category() == null || req.category().isBlank()) ? "CLUB" : req.category().toUpperCase();
        jdbc.update("""
                INSERT INTO teams (team_id, owner_user_id, name, short_name, home_ground, category)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (team_id) DO UPDATE SET name = EXCLUDED.name, short_name = EXCLUDED.short_name,
                    home_ground = EXCLUDED.home_ground, category = EXCLUDED.category, updated_at = now()
                """,
                teamId, ownerId, req.name().trim(), req.shortName().trim().toUpperCase(), req.homeGround(), category
        );
        return new TeamDto(teamId, req.name().trim(), req.shortName().trim().toUpperCase(), req.homeGround(), category, null, null, 0);
    }

    @PutMapping("/{teamId}/players")
    public void replaceSquad(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID teamId, @RequestBody List<SquadMemberInput> members) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        Integer owned = jdbc.queryForObject("SELECT COUNT(*) FROM teams WHERE team_id = ? AND owner_user_id = ?", Integer.class, teamId, ownerId);
        if (owned == null || owned == 0) {
            throw new DomainException("TEAM_NOT_FOUND", "Team not found.", HttpStatus.NOT_FOUND);
        }
        jdbc.update("DELETE FROM team_players WHERE team_id = ?", teamId);
        UUID captain = null;
        UUID viceCaptain = null;
        for (SquadMemberInput m : members) {
            jdbc.update("""
                    INSERT INTO team_players (team_id, player_id, jersey_number, default_order, is_captain, is_vice_captain)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    teamId, m.playerId(), m.jerseyNumber(), m.defaultOrder(), m.isCaptain(), m.isViceCaptain()
            );
            if (m.isCaptain()) captain = m.playerId();
            if (m.isViceCaptain()) viceCaptain = m.playerId();
        }
        jdbc.update("UPDATE teams SET captain_id = ?, vice_captain_id = ?, updated_at = now() WHERE team_id = ?", captain, viceCaptain, teamId);
    }

    @DeleteMapping("/{teamId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID teamId) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        jdbc.update("UPDATE teams SET is_archived = TRUE, updated_at = now() WHERE team_id = ? AND owner_user_id = ?", teamId, ownerId);
    }
}

