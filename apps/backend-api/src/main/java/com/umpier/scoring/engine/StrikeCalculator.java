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

        String s = strikerId;
        String ns = nonStrikerId;

        if (wicket != null) {
            Crease postWicket = resolvePostWicket(
                    strikerId, nonStrikerId, completedRuns, battersCrossed,
                    wicket, mcc2022NewBatterTakesStrikeOnCatch
            );
            s = postWicket.strikerId();
            ns = postWicket.nonStrikerId();
        } else {
            int runsForSwap = (isOverthrow || (!isBoundaryFour && !isBoundarySix)) ? completedRuns : 0;
            if (Math.abs(runsForSwap) % 2 == 1) {
                String tmp = s;
                s = ns;
                ns = tmp;
            }
        }

        if (endOfOver) {
            String tmp = s;
            s = ns;
            ns = tmp;
        }

        return new Crease(s, ns);
