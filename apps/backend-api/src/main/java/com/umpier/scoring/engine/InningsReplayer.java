package com.umpier.scoring.engine;

import com.umpier.scoring.model.DeliveryInput;
import com.umpier.scoring.model.InningsState;
import com.umpier.scoring.model.MatchRules;
import com.umpier.scoring.model.ScoringResult;

import java.util.List;

/**
 * Deterministic replay engine for Undo, Edit, Audit, and Verification.
 */
public final class InningsReplayer {
    private InningsReplayer() {}

    public static ScoringResult replay(InningsState initialState, List<DeliveryInput> events, MatchRules rules) {
        InningsState state = initialState;
        String lastCommentary = "";
