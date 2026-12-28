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
