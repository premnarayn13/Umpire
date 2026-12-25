package com.umpier.scoring.engine;

public final class CricketMath {
    private CricketMath() {}

    public static double currentRunRate(int totalRuns, int legalBalls, int ballsPerOver) {
        if (legalBalls <= 0) {
            return 0.0;
        }
        return (totalRuns * (double) ballsPerOver) / legalBalls;
    }

    public static Double requiredRunRate(Integer targetRuns, int totalRuns, int legalBalls, Integer quotaBalls, int ballsPerOver) {
        if (targetRuns == null || quotaBalls == null) {
            return null;
        }
        int runsRequired = Math.max(0, targetRuns - totalRuns);
        int ballsRemaining = quotaBalls - legalBalls;
        if (ballsRemaining <= 0) {
            return null;
        }
        return (runsRequired * (double) ballsPerOver) / ballsRemaining;
    }

    public static Integer projectedScore(int totalRuns, int legalBalls, Integer quotaBalls, int ballsPerOver) {
        if (quotaBalls == null || legalBalls < ballsPerOver) {
            return null;
        }
        return (int) Math.round((totalRuns / (double) legalBalls) * quotaBalls);
    }

    public static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public static double netRunRate(
            int totalRunsScored,
            int totalEffectiveBallsFaced,
            int totalRunsConceded,
            int totalEffectiveBallsBowled,
            int ballsPerOver
    ) {
        double rrFor = totalEffectiveBallsFaced <= 0 ? 0.0 : (totalRunsScored * (double) ballsPerOver) / totalEffectiveBallsFaced;
        double rrAgainst = totalEffectiveBallsBowled <= 0 ? 0.0 : (totalRunsConceded * (double) ballsPerOver) / totalEffectiveBallsBowled;
        return Math.round((rrFor - rrAgainst) * 1000.0) / 1000.0;
    }
}
