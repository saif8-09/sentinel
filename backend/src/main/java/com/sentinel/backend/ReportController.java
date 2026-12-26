package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReportController {
    private final JdbcTemplate db;

    public ReportController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/api/reports")
    public List<Map<String, Object>> report(@RequestParam(defaultValue = "24") int hours) {
        return db.queryForList("""
                SELECT r.name AS resource,
                  round((100 * avg(m.value) FILTER (WHERE m.name LIKE 'check.%.up'))::numeric, 2) AS availability_pct,
                  round((avg(m.value) FILTER (WHERE m.name LIKE 'check.%.ms'))::numeric, 1) AS avg_response_ms,
                  round((avg(m.value) FILTER (WHERE m.name = 'cpu'))::numeric, 1) AS avg_cpu,
                  round((max(m.value) FILTER (WHERE m.name = 'cpu'))::numeric, 1) AS max_cpu,
                  round((avg(m.value) FILTER (WHERE m.name = 'ram'))::numeric, 1) AS avg_ram,
                  round((max(m.value) FILTER (WHERE m.name = 'disk'))::numeric, 1) AS max_disk,
                  (SELECT count(*) FROM incidents i WHERE i.resource_id = r.id
                     AND i.opened_at > now() - make_interval(hours => ?)) AS incidents
                FROM resources r
                LEFT JOIN metrics m ON m.resource_id = r.id AND m.time > now() - make_interval(hours => ?)
                GROUP BY r.id, r.name ORDER BY r.id
                """, hours, hours);
    }
}
