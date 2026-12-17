package com.sentinel.backend;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class IngestController {
    public record Payload(String resource, Map<String, Double> metrics) {}

    private final JdbcTemplate jdbc;
    private final byte[] token;

    public IngestController(JdbcTemplate jdbc, @Value("${sentinel.agent-token}") String token) {
        this.jdbc = jdbc;
        this.token = token.getBytes(StandardCharsets.UTF_8);
    }

    @PostMapping("/ingest")
    public void ingest(@RequestHeader("X-Agent-Token") String t, @RequestBody Payload p) {
        if (!MessageDigest.isEqual(token, t.getBytes(StandardCharsets.UTF_8)))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        List<Long> ids = jdbc.queryForList("SELECT id FROM resources WHERE name = ?", Long.class, p.resource());
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "unknown resource");
        Timestamp now = Timestamp.from(Instant.now());
        for (var e : p.metrics().entrySet())
            jdbc.update("INSERT INTO metrics(time, resource_id, name, value) VALUES (?,?,?,?)",
                    now, ids.get(0), e.getKey(), e.getValue());
    }

    @GetMapping("/metrics/{id}")
    public List<Map<String, Object>> latest(@PathVariable Long id) {
        return jdbc.queryForList(
                "SELECT DISTINCT ON (name) name, value, time FROM metrics WHERE resource_id = ? ORDER BY name, time DESC", id);
    }
}