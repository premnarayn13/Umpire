package com.umpier.scoring.model;

public record Partnership(
        int wicketNo,
        String batterAId,
        String batterBId,
        int runs,
        int legalBalls,
        int batterARuns,
        int batterBRuns,
        int extrasRuns,
        boolean active,
        int startedBall,
        Integer endedBall
) {}
