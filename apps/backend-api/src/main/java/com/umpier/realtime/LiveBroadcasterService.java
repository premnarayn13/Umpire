package com.umpier.realtime;

import com.umpier.scoring.engine.OversFormatter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Broadcasts compact live match updates over STOMP WebSocket (/topic/matches/{shareCode}).
 */
@Service
public class LiveBroadcasterService {

    private final SimpMessagingTemplate messaging;
    private final JdbcTemplate jdbc;

    public LiveBroadcasterService(SimpMessagingTemplate messaging, JdbcTemplate jdbc) {
        this.messaging = messaging;
        this.jdbc = jdbc;
    }

    public void broadcastMatchSnapshot(UUID matchId, String shareCode, int runs, int wickets, int legalBalls, String status, long stateVersion) {
        if (shareCode == null || shareCode.isBlank()) return;
        Map<String, Object> payload = Map.of(
                "type", "SCORE_UPDATE",
                "matchId", matchId.toString(),
                "shareCode", shareCode,
                "stateVersion", stateVersion,
                "score", runs + "/" + wickets,
                "overs", OversFormatter.format(legalBalls),
                "status", status,
                "emittedAt", Instant.now().toString()
        );
        messaging.convertAndSend("/topic/matches/" + shareCode, payload);
    }

    public void emitPgNotify(UUID matchId, long stateVersion) {
        String json = "{\"matchId\":\"" + matchId + "\",\"version\":" + stateVersion + "}";
        jdbc.queryForObject("SELECT pg_notify('match_updates', ?)", String.class, json);
    }
}

