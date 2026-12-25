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
    public static InningsState start(
            String inningsId,
            int inningsNo,
            String battingTeamId,
            String bowlingTeamId,
            Integer targetRuns,
            String openingStrikerId,
            String openingNonStrikerId,
            String openingBowlerId
    ) {
        Map<String, BatterLine> batters = Map.of(
                openingStrikerId, BatterLine.empty(openingStrikerId),
                openingNonStrikerId, BatterLine.empty(openingNonStrikerId)
        );
        Map<String, BowlerLine> bowlers = Map.of(
                openingBowlerId, BowlerLine.empty(openingBowlerId)
        );
        List<Partnership> partnerships = List.of(
                new Partnership(1, openingStrikerId, openingNonStrikerId, 0, 0, 0, 0, 0, true, 0, null)
        );
        return new InningsState(
                inningsId, inningsNo, battingTeamId, bowlingTeamId,
                "LIVE", null, targetRuns, null,
                0, 0, 0, 0,
                0, 0, List.of(),
                openingStrikerId, openingNonStrikerId, openingBowlerId, null,
                false, false, false, false,
                ExtrasBreakdown.zero(),
                batters, bowlers, partnerships, List.of(), List.of(), List.of()
        );
    }

    public boolean isReconciled() {
        int batterRuns = batters.values().stream().mapToInt(BatterLine::runs).sum();
        return totalRuns == batterRuns + extras.total();
    }
}
