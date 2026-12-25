package com.umpier.scoring.engine;

/**
 * Overs must NEVER be stored as floating-point numbers.
 * Always store integer legalBalls and format exclusively through this helper.
 */
public final class OversFormatter {
    private OversFormatter() {}

    public static String format(int legalBalls, int ballsPerOver) {
        if (ballsPerOver <= 0) {
            throw new IllegalArgumentException("ballsPerOver must be > 0");
        }
        int completedOvers = legalBalls / ballsPerOver;
        int remBalls = legalBalls % ballsPerOver;
        return completedOvers + "." + remBalls;
    }

    public static String format(int legalBalls) {
        return format(legalBalls, 6);
    }
}
