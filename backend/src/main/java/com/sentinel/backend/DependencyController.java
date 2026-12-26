package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class DependencyController {
    public record Dependency(long resourceId, long dependsOnId) {}

    private final JdbcTemplate jdbc;

    public DependencyController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/dependencies")
    public List<Map<String, Object>> all() {
        return jdbc.queryForList("SELECT resource_id AS \"resourceId\", depends_on_id AS \"dependsOnId\" FROM dependencies");
    }

    @PostMapping("/dependencies")
    public void add(@RequestBody Dependency d) {
        jdbc.update("INSERT INTO dependencies VALUES (?,?) ON CONFLICT DO NOTHING", d.resourceId(), d.dependsOnId());
    }

    @DeleteMapping("/dependencies/{resourceId}/{dependsOnId}")
    public void remove(@PathVariable long resourceId, @PathVariable long dependsOnId) {
        jdbc.update("DELETE FROM dependencies WHERE resource_id = ? AND depends_on_id = ?", resourceId, dependsOnId);
    }

    @GetMapping("/incidents/{id}/snapshot")
    public String snapshot(@PathVariable long id) {
        return jdbc.queryForObject("SELECT coalesce(snapshot::text, '[]') FROM incidents WHERE id = ?", String.class, id);
    }
}
