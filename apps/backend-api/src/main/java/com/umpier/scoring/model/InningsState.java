package com.umpier.scoring.model;

import java.util.List;
import java.util.Map;

public record InningsState(
        String inningsId,
        int inningsNo,
        String battingTeamId,
        String bowlingTeamId,
        String status,                  // NOT_STARTED | LIVE | COMPLETED | DECLARED | FORFEITED
        String endReason,               // ALL_OUT | OVERS_COMPLETED | TARGET_REACHED | DECLARED | null
        Integer targetRuns,
        Integer revisedLegalBallsQuota,
        int seqNo,
        int totalRuns,
        int wicketsLost,
        int legalBalls,
        int currentOverLegalBalls,
        int currentOverBowlerRuns,
        List<OverBallToken> currentOverHistory,
        String strikerId,
        String nonStrikerId,
        String currentBowlerId,
        String lastCompletedBowlerId,
        boolean awaitingNewBatter,
        boolean awaitingNewBowler,
        boolean nextBallFreeHit,
        boolean lastManSoloMode,
        ExtrasBreakdown extras,
        Map<String, BatterLine> batters,
        Map<String, BowlerLine> bowlers,
        List<Partnership> partnerships,
        List<FallOfWicket> fallOfWickets,
        List<String> retiredHurtQueue,
        List<String> warnings
) {
