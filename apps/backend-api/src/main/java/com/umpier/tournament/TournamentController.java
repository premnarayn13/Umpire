package com.umpier.tournament;

import com.umpier.common.id.UuidV7Generator;
import com.umpier.scoring.engine.CricketMath;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tournaments")
public class TournamentController {

    private final JdbcTemplate jdbc;

    public TournamentController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record TournamentDto(UUID tournamentId, String name, String format, String venue, Integer oversPerMatch, String status) {}
    public record CreateTournamentRequest(@NotBlank String name, @NotBlank String format, String venue, Integer oversPerMatch) {}
    public record StandingRow(String teamName, int played, int won, int lost, int tied, int noResult, int points, double nrr) {}

    @GetMapping
    public List<TournamentDto> list(@AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        return jdbc.query(
                "SELECT tournament_id, name, format, venue, overs_per_match, status FROM tournaments WHERE owner_user_id = ? ORDER BY created_at DESC",
                (rs, i) -> new TournamentDto(
                        rs.getObject("tournament_id", UUID.class),
                        rs.getString("name"),
                        rs.getString("format"),
                        rs.getString("venue"),
                        (Integer) rs.getObject("overs_per_match"),
                        rs.getString("status")
                ),
                ownerId
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TournamentDto create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateTournamentRequest req) {
        UUID ownerId = UUID.fromString(jwt.getSubject());
        UUID id = UuidV7Generator.generate();
        String fmt = req.format().toUpperCase();
        jdbc.update(
                "INSERT INTO tournaments (tournament_id, owner_user_id, name, format, venue, overs_per_match, status) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')",
                id, ownerId, req.name().trim(), fmt, req.venue(), req.oversPerMatch()
        );
        return new TournamentDto(id, req.name().trim(), fmt, req.venue(), req.oversPerMatch(), "ACTIVE");
    }

    /**
     * Computes Net Run Rate using exact ICC summed-totals logic (all-out uses full quota).
     */
    @PostMapping("/calculate-nrr")
    public Map<String, Object> calculateNrr(@RequestBody NrrRequest req) {
        double nrr = CricketMath.netRunRate(
                req.runsScored(), req.effectiveBallsFaced(),
                req.runsConceded(), req.effectiveBallsBowled(),
                req.ballsPerOver() > 0 ? req.ballsPerOver() : 6
        );
        return Map.of("nrr", nrr, "formatted", String.format("%+.3f", nrr));
    }

    public record NrrRequest(int runsScored, int effectiveBallsFaced, int runsConceded, int effectiveBallsBowled, int ballsPerOver) {}
}

