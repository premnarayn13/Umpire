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
