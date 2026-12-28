package com.umpier.common.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
public class JwtTokenService {

    private final JwtEncoder jwtEncoder;
    private final JwtDecoder jwtDecoder;
    private final String issuer;
    private final long accessMinutes;
    private final long refreshDays;

    public JwtTokenService(
            JwtEncoder jwtEncoder,
            JwtDecoder jwtDecoder,
            @Value("${umpier.jwt.issuer}") String issuer,
            @Value("${umpier.jwt.access-token-minutes:43200}") long accessMinutes,
            @Value("${umpier.jwt.refresh-token-days:365}") long refreshDays
    ) {
        this.jwtEncoder = jwtEncoder;
        this.jwtDecoder = jwtDecoder;
        this.issuer = issuer;
        this.accessMinutes = accessMinutes;
        this.refreshDays = refreshDays;
    }

    public String issueAccessToken(UUID userId, String displayName, boolean isGuest) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .issuedAt(now)
                .expiresAt(now.plus(accessMinutes, ChronoUnit.MINUTES))
                .subject(userId.toString())
                .claim("name", displayName)
                .claim("guest", isGuest)
                .claim("typ", "access")
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public String issueRefreshToken(UUID userId, String displayName, boolean isGuest) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .issuedAt(now)
                .expiresAt(now.plus(refreshDays, ChronoUnit.DAYS))
                .subject(userId.toString())
                .claim("name", displayName)
                .claim("guest", isGuest)
                .claim("typ", "refresh")
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public UUID parseUserIdFromRefreshToken(String token) {
        Jwt decoded = jwtDecoder.decode(token);
        return UUID.fromString(decoded.getSubject());
    }
}

