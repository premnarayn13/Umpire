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
                """, t1, userId, pIds[0], pIds[1]);
        jdbc.update("""
                INSERT INTO teams (team_id, owner_user_id, name, short_name, home_ground, category, captain_id, vice_captain_id, is_demo)
                VALUES (?, ?, 'Sandalwood Strikers', 'SWS', 'Palace Oval', 'COLLEGE', ?, ?, TRUE)
                """, t2, userId, pIds[6], pIds[10]);
        jdbc.update("""
                INSERT INTO teams (team_id, owner_user_id, name, short_name, home_ground, category, captain_id, is_demo)
                VALUES (?, ?, 'Greenfield XI', 'GFXI', 'Anna Nagar Nets', 'STREET', ?, TRUE)
                """, t3, userId, pIds[2]);

        for (int i = 0; i < 6; i++) {
            jdbc.update("INSERT INTO team_players (team_id, player_id, jersey_number, default_order, is_captain, is_vice_captain) VALUES (?, ?, ?, ?, ?, ?)",
                    t1, pIds[i], pSeeds.get(i).jersey(), i + 1, i == 0, i == 1);
            jdbc.update("INSERT INTO team_players (team_id, player_id, jersey_number, default_order, is_captain, is_vice_captain) VALUES (?, ?, ?, ?, ?, ?)",
                    t2, pIds[i + 6], pSeeds.get(i + 6).jersey(), i + 1, i == 0, i == 4);
        }
        int[] t3Idx = {0, 2, 4, 6, 8, 10};
        for (int ord = 0; ord < t3Idx.length; ord++) {
            int idx = t3Idx[ord];
            jdbc.update("INSERT INTO team_players (team_id, player_id, jersey_number, default_order, is_captain, is_vice_captain) VALUES (?, ?, ?, ?, ?, FALSE)",
                    t3, pIds[idx], pSeeds.get(idx).jersey(), ord + 1, idx == 2);
        }

        // 3. Tournaments (2) + Teams + Fixtures
        UUID tr1 = UuidV7Generator.generate();
        UUID tr2 = UuidV7Generator.generate();
        jdbc.update("""
                INSERT INTO tournaments (tournament_id, owner_user_id, name, format, venue, overs_per_match, status, is_demo)
                VALUES (?, ?, 'Marina Turf Premier League', 'LEAGUE', 'Marina Turf Ground', 20, 'ONGOING', TRUE)
                """, tr1, userId);
        jdbc.update("INSERT INTO tournament_teams (tournament_id, team_id) VALUES (?, ?), (?, ?), (?, ?)",
                tr1, t1, tr1, t2, tr1, t3);
        jdbc.update("""
                INSERT INTO fixtures (fixture_id, tournament_id, stage, round_no, slot_no, team_a_id, team_b_id, venue)
                VALUES (?, ?, 'League', 1, 1, ?, ?, 'Marina Turf Ground'),
                       (?, ?, 'League', 2, 1, ?, ?, 'Palace Oval'),
                       (?, ?, 'League', 3, 1, ?, ?, 'Marina Turf Ground')
                """,
                UuidV7Generator.generate(), tr1, t1, t2,
                UuidV7Generator.generate(), tr1, t2, t3,
                UuidV7Generator.generate(), tr1, t1, t3);

        jdbc.update("""
                INSERT INTO tournaments (tournament_id, owner_user_id, name, format, venue, overs_per_match, status, is_demo)
                VALUES (?, ?, 'Summer Super 8 Knockout', 'KNOCKOUT', 'Palace Oval', 8, 'UPCOMING', TRUE)
                """, tr2, userId);
        jdbc.update("INSERT INTO tournament_teams (tournament_id, team_id) VALUES (?, ?), (?, ?)", tr2, t1, tr2, t2);
        jdbc.update("""
                INSERT INTO fixtures (fixture_id, tournament_id, stage, round_no, slot_no, team_a_id, team_b_id, venue)
                VALUES (?, ?, 'Semi-Final', 1, 1, ?, ?, 'Palace Oval')
                """, UuidV7Generator.generate(), tr2, t1, t2);

        // 4. Matches (4) + Innings + Sample Deliveries
        UUID m1 = UuidV7Generator.generate();
        UUID m2 = UuidV7Generator.generate();
        UUID m3 = UuidV7Generator.generate();
        UUID m4 = UuidV7Generator.generate();

        jdbc.update("""
                INSERT INTO matches (match_id, owner_user_id, tournament_id, title, team_a_id, team_b_id, venue, format, category, ball_type, status, toss_winner_id, toss_decision, share_code, is_public, is_demo)
                VALUES (?, ?, ?, 'Emerald Warriors vs Sandalwood Strikers', ?, ?, 'Marina Turf Ground', 'T20', 'TOURNAMENT', 'LEATHER', 'LIVE', ?, 'BAT', ?, TRUE, TRUE)
                """, m1, userId, tr1, t1, t2, t1, randomShareCode());
        jdbc.update("""
                INSERT INTO matches (match_id, owner_user_id, title, team_a_id, team_b_id, venue, format, category, ball_type, status, toss_winner_id, toss_decision, winner_team_id, result_summary, share_code, is_public, is_demo)
                VALUES (?, ?, 'Sandalwood Strikers vs Greenfield XI', ?, ?, 'Palace Oval', 'BOX_CRICKET_8', 'FRIENDLY', 'TENNIS', 'COMPLETED', ?, 'BAT', ?, 'Greenfield XI won by 8 wickets (27 balls left)', ?, TRUE, TRUE)
                """, m2, userId, t2, t3, t2, t3, randomShareCode());
        jdbc.update("""
                INSERT INTO matches (match_id, owner_user_id, title, team_a_id, team_b_id, venue, format, category, ball_type, status, share_code, is_public, is_custom_rules, is_demo)
                VALUES (?, ?, 'Emerald Warriors vs Greenfield XI', ?, ?, 'Anna Nagar Nets', 'STREET_GULLY_6', 'PRACTICE', 'TENNIS', 'UPCOMING', ?, FALSE, TRUE, TRUE)
                """, m3, userId, t1, t3, randomShareCode());
        jdbc.update("""
                INSERT INTO matches (match_id, owner_user_id, title, team_a_id, team_b_id, venue, format, category, ball_type, status, toss_winner_id, toss_decision, share_code, is_public, is_demo)
                VALUES (?, ?, 'Greenfield XI vs Emerald Warriors', ?, ?, 'Chepauk Nets', 'T20', 'FRIENDLY', 'TENNIS', 'LIVE', ?, 'BAT', ?, TRUE, TRUE)
                """, m4, userId, t3, t1, t3, randomShareCode());

        for (UUID mId : List.of(m1, m2, m3, m4)) {
            jdbc.update("INSERT INTO match_permissions (match_id, user_id, role, granted_by) VALUES (?, ?, 'OWNER', ?)", mId, userId, userId);
        }

        // Seed sample innings + deliveries for m1 and m4
        UUID inn1 = UuidV7Generator.generate();
        jdbc.update("INSERT INTO innings (innings_id, match_id, innings_no, batting_team_id, bowling_team_id, status) VALUES (?, ?, 1, ?, ?, 'LIVE')",
                inn1, m1, t1, t2);
        insertDelivery(inn1, 1, 1, 1, 1, pIds[0], pIds[1], pIds[7], 4, true, false, 0, 4, true, userId);
        insertDelivery(inn1, 2, 1, 2, 2, pIds[0], pIds[1], pIds[7], 1, false, false, 0, 1, true, userId);
        insertDelivery(inn1, 3, 1, 3, 3, pIds[1], pIds[0], pIds[7], 6, false, true, 0, 6, true, userId);

        UUID inn4 = UuidV7Generator.generate();
        jdbc.update("INSERT INTO innings (innings_id, match_id, innings_no, batting_team_id, bowling_team_id, status) VALUES (?, ?, 1, ?, ?, 'LIVE')",
                inn4, m4, t3, t1);
        insertDelivery(inn4, 1, 1, 1, 1, pIds[6], pIds[8], pIds[4], 4, true, false, 0, 4, true, userId);
        insertDelivery(inn4, 2, 1, 2, 2, pIds[6], pIds[8], pIds[4], 1, false, false, 0, 1, true, userId);
        insertDelivery(inn4, 3, 1, 3, 3, pIds[8], pIds[6], pIds[4], 6, false, true, 0, 6, true, userId);
        insertDelivery(inn4, 4, 1, 4, 4, pIds[8], pIds[6], pIds[4], 4, true, false, 0, 4, true, userId);
    }

    private void insertDelivery(UUID innId, int seq, int overNo, int ballInOver, int legalBallNo,
                                UUID strikerId, UUID nonStrikerId, UUID bowlerId,
                                int batRuns, boolean isFour, boolean isSix, int extraRuns,
                                int totalRuns, boolean isLegal, UUID userId) {
        jdbc.update("""
                INSERT INTO deliveries (
                    delivery_id, client_event_id, innings_id, seq_no, over_number, ball_in_over_seq, legal_ball_no,
                    striker_id, non_striker_id, bowler_id, bat_runs, is_four, is_six, extra_runs_total,
                    total_runs, is_legal_delivery, event_payload, scored_by_user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}'::jsonb, ?)
                """,
                UuidV7Generator.generate(), UuidV7Generator.generate(), innId,
                seq, overNo, ballInOver, legalBallNo,
                strikerId, nonStrikerId, bowlerId,
                batRuns, isFour, isSix, extraRuns, totalRuns, isLegal, userId);
    }

    public DemoStatus getDemoStatus(UUID userId) {
        Boolean seeded = jdbc.queryForObject("SELECT demo_seeded FROM users WHERE user_id = ?", Boolean.class, userId);
        Integer mCount = jdbc.queryForObject("SELECT COUNT(*) FROM matches WHERE owner_user_id = ? AND is_demo = TRUE", Integer.class, userId);
        Integer tCount = jdbc.queryForObject("SELECT COUNT(*) FROM teams WHERE owner_user_id = ? AND is_demo = TRUE", Integer.class, userId);
        Integer pCount = jdbc.queryForObject("SELECT COUNT(*) FROM players WHERE owner_user_id = ? AND is_demo = TRUE", Integer.class, userId);
        Integer trCount = jdbc.queryForObject("SELECT COUNT(*) FROM tournaments WHERE owner_user_id = ? AND is_demo = TRUE", Integer.class, userId);
        int total = (mCount == null ? 0 : mCount) + (tCount == null ? 0 : tCount) + (pCount == null ? 0 : pCount) + (trCount == null ? 0 : trCount);
        return new DemoStatus(Boolean.TRUE.equals(seeded), total);
    }

    /**
     * Erases ONLY demo rows owned by this specific user (is_demo = TRUE),
     * leaving any real user-created matches, teams, players, or tournaments intact.
     */
    @Transactional
    public DemoClearResult clearDemoForUser(UUID userId) {
        int mDel = jdbc.update("DELETE FROM matches WHERE owner_user_id = ? AND is_demo = TRUE", userId);
        int trDel = jdbc.update("DELETE FROM tournaments WHERE owner_user_id = ? AND is_demo = TRUE", userId);
        int tDel = jdbc.update("DELETE FROM teams WHERE owner_user_id = ? AND is_demo = TRUE", userId);
        int pDel = jdbc.update("DELETE FROM players WHERE owner_user_id = ? AND is_demo = TRUE", userId);
        return new DemoClearResult(true, mDel, trDel, tDel, pDel);
    }
}

