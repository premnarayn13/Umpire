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
        for (DeliveryInput ev : events) {
            ScoringResult res = DeliveryProcessor.applyDelivery(state, ev, rules);
            if (!res.ok()) {
                return res;
            }
            state = res.state();
            lastCommentary = res.commentary();
        }
        return ScoringResult.success(state, lastCommentary);
    }

    public static ScoringResult undoLastAndReplay(InningsState initialState, List<DeliveryInput> events, MatchRules rules) {
        if (events.isEmpty()) {
            return ScoringResult.failure("NOTHING_TO_UNDO", "No deliveries recorded yet.");
        }
        return replay(initialState, events.subList(0, events.size() - 1), rules);
    }
}
