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

