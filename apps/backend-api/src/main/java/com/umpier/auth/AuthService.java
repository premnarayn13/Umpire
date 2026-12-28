package com.umpier.auth;

import com.umpier.common.error.DomainException;
import com.umpier.common.id.UuidV7Generator;
import com.umpier.common.security.JwtTokenService;
import com.umpier.demo.DemoDataService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    public record UserProfile(UUID userId, String displayName, String email, boolean isGuest, String defaultMode) {}
    public record AuthResponse(String accessToken, String refreshToken, UserProfile user) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtService;
    private final DemoDataService demoDataService;

    public AuthService(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, JwtTokenService jwtService, DemoDataService demoDataService) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.demoDataService = demoDataService;
    }

    @Transactional
    public AuthResponse register(String displayName, String email, String rawPassword) {
        Integer existing = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, email);
        if (existing != null && existing > 0) {
            throw new DomainException("AUTH_EMAIL_EXISTS", "An account with this email already exists.", HttpStatus.CONFLICT);
        }
        UUID userId = UuidV7Generator.generate();
        String hash = passwordEncoder.encode(rawPassword);
        jdbc.update(
                "INSERT INTO users (user_id, display_name, email, password_hash, auth_provider, is_guest) VALUES (?, ?, ?, ?, 'LOCAL', FALSE)",
                userId, displayName.trim(), email.trim().toLowerCase(), hash
        );
        demoDataService.seedIfFreshUser(userId);
        UserProfile profile = new UserProfile(userId, displayName.trim(), email.trim().toLowerCase(), false, "PRO");
        return new AuthResponse(
                jwtService.issueAccessToken(userId, profile.displayName(), false),
                jwtService.issueRefreshToken(userId, profile.displayName(), false),
                profile
        );
    }

    public AuthResponse login(String email, String rawPassword) {
        List<LoginRow> rows = jdbc.query(
                "SELECT user_id, display_name, email, password_hash, is_guest, default_mode FROM users WHERE email = ?",
                (rs, i) -> new LoginRow(
                        rs.getObject("user_id", UUID.class),
                        rs.getString("display_name"),
                        rs.getString("email"),
                        rs.getString("password_hash"),
                        rs.getBoolean("is_guest"),
                        rs.getString("default_mode")
                ),
                email.trim().toLowerCase()
        );
        if (rows.isEmpty() || rows.get(0).passwordHash() == null || !passwordEncoder.matches(rawPassword, rows.get(0).passwordHash())) {
            throw new DomainException("AUTH_INVALID_CREDENTIALS", "Invalid email or password.", HttpStatus.UNAUTHORIZED);
        }
        LoginRow r = rows.get(0);
        demoDataService.seedIfFreshUser(r.userId());
        UserProfile profile = new UserProfile(r.userId(), r.displayName(), r.email(), r.isGuest(), r.defaultMode());
        return new AuthResponse(
                jwtService.issueAccessToken(r.userId(), r.displayName(), r.isGuest()),
                jwtService.issueRefreshToken(r.userId(), r.displayName(), r.isGuest()),
                profile
        );
    }

    @Transactional
    public AuthResponse createGuest(UUID clientGuestId, String displayName) {
        UUID userId = clientGuestId != null ? clientGuestId : UuidV7Generator.generate();
        String name = (displayName == null || displayName.isBlank()) ? "Guest Scorer" : displayName.trim();
        jdbc.update(
                "INSERT INTO users (user_id, display_name, auth_provider, is_guest, default_mode) VALUES (?, ?, 'GUEST', TRUE, 'QUICK') ON CONFLICT (user_id) DO NOTHING",
                userId, name
        );
        demoDataService.seedIfFreshUser(userId);
        UserProfile profile = new UserProfile(userId, name, null, true, "QUICK");
        return new AuthResponse(
                jwtService.issueAccessToken(userId, name, true),
                jwtService.issueRefreshToken(userId, name, true),
                profile
        );
    }

    public AuthResponse refresh(String refreshToken) {
        try {
            UUID userId = jwtService.parseUserIdFromRefreshToken(refreshToken);
            UserProfile profile = getProfile(userId);
            return new AuthResponse(
                    jwtService.issueAccessToken(profile.userId(), profile.displayName(), profile.isGuest()),
                    jwtService.issueRefreshToken(profile.userId(), profile.displayName(), profile.isGuest()),
                    profile
            );
        } catch (Exception ex) {
            throw new DomainException("AUTH_INVALID_REFRESH", "Session expired. Please sign in again.", HttpStatus.UNAUTHORIZED);
        }
    }

    public UserProfile getProfile(UUID userId) {
        List<UserProfile> rows = jdbc.query(
                "SELECT user_id, display_name, email, is_guest, default_mode FROM users WHERE user_id = ?",
                (rs, i) -> new UserProfile(
                        rs.getObject("user_id", UUID.class),
                        rs.getString("display_name"),
                        rs.getString("email"),
                        rs.getBoolean("is_guest"),
                        rs.getString("default_mode")
                ),
                userId
        );
        if (rows.isEmpty()) {
            throw new DomainException("USER_NOT_FOUND", "User profile not found.", HttpStatus.NOT_FOUND);
        }
        return rows.get(0);
    }

    private record LoginRow(UUID userId, String displayName, String email, String passwordHash, boolean isGuest, String defaultMode) {}
}

