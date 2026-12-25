package com.umpier.common.web;

import com.umpier.scoring.engine.DeliveryProcessor;
import com.umpier.scoring.engine.OversFormatter;
import com.umpier.scoring.model.DeliveryInput;
import com.umpier.scoring.model.InningsState;
import com.umpier.scoring.model.MatchRules;
import com.umpier.scoring.model.ScoringResult;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Warmup API endpoints for health, format presets, and stateless scoring simulation.
 * Ideal for verifying the Java engine immediately over Swagger/curl or Postman.
 */
@RestController
@RequestMapping("/api/v1")
public class WarmupController {

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "service", "umpier-backend-api",
                "status", "UP",
                "javaVersion", System.getProperty("java.version"),
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/rules/presets")
    public Map<String, MatchRules> rulePresets() {
        return Map.of(
                "T20", MatchRules.standardT20(),
                "ODI", MatchRules.standardOdi(),
                "TEST", MatchRules.standardTest(),
                "STREET_GULLY_6", MatchRules.gullyStreet(6, 6),
                "BOX_CRICKET_8", MatchRules.gullyStreet(8, 7)
        );
    }

    public record SimulateRequest(
            MatchRules rules,
            InningsState state,
            List<DeliveryInput> deliveries
    ) {}
