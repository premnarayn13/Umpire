package com.umpier.common.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    @Bean
    public OpenAPI umpierOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Umpier Cricket Scoring API")
                .version("0.1.0")
                .description("Offline-first, event-sourced Cricket Scoring & Match Management Platform (Java 21 + Spring Boot 3.4 + PostgreSQL 16)."));
    }
}
