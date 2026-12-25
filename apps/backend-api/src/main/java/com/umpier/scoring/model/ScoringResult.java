package com.umpier.scoring.model;

public record ScoringResult(boolean ok, InningsState state, ScoringError error, String commentary) {
    public static ScoringResult success(InningsState state, String commentary) {
        return new ScoringResult(true, state, null, commentary);
    }

    public static ScoringResult failure(String code, String message) {
        return new ScoringResult(false, null, new ScoringError(code, message), null);
    }
}
