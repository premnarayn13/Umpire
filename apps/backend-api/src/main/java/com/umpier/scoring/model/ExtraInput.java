package com.umpier.scoring.model;

import java.util.List;

public record ExtraInput(ExtraType type, int penaltyRuns, int runPart) {
    public int total() {
        return penaltyRuns + runPart;
    }
}
