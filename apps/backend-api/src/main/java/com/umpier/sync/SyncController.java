package com.umpier.sync;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umpier.common.error.DomainException;
import com.umpier.common.id.UuidV7Generator;
import com.umpier.scoring.engine.InningsReplayer;
import com.umpier.scoring.engine.OversFormatter;
import com.umpier.scoring.model.DeliveryInput;
import com.umpier.scoring.model.InningsState;
import com.umpier.scoring.model.MatchRules;
import com.umpier.scoring.model.ScoringResult;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/**
 * Idempotent event-sourced delivery sync, undo/replay, and correction audit API.
 * Never trusts client-computed totals — always re-validates via com.umpier.scoring.
 */
@RestController
@RequestMapping("/api/v1/matches/{matchId}")
public class SyncController {

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public SyncController(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public record BatchSyncRequest(
            UUID inningsId,
            int inningsNo,
            UUID battingTeamId,
            UUID bowlingTeamId,
            Integer targetRuns,
            String openingStrikerId,
            String openingNonStrikerId,
            String openingBowlerId,
            List<DeliveryInput> events
    ) {}

    public record BatchSyncResponse(
            UUID matchId,
            UUID inningsId,
            List<String> acceptedClientEventIds,
            List<String> duplicateClientEventIds,
            String oversDisplay,
            boolean reconciled,
            InningsState canonicalState
    ) {}

    public record AuditRowDto(UUID auditId, String action, String reason, String createdAt) {}

    @PostMapping("/events/batch")
    @Transactional
    public BatchSyncResponse syncBatch(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID matchId,
            @RequestBody BatchSyncRequest req
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        verifyOwnerOrScorer(matchId, userId);

        MatchRules rules = loadRules(matchId);
        UUID inningsId = req.inningsId() != null ? req.inningsId() : UuidV7Generator.generate();

        jdbc.update("""
                INSERT INTO innings (innings_id, match_id, innings_no, batting_team_id, bowling_team_id, target_runs, status, started_at)
                VALUES (?, ?, ?, ?, ?, ?, 'LIVE', now())
                ON CONFLICT (match_id, innings_no) DO NOTHING
                """,
                inningsId, matchId, Math.max(1, req.inningsNo()), req.battingTeamId(), req.bowlingTeamId(), req.targetRuns()
        );

        UUID resolvedInningsId = jdbc.queryForObject(
                "SELECT innings_id FROM innings WHERE match_id = ? AND innings_no = ?",
                UUID.class, matchId, Math.max(1, req.inningsNo())
        );

        // Load already persisted active event IDs for idempotency
        Set<String> existingEventIds = new HashSet<>(jdbc.queryForList(
                "SELECT client_event_id::text FROM deliveries WHERE innings_id = ?",
                String.class, resolvedInningsId
        ));

        List<String> accepted = new ArrayList<>();
        List<String> duplicates = new ArrayList<>();
        List<DeliveryInput> newInputs = new ArrayList<>();

        for (DeliveryInput ev : req.events()) {
            if (existingEventIds.contains(ev.clientEventId())) {
                duplicates.add(ev.clientEventId());
            } else {
                newInputs.add(ev);
            }
        }

        // Load existing active deliveries in sequence order and replay authoritatively
        List<DeliveryInput> allActive = loadActiveDeliveries(resolvedInningsId);
        allActive.addAll(newInputs);

        InningsState initial = InningsState.start(
                resolvedInningsId.toString(), Math.max(1, req.inningsNo()),
                String.valueOf(req.battingTeamId()), String.valueOf(req.bowlingTeamId()),
                req.targetRuns(), req.openingStrikerId(), req.openingNonStrikerId(), req.openingBowlerId()
        );
        ScoringResult result = InningsReplayer.replay(initial, allActive, rules);
        if (!result.ok()) {
            throw new DomainException(result.error().code(), result.error().message(), HttpStatus.UNPROCESSABLE_ENTITY);
        }

        int seqBase = allActive.size() - newInputs.size();
        for (int i = 0; i < newInputs.size(); i++) {
            DeliveryInput d = newInputs.get(i);
            UUID deliveryId = UuidV7Generator.generate();
            int teamRuns = d.batRuns() + d.extras().stream().mapToInt(ex -> ex.penaltyRuns() + ex.runPart()).sum();
            int extraTot = teamRuns - d.batRuns();
            boolean legal = !d.isDeadBall() && d.extras().stream().noneMatch(ex -> ex.type().name().equals("WIDE") || ex.type().name().equals("NO_BALL"));
            jdbc.update("""
                    INSERT INTO deliveries (
                        delivery_id, client_event_id, innings_id, seq_no, over_number, ball_in_over_seq, legal_ball_no,
                        striker_id, non_striker_id, bowler_id, bat_runs, is_four, is_six, extra_runs_total, total_runs,
                        is_legal_delivery, is_overthrow, is_dead_ball, completed_runs, batters_crossed, commentary_manual,
                        event_payload, scored_by_user_id
                    ) VALUES (?, ?::uuid, ?, ?, ?, ?, ?, ?::uuid, ?::uuid, ?::uuid, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)
                    ON CONFLICT (client_event_id) DO NOTHING
                    """,
                    deliveryId, d.clientEventId(), resolvedInningsId, seqBase + i + 1,
                    Math.max(0, result.state().legalBalls() / rules.ballsPerOver()),
                    (seqBase + i + 1), result.state().legalBalls(),
                    d.strikerId(), d.nonStrikerId(), d.bowlerId(),
                    d.batRuns(), d.isBoundaryFour(), d.isBoundarySix(), extraTot, teamRuns,
                    legal, d.isOverthrow(), d.isDeadBall(), d.completedRuns(), d.battersCrossed(),
                    d.manualCommentary(), toJson(d), userId
            );
            accepted.add(d.clientEventId());
        }

        // Update snapshot read model atomically
        InningsState s = result.state();
        jdbc.update("""
                INSERT INTO innings_snapshots (
                    innings_id, total_runs, wickets_lost, legal_balls,
                    extras_byes, extras_leg_byes, extras_wides, extras_no_balls, extras_penalties,
                    next_ball_free_hit, last_seq_no, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now())
                ON CONFLICT (innings_id) DO UPDATE SET
                    total_runs = EXCLUDED.total_runs, wickets_lost = EXCLUDED.wickets_lost,
                    legal_balls = EXCLUDED.legal_balls, extras_byes = EXCLUDED.extras_byes,
                    extras_leg_byes = EXCLUDED.extras_leg_byes, extras_wides = EXCLUDED.extras_wides,
                    extras_no_balls = EXCLUDED.extras_no_balls, extras_penalties = EXCLUDED.extras_penalties,
                    next_ball_free_hit = EXCLUDED.next_ball_free_hit, last_seq_no = EXCLUDED.last_seq_no,
                    updated_at = now()
                """,
                resolvedInningsId, s.totalRuns(), s.wicketsLost(), s.legalBalls(),
                s.extras().byes(), s.extras().legByes(), s.extras().wides(), s.extras().noBalls(), s.extras().penalties(),
                s.nextBallFreeHit(), s.seqNo()
        );
        jdbc.update("UPDATE matches SET state_version = state_version + 1, updated_at = now() WHERE match_id = ?", matchId);

        // Emit Postgres LISTEN/NOTIFY event for multi-instance WebSocket fan-out
        jdbc.execute("SELECT pg_notify('match_updates', '{\"matchId\":\"" + matchId + "\"}')");

        return new BatchSyncResponse(
                matchId, resolvedInningsId, accepted, duplicates,
                OversFormatter.format(s.legalBalls(), rules.ballsPerOver()),
                s.isReconciled(), s
        );
    }

    @PostMapping("/undo")
    @Transactional
    public Map<String, Object> undoLast(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID matchId, @RequestParam UUID inningsId) {
        UUID userId = UUID.fromString(jwt.getSubject());
        verifyOwnerOrScorer(matchId, userId);
        List<UUID> ids = jdbc.queryForList(
                "SELECT delivery_id FROM deliveries WHERE innings_id = ? AND NOT is_voided ORDER BY seq_no DESC LIMIT 1",
                UUID.class, inningsId
        );
        if (ids.isEmpty()) {
            throw new DomainException("NOTHING_TO_UNDO", "No active deliveries to undo.", HttpStatus.BAD_REQUEST);
        }
        UUID targetId = ids.get(0);
        jdbc.update("UPDATE deliveries SET is_voided = TRUE WHERE delivery_id = ?", targetId);
        jdbc.update("""
                INSERT INTO correction_audit (audit_id, match_id, innings_id, action, target_delivery_id, reason, actor_user_id)
                VALUES (?, ?, ?, 'UNDO_LAST', ?, 'Scorer undid last delivery', ?)
                """,
                UuidV7Generator.generate(), matchId, inningsId, targetId, userId
        );
        return Map.of("voidedDeliveryId", targetId, "status", "UNDONE");
    }

    @GetMapping("/audit")
    public List<AuditRowDto> audit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID matchId) {
        UUID userId = UUID.fromString(jwt.getSubject());
        verifyOwnerOrScorer(matchId, userId);
        return jdbc.query(
                "SELECT audit_id, action, reason, created_at::text FROM correction_audit WHERE match_id = ? ORDER BY created_at DESC LIMIT 100",
                (rs, i) -> new AuditRowDto(rs.getObject("audit_id", UUID.class), rs.getString("action"), rs.getString("reason"), rs.getString("created_at")),
                matchId
        );
    }

    private void verifyOwnerOrScorer(UUID matchId, UUID userId) {
        Integer allowed = jdbc.queryForObject("""
                SELECT COUNT(*) FROM match_permissions
                WHERE match_id = ? AND user_id = ? AND role IN ('OWNER', 'SCORER', 'CO_SCORER', 'TOURNAMENT_ADMIN')
                """, Integer.class, matchId, userId);
        if (allowed == null || allowed == 0) {
            throw new DomainException("FORBIDDEN", "Not authorized to score this match.", HttpStatus.FORBIDDEN);
        }
    }

    private MatchRules loadRules(UUID matchId) {
        List<String> rows = jdbc.queryForList("SELECT rules_json::text FROM match_rules WHERE match_id = ?", String.class, matchId);
        if (rows.isEmpty()) return MatchRules.standardT20();
        try {
            return mapper.readValue(rows.get(0), MatchRules.class);
        } catch (JsonProcessingException e) {
            return MatchRules.standardT20();
        }
    }

    private List<DeliveryInput> loadActiveDeliveries(UUID inningsId) {
        List<String> payloads = jdbc.queryForList(
                "SELECT event_payload::text FROM deliveries WHERE innings_id = ? AND NOT is_voided ORDER BY seq_no ASC",
                String.class, inningsId
        );
        List<DeliveryInput> out = new ArrayList<>();
        for (String p : payloads) {
            try {
                out.add(mapper.readValue(p, DeliveryInput.class));
            } catch (JsonProcessingException e) {
                throw new DomainException("EVENT_CORRUPT", "Failed to read stored delivery event.", HttpStatus.INTERNAL_SERVER_ERROR);
            }
        }
        return out;
    }

    private String toJson(Object o) {
        try {
            return mapper.writeValueAsString(o);
        } catch (JsonProcessingException e) {
            throw new DomainException("SERIALIZATION_ERROR", "Failed to serialize event payload.", HttpStatus.BAD_REQUEST);
        }
    }
}

