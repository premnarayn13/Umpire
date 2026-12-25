package com.umpier.scoring.engine;

import com.umpier.scoring.model.*;

import java.util.*;

/**
 * Pure, deterministic event-sourced delivery reducer.
 * Zero Spring, JPA, or SQL dependencies.
 */
public final class DeliveryProcessor {
    private DeliveryProcessor() {}

    public static ScoringResult applyDelivery(InningsState current, DeliveryInput input, MatchRules rules) {
        // 1. Validate state invariants
        if (!"LIVE".equals(current.status())) {
            return ScoringResult.failure("INNINGS_NOT_LIVE", "Cannot record delivery: innings status is " + current.status());
        }
        if (current.awaitingNewBatter()) {
            return ScoringResult.failure("AWAITING_NEW_BATTER", "Select incoming batter before recording next delivery.");
        }
        if (current.awaitingNewBowler() && Objects.equals(input.bowlerId(), current.lastCompletedBowlerId()) && !rules.allowConsecutiveOvers()) {
            return ScoringResult.failure("CONSECUTIVE_BOWLER", "Bowler bowled the previous over and cannot bowl consecutive overs.");
        }
        if (input.batRuns() < 0) {
            return ScoringResult.failure("NEGATIVE_RUNS", "batRuns cannot be negative.");
        }
        if (!current.lastManSoloMode() && Objects.equals(input.strikerId(), input.nonStrikerId())) {
            return ScoringResult.failure("DUPLICATE_ACTIVE_PLAYERS", "Striker and non-striker must be different players.");
        }
        if (Objects.equals(input.bowlerId(), input.strikerId()) || Objects.equals(input.bowlerId(), input.nonStrikerId())) {
            return ScoringResult.failure("DUPLICATE_ACTIVE_PLAYERS", "Bowler cannot also be batting.");
        }

        // Check max overs per bowler constraint
        BowlerLine existingBowler = current.bowlers().getOrDefault(input.bowlerId(), BowlerLine.empty(input.bowlerId()));
        if (rules.maxOversPerBowler() != null && existingBowler.legalBalls() >= rules.maxOversPerBowler() * rules.ballsPerOver()) {
            return ScoringResult.failure("BOWLER_MAX_OVERS_EXCEEDED", "Bowler has reached maximum overs quota.");
        }

        // Check dismissed player guard
        BatterLine strikerCheck = current.batters().get(input.strikerId());
        if (strikerCheck != null && strikerCheck.out()) {
            return ScoringResult.failure("PLAYER_ALREADY_DISMISSED", "Striker is already dismissed.");
        }

        // 2. Dead ball short-circuit (preserves free hit!)
        if (input.isDeadBall()) {
