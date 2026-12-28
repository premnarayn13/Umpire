package com.umpier.demo;

import com.umpier.common.id.UuidV7Generator;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;

@Service
public class DemoDataService {

    private static final String SHARE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RNG = new SecureRandom();

    private final JdbcTemplate jdbc;

    public DemoDataService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record DemoClearResult(boolean cleared, int matchesDeleted, int tournamentsDeleted, int teamsDeleted, int playersDeleted) {}
    public record DemoStatus(boolean demoSeeded, int remainingDemoItems) {}

    private String randomShareCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) {
            sb.append(SHARE_CHARS.charAt(RNG.nextInt(SHARE_CHARS.length())));
        }
        return sb.toString();
    }

    /**
     * Atomically seeds an isolated copy of demo players, teams, tournaments, matches,
     * innings, and deliveries for a fresh user (idempotent: runs at most once per user).
     */
    @Transactional
    public void seedIfFreshUser(UUID userId) {
        int claimed = jdbc.update(
                "UPDATE users SET demo_seeded = TRUE WHERE user_id = ? AND NOT demo_seeded",
                userId
        );
        if (claimed == 0) {
            return;
        }

        // 1. Players (12)
        record PlayerSeed(String name, String bat, String bowl, String role, int jersey) {}
        List<PlayerSeed> pSeeds = List.of(
                new PlayerSeed("Arjun Karthik", "RIGHT_HAND", "RIGHT_ARM_MEDIUM", "ALL_ROUNDER", 7),
                new PlayerSeed("Vivek Sundaram", "RIGHT_HAND", "NONE", "BATTER", 18),
                new PlayerSeed("Pranav Nair", "LEFT_HAND", "LEFT_ARM_ORTHODOX", "ALL_ROUNDER", 24),
                new PlayerSeed("Rohan Menon", "RIGHT_HAND", "NONE", "WICKETKEEPER", 1),
