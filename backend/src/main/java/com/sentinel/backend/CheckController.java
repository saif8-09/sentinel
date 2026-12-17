package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/checks")
public class CheckController {
    public record NewCheck(Long resourceId, String type, String target, Integer intervalSeconds) {}

    private final JdbcTemplate jdbc;
    private final List<Check> checks;

    public CheckController(JdbcTemplate jdbc, List<Check> checks) {
        this.jdbc = jdbc;
        this.checks = checks;
    }

    @GetMapping
    public List<Map<String, Object>> all() {
        return jdbc.queryForList("SELECT * FROM checks ORDER BY id");
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody NewCheck c) {
        if (c.resourceId() == null || c.type() == null || c.target() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "resourceId, type and target are required");
        String type = c.type().toUpperCase();
        if (checks.stream().noneMatch(k -> k.type().equals(type)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "unknown check type");
        Long id = jdbc.queryForObject(
                "INSERT INTO checks(resource_id, type, target, interval_seconds) VALUES (?,?,?,?) RETURNING id",
                Long.class, c.resourceId(), type, c.target(), c.intervalSeconds() == null ? 30 : c.intervalSeconds());
        return Map.of("id", id);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        jdbc.update("DELETE FROM checks WHERE id = ?", id);
    }
}
