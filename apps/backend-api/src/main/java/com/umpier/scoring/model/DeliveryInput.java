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
