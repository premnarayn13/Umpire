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
