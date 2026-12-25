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
    private final String issuer;
    private final long accessMinutes;

    public JwtTokenService(
            JwtEncoder jwtEncoder,
            @Value("${umpier.jwt.issuer}") String issuer,
            @Value("${umpier.jwt.access-token-minutes:15}") long accessMinutes
