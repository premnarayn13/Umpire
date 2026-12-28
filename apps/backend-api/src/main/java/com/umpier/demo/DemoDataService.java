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
                new PlayerSeed("Siddharth Rao", "RIGHT_HAND", "RIGHT_ARM_FAST", "BOWLER", 93),
                new PlayerSeed("Karthik Iyer", "LEFT_HAND", "RIGHT_ARM_OFF_SPIN", "ALL_ROUNDER", 12),
                new PlayerSeed("Devansh Sharma", "RIGHT_HAND", "NONE", "BATTER", 45),
                new PlayerSeed("Aarav Patel", "LEFT_HAND", "LEFT_ARM_FAST", "BOWLER", 9),
                new PlayerSeed("Harsh Verma", "RIGHT_HAND", "RIGHT_ARM_LEG_SPIN", "BOWLER", 33),
                new PlayerSeed("Kunal Deshmukh", "RIGHT_HAND", "RIGHT_ARM_MEDIUM", "WICKETKEEPER", 14),
                new PlayerSeed("Nikhil Joshi", "RIGHT_HAND", "RIGHT_ARM_OFF_SPIN", "ALL_ROUNDER", 21),
                new PlayerSeed("Manish Pillai", "LEFT_HAND", "LEFT_ARM_MEDIUM", "BOWLER", 55)
        );
        UUID[] pIds = new UUID[pSeeds.size()];
        for (int i = 0; i < pSeeds.size(); i++) {
            pIds[i] = UuidV7Generator.generate();
            PlayerSeed ps = pSeeds.get(i);
            jdbc.update("""
                    INSERT INTO players (player_id, owner_user_id, full_name, batting_style, bowling_style, primary_role, status, is_demo)
                    VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE)
                    """, pIds[i], userId, ps.name(), ps.bat(), ps.bowl(), ps.role());
        }

        // 2. Teams (3) + Multi-team memberships
        UUID t1 = UuidV7Generator.generate();
        UUID t2 = UuidV7Generator.generate();
        UUID t3 = UuidV7Generator.generate();

        jdbc.update("""
                INSERT INTO teams (team_id, owner_user_id, name, short_name, home_ground, category, captain_id, vice_captain_id, is_demo)
                VALUES (?, ?, 'Emerald Warriors', 'EMW', 'Marina Turf Ground', 'CLUB', ?, ?, TRUE)
