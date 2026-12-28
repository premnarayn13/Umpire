package com.umpier.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 100) String displayName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 128) String password
    ) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record GuestRequest(UUID guestUserId, String displayName) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}

    @PostMapping("/auth/register")
    public AuthService.AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        return authService.register(req.displayName(), req.email(), req.password());
    }

    @PostMapping("/auth/login")
    public AuthService.AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req.email(), req.password());
    }

    @PostMapping("/auth/guest")
    public AuthService.AuthResponse guest(@RequestBody(required = false) GuestRequest req) {
        return authService.createGuest(
                req == null ? null : req.guestUserId(),
                req == null ? null : req.displayName()
        );
    }

    @PostMapping("/auth/refresh")
    public AuthService.AuthResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return authService.refresh(req.refreshToken());
    }

    @GetMapping("/me")
    public AuthService.UserProfile me(@AuthenticationPrincipal Jwt jwt) {
        return authService.getProfile(UUID.fromString(jwt.getSubject()));
    }
}

