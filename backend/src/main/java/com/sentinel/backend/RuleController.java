package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/rules")
public class RuleController {
    public record NewRule(String name, Long resourceId, String metric, String operator,
                          Double threshold, Integer durationSeconds, String severity) {}

    private final JdbcTemplate jdbc;

    public RuleController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public List<Map<String, Object>> all() {
        return jdbc.queryForList("SELECT * FROM rules ORDER BY id");
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody NewRule r) {
        if (r.name() == null || r.resourceId() == null || r.metric() == null
                || r.operator() == null || r.threshold() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "name, resourceId, metric, operator and threshold are required");
        if (!List.of(">", ">=", "<", "<=", "==").contains(r.operator()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "operator must be one of > >= < <= ==");
        String sev = r.severity() == null ? "WARNING" : r.severity().toUpperCase();
        if (!List.of("INFO", "WARNING", "CRITICAL").contains(sev))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "severity must be INFO, WARNING or CRITICAL");
        Long id = jdbc.queryForObject(
                "INSERT INTO rules(name, resource_id, metric, operator, threshold, duration_seconds, severity) "
                        + "VALUES (?,?,?,?,?,?,?) RETURNING id",
                Long.class, r.name(), r.resourceId(), r.metric(), r.operator(), r.threshold(),
                r.durationSeconds() == null ? 0 : r.durationSeconds(), sev);
        return Map.of("id", id);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        jdbc.update("DELETE FROM rules WHERE id = ?", id);
    }
}
