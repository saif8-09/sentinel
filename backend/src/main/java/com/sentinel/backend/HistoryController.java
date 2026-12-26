package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class HistoryController {
    private final JdbcTemplate db;

    public HistoryController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/api/metrics/{id}/history")
    public List<Map<String, Object>> history(@PathVariable long id, @RequestParam String name,
                                             @RequestParam(defaultValue = "60") int minutes) {
        return db.queryForList("""
                SELECT (extract(epoch FROM time_bucket('30 seconds', time)) * 1000)::bigint AS t,
                       avg(value) AS v
                FROM metrics
                WHERE resource_id = ? AND name = ? AND time > now() - make_interval(mins => ?)
                GROUP BY 1 ORDER BY 1
                """, id, name, minutes);
    }
}
