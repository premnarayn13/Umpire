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
