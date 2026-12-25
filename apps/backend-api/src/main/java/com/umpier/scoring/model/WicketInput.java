package com.umpier.scoring.model;

public record WicketInput(
        String playerOutId,
        DismissalType dismissalType,
        String fielder1Id,
        String fielder2Id,
        String endDismissed,     // STRIKER | NON_STRIKER
        String incomingBatterId,
        boolean oneTipOneHand,
        boolean isDirectHit,
        String note
) {
    // Backwards-compatible 7-arg constructor for existing tests/vectors
    public WicketInput(
            String playerOutId,
            DismissalType dismissalType,
            String fielder1Id,
            String fielder2Id,
            String endDismissed,
            String incomingBatterId,
            boolean oneTipOneHand
    ) {
        this(playerOutId, dismissalType, fielder1Id, fielder2Id, endDismissed, incomingBatterId, oneTipOneHand, false, null);
    }
}
