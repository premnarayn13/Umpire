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

    @PostMapping("/scoring/simulate")
    public ResponseEntity<?> simulate(@RequestBody SimulateRequest req) {
        MatchRules rules = req.rules() != null ? req.rules() : MatchRules.standardT20();
        InningsState state = req.state();
        if (state == null || req.deliveries() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "state and deliveries are required"));
        }
        ScoringResult last = null;
        for (DeliveryInput delivery : req.deliveries()) {
            last = DeliveryProcessor.applyDelivery(state, delivery, rules);
            if (!last.ok()) {
                return ResponseEntity.unprocessableEntity().body(last);
            }
            state = last.state();
        }
        return ResponseEntity.ok(Map.of(
                "oversDisplay", OversFormatter.format(state.legalBalls(), rules.ballsPerOver()),
                "reconciled", state.isReconciled(),
                "state", state,
                "lastCommentary", last == null ? "" : last.commentary()
        ));
    }
}
