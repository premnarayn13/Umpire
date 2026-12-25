package com.umpier.scoring.model;

/**
 * Configurable match rules (zero hardcoded formats).
 */
public record MatchRules(
        String format,
        int inningsCount,
        Integer oversPerInnings,
        int ballsPerOver,
        int playersPerTeam,
        int maxWickets,
        boolean allowConsecutiveOvers,
        Integer maxOversPerBowler,
        int widePenaltyRuns,
        int noBallPenaltyRuns,
        boolean freeHitEnabled,
        boolean freeHitOnWideOfFreeHit,
        boolean mcc2022NewBatterTakesStrikeOnCatch,
        boolean followOnEnabled,
        int followOnMinLead,
        boolean customStreetEnabled,
        boolean oneTipOneHandOut,
        boolean lastManBatting,
        Integer retireAtScore
) {
