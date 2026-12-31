package com.sentinel.backend;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Statistical anomaly detection (z-score). Each server learns its normal level from the
 * last hour; the score says how many standard deviations the last 30 s are away from it.
 * Scores are stored as metrics (cpu_anomaly, ...) so ordinary alert rules can use them.
 */
@Component
public class AnomalyDetector {
    private final JdbcTemplate db;

    public AnomalyDetector(JdbcTemplate db) {
        this.db = db;
    }

    @Scheduled(fixedDelay = 10000)
    public void score() {
        // the newest 2 minutes are left out of the baseline; a floor of 2 avoids alerts on tiny noise
        db.update("""
            INSERT INTO metrics(time, resource_id, name, value)
            SELECT now(), r.resource_id, r.name || '_anomaly',
                   abs(r.recent - b.mean) / greatest(b.std, 2.0)
            FROM (SELECT resource_id, name, avg(value) AS recent FROM metrics
                  WHERE name IN ('cpu', 'ram', 'processes') AND time > now() - interval '30 seconds'
                  GROUP BY resource_id, name) r
            JOIN (SELECT resource_id, name, avg(value) AS mean, coalesce(stddev(value), 0) AS std FROM metrics
                  WHERE name IN ('cpu', 'ram', 'processes')
                    AND time BETWEEN now() - interval '1 hour' AND now() - interval '2 minutes'
                  GROUP BY resource_id, name HAVING count(*) >= 100) b
              ON b.resource_id = r.resource_id AND b.name = r.name
            """);
    }
}
