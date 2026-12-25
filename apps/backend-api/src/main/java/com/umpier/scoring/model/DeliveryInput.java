package com.umpier.scoring.model;

import java.util.List;

public record DeliveryInput(
        String clientEventId,
        String strikerId,
        String nonStrikerId,
        String bowlerId,
        int batRuns,
        boolean isBoundaryFour,
        boolean isBoundarySix,
        int completedRuns,
        boolean battersCrossed,
        boolean isOverthrow,
        boolean isDeadBall,
        List<ExtraInput> extras,
        WicketInput wicket,
        String manualCommentary
) {
    public DeliveryInput {
        extras = extras == null ? List.of() : List.copyOf(extras);
    }

    public static DeliveryInput normal(String eventId, String striker, String nonStriker, String bowler, int runs) {
        return new DeliveryInput(
                eventId, striker, nonStriker, bowler,
                runs, runs == 4, runs == 6,
                (runs == 4 || runs == 6) ? 0 : runs,
                false, false, false, List.of(), null, null
        );
    }
}
