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
        RANDOM.nextBytes(rand);

        long msb = (timestampMs & 0xFFFFFFFFFFFFL) << 16;
        msb |= 0x7000L; // version 7
        msb |= ((rand[0] & 0x0FL) << 8) | (rand[1] & 0xFFL);

        long lsb = 0x8000000000000000L; // variant RFC 4122
        lsb |= ((long) (rand[2] & 0x3FL) << 56);
        lsb |= ((long) (rand[3] & 0xFFL) << 48);
        lsb |= ((long) (rand[4] & 0xFFL) << 40);
        lsb |= ((long) (rand[5] & 0xFFL) << 32);
        lsb |= ((long) (rand[6] & 0xFFL) << 24);
        lsb |= ((long) (rand[7] & 0xFFL) << 16);
        lsb |= ((long) (rand[8] & 0xFFL) << 8);
        lsb |= (rand[9] & 0xFFL);

        return new UUID(msb, lsb);
    }
}
