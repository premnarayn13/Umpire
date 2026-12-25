package com.umpier;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class UmpierApplication {
    public static void main(String[] args) {
        SpringApplication.run(UmpierApplication.class, args);
    }
}
