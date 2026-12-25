package com.umpier.scoring.model;

public record OverBallToken(
        String clientEventId,
        String label,
        String kind,
        int teamRuns,
        boolean legal
) {}
