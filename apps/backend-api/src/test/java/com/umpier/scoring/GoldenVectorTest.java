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
