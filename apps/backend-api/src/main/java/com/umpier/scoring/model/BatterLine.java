package com.umpier.scoring.model;

public record BatterLine(
        String playerId,
        int runs,
        int ballsFaced,
        int fours,
        int sixes,
        int dots,
        boolean out,
        boolean retiredHurt,
        String dismissalText
) {
    public static BatterLine empty(String playerId) {
        return new BatterLine(playerId, 0, 0, 0, 0, 0, false, false, null);
    }

    public Double strikeRate() {
        return ballsFaced == 0 ? null : (runs * 100.0) / ballsFaced;
    }
}
