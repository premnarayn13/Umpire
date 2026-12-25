package com.umpier.scoring;

import com.umpier.scoring.engine.*;
import com.umpier.scoring.model.*;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class ScoringEngineScenarioTest {

    @Test
    void oversFormatterNeverUsesFloats() {
        assertThat(OversFormatter.format(0)).isEqualTo("0.0");
        assertThat(OversFormatter.format(30)).isEqualTo("5.0");
        assertThat(OversFormatter.format(35)).isEqualTo("5.5");
        assertThat(OversFormatter.format(36)).isEqualTo("6.0");
        assertThat(OversFormatter.format(120)).isEqualTo("20.0");
    }

    @Test
    void wideBreaksMaidenAndDoesNotAddBallFaced() {
        MatchRules rules = MatchRules.standardT20();
        InningsState s = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        s = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "w1", "P1", "P2", "B1", 0, false, false, 0, false, false, false,
                List.of(new ExtraInput(ExtraType.WIDE, 1, 0)), null, null
        ), rules).state();
        for (int i = 0; i < 6; i++) {
            s = DeliveryProcessor.applyDelivery(s, DeliveryInput.normal("d" + i, s.strikerId(), s.nonStrikerId(), "B1", 0), rules).state();
        }
        assertThat(s.totalRuns()).isEqualTo(1);
        assertThat(s.legalBalls()).isEqualTo(6);
        assertThat(s.batters().get("P1").ballsFaced()).isEqualTo(6);
        assertThat(s.bowlers().get("B1").maidens()).isZero();
        assertThat(s.bowlers().get("B1").wides()).isEqualTo(1);
        assertThat(s.isReconciled()).isTrue();
    }

    @Test
    void caughtDismissalFollowsMcc2022Law1811() {
        MatchRules rules = MatchRules.standardT20();
        InningsState s = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        WicketInput w = new WicketInput("P1", DismissalType.CAUGHT, "F1", null, "STRIKER", "P3", false);
        ScoringResult res = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "c1", "P1", "P2", "B1", 0, false, false, 0, true, false, false, List.of(), w, null
        ), rules);
        assertThat(res.ok()).isTrue();
        // Incoming batter P3 MUST take strike even though battersCrossed=true!
        assertThat(res.state().strikerId()).isEqualTo("P3");
        assertThat(res.state().nonStrikerId()).isEqualTo("P2");
        assertThat(res.state().bowlers().get("B1").wickets()).isEqualTo(1);
        assertThat(res.state().fallOfWickets()).hasSize(1);
    }

    @Test
    void freeHitBlocksCaughtAndAllowsRunOut() {
        MatchRules rules = MatchRules.standardT20();
        InningsState s = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        // No-ball triggers free hit
        s = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "nb1", "P1", "P2", "B1", 0, false, false, 0, false, false, false,
                List.of(new ExtraInput(ExtraType.NO_BALL, 1, 0)), null, null
        ), rules).state();
        assertThat(s.nextBallFreeHit()).isTrue();

        // Caught must be rejected
        ScoringResult caughtRes = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "c1", "P1", "P2", "B1", 0, false, false, 0, false, false, false, List.of(),
                new WicketInput("P1", DismissalType.CAUGHT, "F1", null, "STRIKER", "P3", false), null
        ), rules);
        assertThat(caughtRes.ok()).isFalse();
        assertThat(caughtRes.error().code()).isEqualTo("INVALID_DISMISSAL_ON_FREE_HIT");

        // Run out must succeed with 0 bowler wickets & clear free hit
        ScoringResult roRes = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "ro1", "P1", "P2", "B1", 0, false, false, 1, false, false, false, List.of(),
                new WicketInput("P1", DismissalType.RUN_OUT, "F1", null, "NON_STRIKER", "P3", false), null
        ), rules);
        assertThat(roRes.ok()).isTrue();
        assertThat(roRes.state().wicketsLost()).isEqualTo(1);
        assertThat(roRes.state().bowlers().get("B1").wickets()).isZero();
        assertThat(roRes.state().nextBallFreeHit()).isFalse();
        assertThat(roRes.state().strikerId()).isEqualTo("P2"); // survivor safe at striker end
    }

    @Test
    void stumpedOnWideCreditsBowlerWicket() {
        MatchRules rules = MatchRules.standardT20();
        InningsState s = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        ScoringResult res = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "st1", "P1", "P2", "B1", 0, false, false, 0, false, false, false,
                List.of(new ExtraInput(ExtraType.WIDE, 1, 0)),
                new WicketInput("P1", DismissalType.STUMPED, "WK", null, "STRIKER", "P3", false), null
        ), rules);
        assertThat(res.ok()).isTrue();
        assertThat(res.state().totalRuns()).isEqualTo(1);
        assertThat(res.state().legalBalls()).isZero();
        assertThat(res.state().bowlers().get("B1").wickets()).isEqualTo(1);
    }

    @Test
    void targetAchievedOnWideEndsInningsImmediately() {
        MatchRules rules = MatchRules.standardT20();
        InningsState s = InningsState.start("i2", 2, "B", "A", 1, "P1", "P2", "B1");
        ScoringResult res = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "w1", "P1", "P2", "B1", 0, false, false, 0, false, false, false,
                List.of(new ExtraInput(ExtraType.WIDE, 1, 0)), null, null
        ), rules);
        assertThat(res.ok()).isTrue();
        assertThat(res.state().status()).isEqualTo("COMPLETED");
        assertThat(res.state().endReason()).isEqualTo("TARGET_REACHED");
    }

    @Test
    void undoLastBallReplaysExactPriorState() {
        MatchRules rules = MatchRules.standardT20();
        InningsState init = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        List<DeliveryInput> events = List.of(
                DeliveryInput.normal("e1", "P1", "P2", "B1", 1),
                DeliveryInput.normal("e2", "P2", "P1", "B1", 4),
                new DeliveryInput("e3", "P2", "P1", "B1", 0, false, false, 0, false, false, false, List.of(),
                        new WicketInput("P2", DismissalType.BOWLED, null, null, "STRIKER", "P3", false), null)
        );
        InningsState undone = InningsReplayer.undoLastAndReplay(init, events, rules).state();
        assertThat(undone.totalRuns()).isEqualTo(5);
        assertThat(undone.wicketsLost()).isZero();
        assertThat(undone.legalBalls()).isEqualTo(2);
        assertThat(undone.strikerId()).isEqualTo("P2");
        assertThat(undone.bowlers().get("B1").wickets()).isZero();
        assertThat(undone.isReconciled()).isTrue();
    }

    @Test
    void streetCricketLastManBattingKeepsSoloBatterOnStrike() {
        MatchRules rules = MatchRules.gullyStreet(6, 2); // 2 players, last man batting enabled
        InningsState s = InningsState.start("i1", 1, "A", "B", null, "P1", "P2", "B1");
        ScoringResult out1 = DeliveryProcessor.applyDelivery(s, new DeliveryInput(
                "w1", "P1", "P2", "B1", 0, false, false, 0, false, false, false, List.of(),
                new WicketInput("P1", DismissalType.CAUGHT, "F1", null, "STRIKER", null, true), null
        ), rules);
        assertThat(out1.ok()).isTrue();
        assertThat(out1.state().status()).isEqualTo("LIVE");
        assertThat(out1.state().lastManSoloMode()).isTrue();
    }

    @Test
    void mathFormulasMatchExactCricketStandards() {
        assertThat(CricketMath.currentRunRate(120, 90, 6)).isCloseTo(8.0, within(0.001));
        assertThat(CricketMath.requiredRunRate(181, 120, 90, 120, 6)).isCloseTo(12.2, within(0.001));
        assertThat(CricketMath.projectedScore(120, 90, 120, 6)).isEqualTo(160);
        // NRR with all-out full quota: Team scored 120 all out (quota 120 balls), conceded 121 in 93 balls
        double nrr = CricketMath.netRunRate(120, 120, 121, 93, 6);
        assertThat(nrr).isCloseTo(-1.806, within(0.002));
        assertThat(MatchResultFormatter.isFollowOnEligible(450, 200, 200)).isTrue();
        assertThat(MatchResultFormatter.evaluateLimitedOvers("A", "CW", 180, "B", "MI", 181, 4, 10, 15).summary())
                .isEqualTo("MI won by 6 wickets (15 balls left)");
    }
}
