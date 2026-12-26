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
    private static final String UP = "WITH RECURSIVE up(child, anc) AS (SELECT resource_id, depends_on_id FROM dependencies "
            + "UNION SELECT up.child, d.depends_on_id FROM up JOIN dependencies d ON d.resource_id = up.anc) ";

    private final JdbcTemplate jdbc;
    private final List<Notifier> notifiers;

    public RuleEngine(JdbcTemplate jdbc, List<Notifier> notifiers) {
        this.jdbc = jdbc;
        this.notifiers = notifiers;
    }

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
        correlate();
        sendPending();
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
            record(id, rid);
        } else if (!open.isEmpty() && clear) {
            jdbc.update("UPDATE incidents SET status = 'CLOSED', closed_at = now() WHERE id = ?", open.get(0));
            event(open.get(0), "CLOSED", String.format("Back to normal (value %.2f)", vals.get(0)));
            Boolean notified = jdbc.queryForObject("SELECT notified FROM incidents WHERE id = ?", Boolean.class, open.get(0));
            if (Boolean.TRUE.equals(notified))
                notifyAll("\u2705 Resolved: " + r.get("name") + " on " + r.get("resource_name"),
                        String.format("Back to normal (value %.2f)", vals.get(0)));
        }
    }

    // Black box, plus a short delay for dependent resources so the root cause can be detected first
    private void record(long incidentId, long resourceId) {
        jdbc.update("UPDATE incidents SET notify_after = now() + interval '30 seconds' WHERE id = ? "
                + "AND EXISTS (SELECT 1 FROM dependencies WHERE resource_id = ?)", incidentId, resourceId);
        jdbc.update(UP + "UPDATE incidents SET snapshot = (SELECT jsonb_agg(x) FROM ("
                + "SELECT s.name AS resource, m.name AS metric, round(min(m.value)::numeric, 2) AS min, "
                + "round(avg(m.value)::numeric, 2) AS avg, round(max(m.value)::numeric, 2) AS max "
                + "FROM metrics m JOIN resources s ON s.id = m.resource_id "
                + "WHERE m.time > now() - interval '5 minutes' AND (m.resource_id = ? "
                + "OR m.resource_id IN (SELECT anc FROM up WHERE child = ?)) "
                + "GROUP BY s.name, m.name ORDER BY s.name, m.name) x) WHERE id = ?",
                resourceId, resourceId, incidentId);
    }

    private void correlate() {
        jdbc.update("UPDATE incidents c SET root_incident_id = NULL, notify_after = now() + interval '30 seconds' "
                + "FROM incidents p WHERE c.root_incident_id = p.id AND p.status = 'CLOSED' AND c.status <> 'CLOSED'");
        var linked = jdbc.queryForList(UP + ", pick AS (SELECT DISTINCT ON (c.id) c.id AS child_id, p.id AS root_id "
                + "FROM incidents c JOIN up ON up.child = c.resource_id "
                + "JOIN incidents p ON p.resource_id = up.anc AND p.status <> 'CLOSED' AND p.severity = 'CRITICAL' "
                + "WHERE c.status <> 'CLOSED' AND NOT EXISTS (SELECT 1 FROM up u JOIN incidents q ON q.resource_id = u.anc "
                + "AND q.status <> 'CLOSED' AND q.severity = 'CRITICAL' WHERE u.child = p.resource_id) "
                + "ORDER BY c.id, p.opened_at) "
                + "UPDATE incidents i SET root_incident_id = pick.root_id FROM pick WHERE i.id = pick.child_id "
                + "AND i.root_incident_id IS DISTINCT FROM pick.root_id RETURNING i.id AS id, pick.root_id AS root");
        for (var l : linked)
            event(((Number) l.get("id")).longValue(), "CORRELATED", "Caused by incident #" + l.get("root"));
    }

    private void sendPending() {
        var pending = jdbc.queryForList("SELECT id, title, severity FROM incidents WHERE status <> 'CLOSED' "
                + "AND NOT notified AND root_incident_id IS NULL AND notify_after <= now()");
        for (var p : pending) {
            var affected = jdbc.queryForList("SELECT title FROM incidents WHERE root_incident_id = ?",
                    String.class, p.get("id"));
            String body = "Incident #" + p.get("id")
                    + (affected.isEmpty() ? "" : "\nAlso affected: " + String.join(", ", affected));
            notifyAll("\uD83D\uDD34 [" + p.get("severity") + "] " + p.get("title"), body);
            jdbc.update("UPDATE incidents SET notified = TRUE WHERE id = ?", p.get("id"));
        }
    }

    private void notifyAll(String title, String body) {
        for (Notifier n : notifiers) {
            try {
                n.send(title, body);
            } catch (Exception e) {
                log.warn("Notifier {} failed: {}", n.getClass().getSimpleName(), e.toString());
            }
        }
    }

    private void event(long incidentId, String type, String message) {
        jdbc.update("INSERT INTO incident_events(incident_id, type, message) VALUES (?,?,?)",
                incidentId, type, message);
    }
}
