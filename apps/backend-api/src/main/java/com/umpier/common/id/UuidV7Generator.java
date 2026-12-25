package com.umpier.common.id;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;

/**
 * Generates RFC 9562 time-ordered UUIDv7 identifiers for offline-safe,
 * B-tree-friendly primary keys across client and server.
 */
public final class UuidV7Generator {
    private static final SecureRandom RANDOM = new SecureRandom();

    private UuidV7Generator() {}

    public static UUID generate() {
        long timestampMs = Instant.now().toEpochMilli();
        byte[] rand = new byte[10];
