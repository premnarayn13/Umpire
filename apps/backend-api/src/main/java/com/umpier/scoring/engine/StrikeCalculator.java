package com.umpier.scoring.engine;

import com.umpier.scoring.model.DismissalType;
import com.umpier.scoring.model.WicketInput;

public final class StrikeCalculator {
    private StrikeCalculator() {}

    public record Crease(String strikerId, String nonStrikerId) {}

    public static Crease computeNextStrike(
            String strikerId,
            String nonStrikerId,
            int completedRuns,
            boolean isBoundaryFour,
            boolean isBoundarySix,
            boolean isOverthrow,
            boolean battersCrossed,
            WicketInput wicket,
            boolean mcc2022NewBatterTakesStrikeOnCatch,
            boolean endOfOver,
            boolean lastManSoloMode
    ) {
        if (lastManSoloMode) {
            return new Crease(strikerId, strikerId);
        }
