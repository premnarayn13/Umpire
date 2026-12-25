package com.umpier.scoring.model;

public record FallOfWicket(
        int wicketNo,
        String playerOutId,
        int teamScore,
        int legalBalls,
        String clientEventId
) {}
