package com.sentinel.backend;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class CheckScheduler {
    private final JdbcTemplate jdbc;
    private final Map<String, Check> byType;
    private final ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor();

    public CheckScheduler(JdbcTemplate jdbc, List<Check> checks) {
        this.jdbc = jdbc;
        this.byType = checks.stream().collect(Collectors.toMap(Check::type, c -> c));
    }

    @Scheduled(fixedDelay = 5000)
    public void tick() {
        var due = jdbc.queryForList("SELECT id, resource_id, type, target FROM checks WHERE enabled "
                + "AND (last_run IS NULL OR last_run + (interval_seconds * interval '1 second') <= now())");
        for (var row : due) {
            jdbc.update("UPDATE checks SET last_run = now() WHERE id = ?", row.get("id"));
            pool.submit(() -> runOne(row));
        }
    }

    private void runOne(Map<String, Object> row) {
        Check c = byType.get((String) row.get("type"));
        if (c == null) return;
        Check.Result r = c.run((String) row.get("target"));
        long id = ((Number) row.get("id")).longValue();
        long rid = ((Number) row.get("resource_id")).longValue();
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("INSERT INTO metrics(time, resource_id, name, value) VALUES (?,?,?,?)",
                now, rid, "check." + id + ".up", r.up() ? 1.0 : 0.0);
        jdbc.update("INSERT INTO metrics(time, resource_id, name, value) VALUES (?,?,?,?)",
                now, rid, "check." + id + ".ms", r.ms());
    }
}
