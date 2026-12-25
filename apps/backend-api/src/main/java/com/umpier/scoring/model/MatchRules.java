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
    public static MatchRules standardT20() {
        return new MatchRules(
                "T20", 2, 20, 6, 11, 10,
                false, 4, 1, 1,
                true, true, true,
                false, 200,
                false, false, false, null
        );
    }

    public static MatchRules standardOdi() {
        return new MatchRules(
                "ODI", 2, 50, 6, 11, 10,
                false, 10, 1, 1,
                true, true, true,
                false, 200,
                false, false, false, null
        );
    }

    public static MatchRules standardTest() {
        return new MatchRules(
                "TEST", 4, null, 6, 11, 10,
                false, null, 1, 1,
                false, false, true,
