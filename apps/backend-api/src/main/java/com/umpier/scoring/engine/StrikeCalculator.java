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
    }

    private static Crease resolvePostWicket(
            String strikerId,
            String nonStrikerId,
            int completedRuns,
            boolean battersCrossed,
            WicketInput wicket,
            boolean mcc2022NewBatterTakesStrikeOnCatch
    ) {
        String incoming = wicket.incomingBatterId();
        boolean outIsStriker = wicket.playerOutId().equals(strikerId);
        String survivor = outIsStriker ? nonStrikerId : strikerId;

        DismissalType type = wicket.dismissalType();
        if (type == DismissalType.CAUGHT || type == DismissalType.CAUGHT_AND_BOWLED) {
            if (mcc2022NewBatterTakesStrikeOnCatch) {
                // MCC Law 18.11 (Oct 2022): New batter ALWAYS takes striker's end before end-of-over swap
                return new Crease(incoming, survivor);
            }
            return battersCrossed ? new Crease(survivor, incoming) : new Crease(incoming, survivor);
        }

        if (type == DismissalType.BOWLED || type == DismissalType.LBW
                || type == DismissalType.STUMPED || type == DismissalType.HIT_WICKET
                || type == DismissalType.HIT_BALL_TWICE) {
            return new Crease(incoming, survivor);
        }

        if (type == DismissalType.RUN_OUT) {
            // Determine physical end of surviving batter using endDismissed when provided,
            // otherwise compute from completedRuns parity + battersCrossed.
            boolean survivorAtStrikerEnd;
            if (wicket.endDismissed() != null && !wicket.endDismissed().isBlank()) {
                survivorAtStrikerEnd = "NON_STRIKER".equalsIgnoreCase(wicket.endDismissed());
            } else {
                boolean outOriginallyAtStriker = outIsStriker;
                boolean crossedTotal = (completedRuns % 2 == 1) ^ battersCrossed;
                boolean survivorCurrentlyAtStriker = outOriginallyAtStriker ? crossedTotal : !crossedTotal;
                survivorAtStrikerEnd = survivorCurrentlyAtStriker;
            }
            return survivorAtStrikerEnd
                    ? new Crease(survivor, incoming)
                    : new Crease(incoming, survivor);
        }

        // Retired hurt / retired out / obstructing field
        if (outIsStriker) {
            return new Crease(incoming, survivor);
        }
        return new Crease(survivor, incoming);
    }
}
