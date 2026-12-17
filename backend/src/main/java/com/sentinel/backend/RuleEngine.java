package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class RuleEngine {
    private static final Logger log = LoggerFactory.getLogger(RuleEngine.class);
    private final JdbcTemplate jdbc;

    private final List<Notifier> notifiers;
    public RuleEngine(JdbcTemplate jdbc, List<Notifier> notifiers) { this.jdbc = jdbc; this.notifiers = notifiers; }

    static boolean breach(String op, double v, double th) {
        return switch (op) {
            case ">" -> v > th;
            case ">=" -> v >= th;
            case "<" -> v < th;
            case "<=" -> v <= th;
            case "==" -> v == th;
            default -> false;
        };
    }

    @Scheduled(fixedDelay = 10000)
    public void evaluate() {
        var rules = jdbc.queryForList("SELECT r.id, r.name, r.resource_id, r.metric, r.operator, r.threshold, "
                + "r.duration_seconds, r.severity, s.name AS resource_name "
                + "FROM rules r JOIN resources s ON s.id = r.resource_id WHERE r.enabled");
        for (var r : rules) {
            try {
                evaluateOne(r);
            } catch (Exception e) {
                log.warn("Rule {} failed: {}", r.get("id"), e.toString());
            }
        }
    }

    private void evaluateOne(Map<String, Object> r) {
        long ruleId = ((Number) r.get("id")).longValue();
        long rid = ((Number) r.get("resource_id")).longValue();
        int duration = ((Number) r.get("duration_seconds")).intValue();
        String op = (String) r.get("operator");
        double th = ((Number) r.get("threshold")).doubleValue();

        List<Double> vals = jdbc.queryForList(
                "SELECT value FROM metrics WHERE resource_id = ? AND name = ? "
                        + "AND time >= now() - (? * interval '1 second') ORDER BY time DESC",
                Double.class, rid, r.get("metric"), duration > 0 ? duration : 60);
        if (vals.isEmpty()) return;

        List<Double> sample = duration > 0 ? vals : vals.subList(0, 1);
        boolean breached = sample.stream().allMatch(v -> breach(op, v, th));
        boolean clear = !breach(op, vals.get(0), th);

        List<Long> open = jdbc.queryForList(
                "SELECT id FROM incidents WHERE rule_id = ? AND status <> 'CLOSED'", Long.class, ruleId);

        if (open.isEmpty() && breached) {
            String title = r.get("name") + " on " + r.get("resource_name");
            Long id = jdbc.queryForObject(
                    "INSERT INTO incidents(rule_id, resource_id, title, severity) VALUES (?,?,?,?) RETURNING id",
                    Long.class, ruleId, rid, title, r.get("severity"));
            event(id, "OPENED", String.format("%s %s %s (value %.2f)", r.get("metric"), op, th, vals.get(0)));
            notifyAll("\uD83D\uDD34 [" + r.get("severity") + "] " + title, String.format("%s %s %s (value %.2f)", r.get("metric"), op, th, vals.get(0)));
        } else if (!open.isEmpty() && clear) {
            jdbc.update("UPDATE incidents SET status = 'CLOSED', closed_at = now() WHERE id = ?", open.get(0));
            event(open.get(0), "CLOSED", String.format("Back to normal (value %.2f)", vals.get(0)));
            notifyAll("\u2705 Resolved: " + r.get("name") + " on " + r.get("resource_name"), String.format("Back to normal (value %.2f)", vals.get(0)));
        }
    }

    private void notifyAll(String title, String body) {
        for (Notifier n : notifiers) {
            try { n.send(title, body); } catch (Exception e) { log.warn("Notifier {} failed: {}", n.getClass().getSimpleName(), e.toString()); }
        }
    }

    private void event(long incidentId, String type, String message) {
        jdbc.update("INSERT INTO incident_events(incident_id, type, message) VALUES (?,?,?)",
                incidentId, type, message);
    }
}

