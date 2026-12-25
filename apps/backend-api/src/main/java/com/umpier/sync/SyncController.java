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
