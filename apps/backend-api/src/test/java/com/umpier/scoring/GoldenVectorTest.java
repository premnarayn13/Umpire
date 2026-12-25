package com.umpier.scoring;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umpier.scoring.engine.InningsReplayer;
import com.umpier.scoring.engine.OversFormatter;
import com.umpier.scoring.model.*;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

class GoldenVectorTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @TestFactory
    Stream<DynamicTest> sharedGoldenVectorsMustPass() throws IOException {
        Path vectorsDir = Path.of("../../packages/test-vectors");
        if (!Files.exists(vectorsDir)) {
            throw new IllegalStateException("Golden vectors directory not found: " + vectorsDir.toAbsolutePath());
        }
        List<Path> jsonFiles;
        try (Stream<Path> s = Files.list(vectorsDir)) {
            jsonFiles = s.filter(p -> p.toString().endsWith(".json")).sorted().toList();
        }
        assertThat(jsonFiles).isNotEmpty();

        return jsonFiles.stream().map(file -> DynamicTest.dynamicTest(
                file.getFileName().toString(),
                () -> executeVector(file)
        ));
    }

    private void executeVector(Path file) throws IOException {
        JsonNode root = mapper.readTree(file.toFile());
        MatchRules rules = switch (root.get("format").asText()) {
            case "ODI" -> MatchRules.standardOdi();
            case "TEST" -> MatchRules.standardTest();
            default -> MatchRules.standardT20();
        };

        InningsState initial = InningsState.start(
                "INN-TEST", 1, "TEAM-A", "TEAM-B", null,
                root.get("openingStriker").asText(),
                root.get("openingNonStriker").asText(),
                root.get("openingBowler").asText()
        );

        List<DeliveryInput> deliveries = new ArrayList<>();
        for (JsonNode d : root.get("deliveries")) {
            deliveries.add(mapper.treeToValue(d, DeliveryInput.class));
        }

        ScoringResult result = InningsReplayer.replay(initial, deliveries, rules);
        assertThat(result.ok()).as("Replay failed: %s", result.error()).isTrue();
        InningsState state = result.state();
