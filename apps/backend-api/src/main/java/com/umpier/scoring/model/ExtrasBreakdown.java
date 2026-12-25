package com.umpier.scoring.model;

public record ExtrasBreakdown(
        int wides,
        int noBalls,
        int byes,
        int legByes,
        int penalties
) {
    public static ExtrasBreakdown zero() {
        return new ExtrasBreakdown(0, 0, 0, 0, 0);
    }

    public int total() {
        return wides + noBalls + byes + legByes + penalties;
    }
}
