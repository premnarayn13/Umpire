package com.umpier.scoring.engine;

import com.umpier.scoring.model.*;

import java.util.*;

/**
 * Pure, deterministic event-sourced delivery reducer.
 * Zero Spring, JPA, or SQL dependencies.
 */
public final class DeliveryProcessor {
    private DeliveryProcessor() {}

    public static ScoringResult applyDelivery(InningsState current, DeliveryInput input, MatchRules rules) {
        // 1. Validate state invariants
        if (!"LIVE".equals(current.status())) {
            return ScoringResult.failure("INNINGS_NOT_LIVE", "Cannot record delivery: innings status is " + current.status());
        }
        if (current.awaitingNewBatter()) {
            return ScoringResult.failure("AWAITING_NEW_BATTER", "Select incoming batter before recording next delivery.");
        }
        if (current.awaitingNewBowler() && Objects.equals(input.bowlerId(), current.lastCompletedBowlerId()) && !rules.allowConsecutiveOvers()) {
            return ScoringResult.failure("CONSECUTIVE_BOWLER", "Bowler bowled the previous over and cannot bowl consecutive overs.");
        }
        if (input.batRuns() < 0) {
            return ScoringResult.failure("NEGATIVE_RUNS", "batRuns cannot be negative.");
        }
        if (!current.lastManSoloMode() && Objects.equals(input.strikerId(), input.nonStrikerId())) {
            return ScoringResult.failure("DUPLICATE_ACTIVE_PLAYERS", "Striker and non-striker must be different players.");
        }
        if (Objects.equals(input.bowlerId(), input.strikerId()) || Objects.equals(input.bowlerId(), input.nonStrikerId())) {
            return ScoringResult.failure("DUPLICATE_ACTIVE_PLAYERS", "Bowler cannot also be batting.");
        }

        // Check max overs per bowler constraint
        BowlerLine existingBowler = current.bowlers().getOrDefault(input.bowlerId(), BowlerLine.empty(input.bowlerId()));
        if (rules.maxOversPerBowler() != null && existingBowler.legalBalls() >= rules.maxOversPerBowler() * rules.ballsPerOver()) {
            return ScoringResult.failure("BOWLER_MAX_OVERS_EXCEEDED", "Bowler has reached maximum overs quota.");
        }

        // Check dismissed player guard
        BatterLine strikerCheck = current.batters().get(input.strikerId());
        if (strikerCheck != null && strikerCheck.out()) {
            return ScoringResult.failure("PLAYER_ALREADY_DISMISSED", "Striker is already dismissed.");
        }

        // 2. Dead ball short-circuit (preserves free hit!)
        if (input.isDeadBall()) {
            List<OverBallToken> hist = new ArrayList<>(current.currentOverHistory());
            hist.add(new OverBallToken(input.clientEventId(), "DB", "DEAD_BALL", 0, false));
            InningsState next = new InningsState(
                    current.inningsId(), current.inningsNo(), current.battingTeamId(), current.bowlingTeamId(),
                    current.status(), current.endReason(), current.targetRuns(), current.revisedLegalBallsQuota(),
                    current.seqNo() + 1, current.totalRuns(), current.wicketsLost(), current.legalBalls(),
                    current.currentOverLegalBalls(), current.currentOverBowlerRuns(), List.copyOf(hist),
                    current.strikerId(), current.nonStrikerId(), input.bowlerId(), current.lastCompletedBowlerId(),
                    false, false, current.nextBallFreeHit(), current.lastManSoloMode(),
                    current.extras(), current.batters(), current.bowlers(),
                    current.partnerships(), current.fallOfWickets(), current.retiredHurtQueue(), current.warnings()
            );
            return ScoringResult.success(next, "Dead ball — no run, ball will be re-bowled.");
        }

        // 3. Classify extras & legality
        boolean hasWide = false;
        boolean hasNoBall = false;
        int wideRuns = 0, noBallPenalty = 0, byeRuns = 0, legByeRuns = 0, penaltyRuns = 0;
        int bowlerExtraRuns = 0;
        int physicalRunsFromExtras = 0;

        for (ExtraInput ex : input.extras()) {
            int tot = ex.total();
            switch (ex.type()) {
                case WIDE -> {
                    hasWide = true;
                    wideRuns += tot;
                    bowlerExtraRuns += tot;
                    physicalRunsFromExtras += ex.runPart();
                }
                case NO_BALL -> {
                    hasNoBall = true;
                    noBallPenalty += ex.penaltyRuns() > 0 ? ex.penaltyRuns() : rules.noBallPenaltyRuns();
                    bowlerExtraRuns += (ex.penaltyRuns() > 0 ? ex.penaltyRuns() : rules.noBallPenaltyRuns());
                    physicalRunsFromExtras += ex.runPart();
                }
                case BYE -> {
                    byeRuns += tot;
                    physicalRunsFromExtras += ex.runPart();
                }
                case LEG_BYE -> {
                    legByeRuns += tot;
                    physicalRunsFromExtras += ex.runPart();
                }
                case PENALTY_BATTING, PENALTY_FIELDING -> penaltyRuns += tot;
            }
        }

        boolean isLegalDelivery = !hasWide && !hasNoBall;
        boolean wasFreeHit = current.nextBallFreeHit();

        // 4. Validate wicket dismissal legality
        WicketInput wicket = input.wicket();
        if (wicket != null) {
            DismissalType dt = wicket.dismissalType();
            if (wasFreeHit && !dt.isAllowedOnFreeHit()) {
                return ScoringResult.failure("INVALID_DISMISSAL_ON_FREE_HIT",
                        dt + " is not allowed on a Free Hit delivery.");
            }
            if (hasWide && !dt.isAllowedOnWide()) {
                return ScoringResult.failure("INVALID_DISMISSAL_ON_WIDE",
                        dt + " is not allowed on a Wide delivery.");
            }
            if (hasNoBall && !dt.isAllowedOnNoBall()) {
                return ScoringResult.failure("INVALID_DISMISSAL_ON_NO_BALL",
                        dt + " is not allowed on a No-Ball delivery.");
            }
            if (wicket.oneTipOneHand() && !(rules.customStreetEnabled() && rules.oneTipOneHandOut())) {
                return ScoringResult.failure("CUSTOM_RULE_DISABLED",
                        "One-tip one-hand dismissal is disabled in current match rules.");
            }
        }

        // 5. Compute run totals
        int extraTotal = wideRuns + noBallPenalty + byeRuns + legByeRuns + penaltyRuns;
        int teamRunsAdded = input.batRuns() + extraTotal;
        int bowlerRunsAdded = input.batRuns() + bowlerExtraRuns;

        // 6. Update batter stats (MCC: No-Ball counts as ball faced; Wide does NOT)
        Map<String, BatterLine> nextBatters = new LinkedHashMap<>(current.batters());
        BatterLine striker = nextBatters.getOrDefault(input.strikerId(), BatterLine.empty(input.strikerId()));
        nextBatters.putIfAbsent(input.nonStrikerId(), BatterLine.empty(input.nonStrikerId()));

        int batterBallsAdded = hasWide ? 0 : 1;
        int foursAdded = input.isBoundaryFour() ? 1 : 0;
        int sixesAdded = input.isBoundarySix() ? 1 : 0;
        int batterDotAdded = (!hasWide && input.batRuns() == 0) ? 1 : 0;

        BatterLine updatedStriker = new BatterLine(
                striker.playerId(),
                striker.runs() + input.batRuns(),
                striker.ballsFaced() + batterBallsAdded,
                striker.fours() + foursAdded,
                striker.sixes() + sixesAdded,
                striker.dots() + batterDotAdded,
                striker.out(),
                false,
                striker.dismissalText()
        );
        nextBatters.put(input.strikerId(), updatedStriker);

        // 7. Update bowler stats
        Map<String, BowlerLine> nextBowlers = new LinkedHashMap<>(current.bowlers());
        boolean bowlerWicket = wicket != null && wicket.dismissalType().isCreditedToBowler();
        int newLegalBalls = current.legalBalls() + (isLegalDelivery ? 1 : 0);
        int newOverLegalBalls = current.currentOverLegalBalls() + (isLegalDelivery ? 1 : 0);
        int newOverBowlerRuns = current.currentOverBowlerRuns() + bowlerRunsAdded;
        boolean overCompleted = isLegalDelivery && newOverLegalBalls == rules.ballsPerOver();
        int maidenAdded = (overCompleted && newOverBowlerRuns == 0) ? 1 : 0;
        int bowlerDotAdded = (isLegalDelivery && bowlerRunsAdded == 0) ? 1 : 0;

        BowlerLine updatedBowler = new BowlerLine(
                input.bowlerId(),
                existingBowler.legalBalls() + (isLegalDelivery ? 1 : 0),
                existingBowler.maidens() + maidenAdded,
                existingBowler.runsConceded() + bowlerRunsAdded,
                existingBowler.wickets() + (bowlerWicket ? 1 : 0),
                existingBowler.wides() + (hasWide ? 1 : 0),
                existingBowler.noBalls() + (hasNoBall ? 1 : 0),
                existingBowler.dots() + bowlerDotAdded,
                existingBowler.foursConceded() + foursAdded,
                existingBowler.sixesConceded() + sixesAdded
        );
        nextBowlers.put(input.bowlerId(), updatedBowler);

        // 8. Update extras breakdown
        ExtrasBreakdown nextExtras = new ExtrasBreakdown(
                current.extras().wides() + wideRuns,
                current.extras().noBalls() + noBallPenalty,
                current.extras().byes() + byeRuns,
                current.extras().legByes() + legByeRuns,
                current.extras().penalties() + penaltyRuns
        );

        // 9. Wickets, FOW, Partnerships & Retired Hurt
        int newTotalRuns = current.totalRuns() + teamRunsAdded;
        int newWicketsLost = current.wicketsLost();
        List<FallOfWicket> nextFow = new ArrayList<>(current.fallOfWickets());
        List<Partnership> nextPartnerships = new ArrayList<>(current.partnerships());
        List<String> nextRetired = new ArrayList<>(current.retiredHurtQueue());
        List<String> nextWarnings = new ArrayList<>();

        // Update active partnership first
        if (!nextPartnerships.isEmpty()) {
            int lastIdx = nextPartnerships.size() - 1;
            Partnership active = nextPartnerships.get(lastIdx);
            int aAdd = input.strikerId().equals(active.batterAId()) ? input.batRuns() : 0;
            int bAdd = input.strikerId().equals(active.batterBId()) ? input.batRuns() : 0;
            nextPartnerships.set(lastIdx, new Partnership(
                    active.wicketNo(), active.batterAId(), active.batterBId(),
                    active.runs() + teamRunsAdded,
                    active.legalBalls() + (isLegalDelivery ? 1 : 0),
                    active.batterARuns() + aAdd,
                    active.batterBRuns() + bAdd,
                    active.extrasRuns() + extraTotal,
                    active.active(), active.startedBall(), active.endedBall()
            ));
        }

        boolean awaitingNewBatter = false;
        boolean nextLastManSolo = current.lastManSoloMode();
        if (wicket != null) {
            BatterLine outLine = nextBatters.getOrDefault(wicket.playerOutId(), BatterLine.empty(wicket.playerOutId()));
            String dismissalText = formatDismissal(wicket, input.bowlerId());
            if (wicket.dismissalType() == DismissalType.RETIRED_HURT) {
                nextBatters.put(wicket.playerOutId(), new BatterLine(
                        outLine.playerId(), outLine.runs(), outLine.ballsFaced(), outLine.fours(),
                        outLine.sixes(), outLine.dots(), false, true, "retired hurt"
                ));
                if (!nextRetired.contains(wicket.playerOutId())) {
                    nextRetired.add(wicket.playerOutId());
                }
            } else {
                newWicketsLost += 1;
                nextBatters.put(wicket.playerOutId(), new BatterLine(
                        outLine.playerId(), outLine.runs(), outLine.ballsFaced(), outLine.fours(),
                        outLine.sixes(), outLine.dots(), true, false, dismissalText
                ));
                nextFow.add(new FallOfWicket(newWicketsLost, wicket.playerOutId(), newTotalRuns, newLegalBalls, input.clientEventId()));
            }

            // Close current partnership
            if (!nextPartnerships.isEmpty()) {
                int lastIdx = nextPartnerships.size() - 1;
                Partnership closed = nextPartnerships.get(lastIdx);
                nextPartnerships.set(lastIdx, new Partnership(
                        closed.wicketNo(), closed.batterAId(), closed.batterBId(),
                        closed.runs(), closed.legalBalls(), closed.batterARuns(), closed.batterBRuns(),
                        closed.extrasRuns(), false, closed.startedBall(), newLegalBalls
                ));
            }

            // Street rule: last man batting solo transition!
            if (rules.customStreetEnabled() && rules.lastManBatting()
                    && newWicketsLost == rules.playersPerTeam() - 1 && !nextLastManSolo) {
                nextLastManSolo = true;
            } else if (wicket.incomingBatterId() == null && newWicketsLost < rules.effectiveMaxWickets()) {
                awaitingNewBatter = true;
            } else if (wicket.incomingBatterId() != null && newWicketsLost < rules.effectiveMaxWickets()) {
                nextBatters.putIfAbsent(wicket.incomingBatterId(), BatterLine.empty(wicket.incomingBatterId()));
                nextRetired.remove(wicket.incomingBatterId());
                String survivor = wicket.playerOutId().equals(input.strikerId()) ? input.nonStrikerId() : input.strikerId();
                nextPartnerships.add(new Partnership(
                        newWicketsLost + 1, survivor, wicket.incomingBatterId(),
                        0, 0, 0, 0, 0, true, newLegalBalls, null
                ));
            }
        }

        // Check mandatory retire-at-score warning
        if (rules.customStreetEnabled() && rules.retireAtScore() != null) {
            BatterLine updatedAfter = nextBatters.get(input.strikerId());
            if (updatedAfter != null && !updatedAfter.out() && updatedAfter.runs() >= rules.retireAtScore()
                    && striker.runs() < rules.retireAtScore()) {
                nextWarnings.add("RETIRE_AT_SCORE_REACHED:" + input.strikerId());
            }
        }

        // 10. Compute next Free Hit state
        boolean nextFreeHit = false;
        if (rules.freeHitEnabled()) {
            if (hasNoBall) {
                nextFreeHit = true;
            } else if (wasFreeHit && hasWide && rules.freeHitOnWideOfFreeHit()) {
                nextFreeHit = true;
            }
        }

        // 11. Compute Strike Rotation (+ end-of-over swap)
        int runsForStrike = input.completedRuns() > 0 ? input.completedRuns()
                : (physicalRunsFromExtras > 0 ? physicalRunsFromExtras : input.batRuns());
        StrikeCalculator.Crease nextCrease = StrikeCalculator.computeNextStrike(
                input.strikerId(), input.nonStrikerId(),
                runsForStrike, input.isBoundaryFour(), input.isBoundarySix(),
                input.isOverthrow(), input.battersCrossed(),
                wicket, rules.mcc2022NewBatterTakesStrikeOnCatch(),
                overCompleted, nextLastManSolo
        );

        // 12. Check innings completion FIRST (target reached / all out / quota exhausted)
        Integer quota = current.revisedLegalBallsQuota() != null ? current.revisedLegalBallsQuota() : rules.legalBallsQuota();
        String nextStatus = current.status();
        String nextEndReason = null;

        if (current.targetRuns() != null && newTotalRuns >= current.targetRuns()) {
            nextStatus = "COMPLETED";
            nextEndReason = "TARGET_REACHED";
            awaitingNewBatter = false;
        } else if (newWicketsLost >= rules.effectiveMaxWickets()) {
            nextStatus = "COMPLETED";
            nextEndReason = "ALL_OUT";
            awaitingNewBatter = false;
        } else if (quota != null && newLegalBalls >= quota) {
            nextStatus = "COMPLETED";
            nextEndReason = "OVERS_COMPLETED";
            awaitingNewBatter = false;
        }

        boolean awaitingNewBowler = overCompleted && "LIVE".equals(nextStatus);

        // Ball token & history
        List<OverBallToken> nextOverHistory = new ArrayList<>(current.currentOverHistory());
        OverBallToken token = buildToken(input, hasWide, hasNoBall, byeRuns, legByeRuns, penaltyRuns, teamRunsAdded, isLegalDelivery);
        if (overCompleted) {
            nextOverHistory = List.of();
        } else {
            nextOverHistory.add(token);
        }

        InningsState nextState = new InningsState(
                current.inningsId(), current.inningsNo(), current.battingTeamId(), current.bowlingTeamId(),
                nextStatus, nextEndReason, current.targetRuns(), current.revisedLegalBallsQuota(),
                current.seqNo() + 1, newTotalRuns, newWicketsLost, newLegalBalls,
                overCompleted ? 0 : newOverLegalBalls,
                overCompleted ? 0 : newOverBowlerRuns,
                List.copyOf(nextOverHistory),
                nextCrease.strikerId(), nextCrease.nonStrikerId(),
                overCompleted ? null : input.bowlerId(),
                overCompleted ? input.bowlerId() : current.lastCompletedBowlerId(),
                awaitingNewBatter, awaitingNewBowler, nextFreeHit, nextLastManSolo,
                nextExtras,
                Collections.unmodifiableMap(nextBatters),
                Collections.unmodifiableMap(nextBowlers),
                List.copyOf(nextPartnerships),
                List.copyOf(nextFow),
                List.copyOf(nextRetired),
                List.copyOf(nextWarnings)
        );

        String commentary = buildCommentary(input, hasWide, hasNoBall, byeRuns, legByeRuns, teamRunsAdded, wicket, nextState, overCompleted, rules);
        return ScoringResult.success(nextState, commentary);
    }

    private static String formatDismissal(WicketInput w, String bowlerId) {
        String suffix = (w.note() != null && !w.note().isBlank()) ? " [" + w.note().trim() + "]" : "";
        return switch (w.dismissalType()) {
            case BOWLED -> "b " + bowlerId + suffix;
            case CAUGHT -> (w.oneTipOneHand() ? "c (1T1H) " : "c ") + w.fielder1Id() + " b " + bowlerId + suffix;
            case CAUGHT_AND_BOWLED -> "c & b " + bowlerId + suffix;
            case LBW -> "lbw b " + bowlerId + suffix;
            case STUMPED -> "st " + w.fielder1Id() + " b " + bowlerId + suffix;
            case HIT_WICKET -> "hit wicket b " + bowlerId + suffix;
            case RUN_OUT -> w.isDirectHit()
                    ? "run out (Direct Hit — " + w.fielder1Id() + ")" + suffix
                    : (w.fielder2Id() != null
                        ? "run out (" + w.fielder1Id() + " / " + w.fielder2Id() + ")" + suffix
                        : "run out (" + w.fielder1Id() + ")" + suffix);
            case OBSTRUCTING_FIELD -> "obstructing the field" + suffix;
            case HIT_BALL_TWICE -> "hit the ball twice" + suffix;
            case TIMED_OUT -> "timed out" + suffix;
            case RETIRED_OUT -> "retired out" + suffix;
            case RETIRED_HURT -> "retired hurt" + suffix;
        };
    }

    private static OverBallToken buildToken(
            DeliveryInput input, boolean hasWide, boolean hasNoBall,
            int byes, int legByes, int penalties, int teamRuns, boolean legal
    ) {
        if (input.wicket() != null) {
            String prefix = hasWide ? "WD+" : (hasNoBall ? "NB+" : "");
            return new OverBallToken(input.clientEventId(), prefix + "W", "WICKET", teamRuns, legal);
        }
        if (hasWide) {
            return new OverBallToken(input.clientEventId(), teamRuns > 1 ? "WD+" + (teamRuns - 1) : "WD", "WIDE", teamRuns, false);
        }
        if (hasNoBall) {
            return new OverBallToken(input.clientEventId(), teamRuns > 1 ? "NB+" + (teamRuns - 1) : "NB", "NO_BALL", teamRuns, false);
        }
        if (byes > 0) {
            return new OverBallToken(input.clientEventId(), "B" + byes, "BYE", teamRuns, legal);
        }
        if (legByes > 0) {
            return new OverBallToken(input.clientEventId(), "LB" + legByes, "LEG_BYE", teamRuns, legal);
        }
        if (penalties > 0 && input.batRuns() == 0) {
            return new OverBallToken(input.clientEventId(), "P+" + penalties, "PENALTY", teamRuns, legal);
        }
        if (input.isBoundarySix()) {
            return new OverBallToken(input.clientEventId(), "6", "SIX", teamRuns, legal);
        }
        if (input.isBoundaryFour()) {
            return new OverBallToken(input.clientEventId(), "4", "FOUR", teamRuns, legal);
        }
        return new OverBallToken(input.clientEventId(), String.valueOf(teamRuns), teamRuns == 0 ? "DOT" : "RUN", teamRuns, legal);
    }

    private static String buildCommentary(
            DeliveryInput input, boolean hasWide, boolean hasNoBall,
            int byes, int legByes, int teamRuns, WicketInput wicket,
            InningsState nextState, boolean overCompleted, MatchRules rules
    ) {
        StringBuilder sb = new StringBuilder();
        if (wicket != null) {
            sb.append("WICKET! ").append(wicket.playerOutId()).append(" ")
              .append(formatDismissal(wicket, input.bowlerId())).append(".");
        } else if (hasWide) {
            sb.append("WIDE! +").append(teamRuns).append(" run(s).");
        } else if (hasNoBall) {
            sb.append("NO BALL! ").append(input.batRuns()).append(" run(s) off the bat");
            if (rules.freeHitEnabled()) sb.append("; free hit next ball");
            sb.append(".");
        } else if (byes > 0) {
            sb.append(byes).append(" bye(s).");
        } else if (legByes > 0) {
            sb.append(legByes).append(" leg bye(s).");
        } else if (input.isBoundarySix()) {
            sb.append("SIX! ").append(input.strikerId()).append(" hits a maximum.");
        } else if (input.isBoundaryFour()) {
            sb.append("FOUR! ").append(input.strikerId()).append(" finds the boundary.");
        } else if (teamRuns == 0) {
            sb.append("No run.");
        } else {
            sb.append(teamRuns).append(" run(s).");
        }
        if ("COMPLETED".equals(nextState.status())) {
            sb.append(" Innings complete: ").append(nextState.totalRuns()).append("/").append(nextState.wicketsLost())
              .append(" (").append(OversFormatter.format(nextState.legalBalls(), rules.ballsPerOver())).append(" ov).");
        } else if (overCompleted) {
            sb.append(" End of over ").append(nextState.legalBalls() / rules.ballsPerOver()).append(".");
        }
        return sb.toString();
    }
}
