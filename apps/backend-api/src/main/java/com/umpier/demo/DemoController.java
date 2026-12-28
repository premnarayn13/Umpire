package com.umpier.demo;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/demo")
public class DemoController {

    private final DemoDataService demoService;

    public DemoController(DemoDataService demoService) {
        this.demoService = demoService;
    }

    @GetMapping("/status")
    public DemoDataService.DemoStatus status(@AuthenticationPrincipal Jwt jwt) {
        return demoService.getDemoStatus(UUID.fromString(jwt.getSubject()));
    }

    @DeleteMapping
    public DemoDataService.DemoClearResult clearDemo(@AuthenticationPrincipal Jwt jwt) {
        return demoService.clearDemoForUser(UUID.fromString(jwt.getSubject()));
    }
}

