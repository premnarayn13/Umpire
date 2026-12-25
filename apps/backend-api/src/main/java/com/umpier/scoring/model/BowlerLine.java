package com.umpier.scoring.model;

public record BowlerLine(
        String playerId,
        int legalBalls,
        int maidens,
        int runsConceded,
        int wickets,
        int wides,
        int noBalls,
        int dots,
        int foursConceded,
        int sixesConceded
) {
    public static BowlerLine empty(String playerId) {
        return new BowlerLine(playerId, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }

    public Double economy(int ballsPerOver) {
        return legalBalls == 0 ? null : (runsConceded * (double) ballsPerOver) / legalBalls;
    }

    public Double average() {
        return wickets == 0 ? null : runsConceded / (double) wickets;
    }

    public Double strikeRate() {
        return wickets == 0 ? null : legalBalls / (double) wickets;
    }
}
