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
