package com.umpier.scoring.model;

public enum DismissalType {
    BOWLED(true, true, false),
    CAUGHT(true, true, true),
    CAUGHT_AND_BOWLED(true, true, false),
    LBW(true, true, false),
    STUMPED(true, true, true),
    HIT_WICKET(true, true, false),
    RUN_OUT(false, true, true),
    OBSTRUCTING_FIELD(false, true, false),
    HIT_BALL_TWICE(false, true, false),
    TIMED_OUT(false, true, false),
    RETIRED_OUT(false, true, false),
    RETIRED_HURT(false, false, false);

    private final boolean creditedToBowler;
    private final boolean countsAsTeamWicket;
    private final boolean requiresFielder;

    DismissalType(boolean creditedToBowler, boolean countsAsTeamWicket, boolean requiresFielder) {
        this.creditedToBowler = creditedToBowler;
        this.countsAsTeamWicket = countsAsTeamWicket;
        this.requiresFielder = requiresFielder;
    }

    public boolean isCreditedToBowler() {
        return creditedToBowler;
    }

    public boolean isCountsAsTeamWicket() {
        return countsAsTeamWicket;
    }

    public boolean isRequiresFielder() {
        return requiresFielder;
    }

    public boolean isAllowedOnFreeHit() {
        return switch (this) {
            case RUN_OUT, OBSTRUCTING_FIELD, HIT_BALL_TWICE, RETIRED_HURT, RETIRED_OUT -> true;
            default -> false;
        };
    }

    public boolean isAllowedOnWide() {
        return switch (this) {
            case STUMPED, HIT_WICKET, RUN_OUT, OBSTRUCTING_FIELD, RETIRED_HURT, RETIRED_OUT -> true;
            default -> false;
        };
    }

    public boolean isAllowedOnNoBall() {
        return switch (this) {
            case RUN_OUT, OBSTRUCTING_FIELD, HIT_BALL_TWICE, RETIRED_HURT, RETIRED_OUT -> true;
            default -> false;
        };
    }
}
