package com.sentinel.backend;

import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Automated corrective action: restarts a stopped service once per incident, over SSH.
 * Only fixed commands are run, and only on the root cause, never on its consequences.
 * Disabled unless sentinel.remediation.enabled=true.
 */
@Component
public class Remediator {
    private record Action(String ip, String service) {}

    private static final Map<String, Action> ACTIONS = Map.of(
            "srv-web", new Action("192.168.56.11", "nginx"),
            "srv-app", new Action("192.168.56.12", "demo-api"),
            "srv-db", new Action("192.168.56.13", "postgresql"));

    private final JdbcTemplate db;
    private final boolean enabled;

    public Remediator(JdbcTemplate db, @Value("${sentinel.remediation.enabled:false}") boolean enabled) {
        this.db = db;
        this.enabled = enabled;
    }

    @Scheduled(fixedDelay = 5000)
    public void run() {
        if (!enabled) return;
        // 20 s of waiting leaves time for root cause correlation
        var incidents = db.queryForList("""
            SELECT i.id, s.name FROM incidents i
            JOIN rules r ON r.id = i.rule_id
            JOIN resources s ON s.id = i.resource_id
            WHERE i.status <> 'CLOSED' AND i.root_incident_id IS NULL
              AND r.metric LIKE 'check.%.up'
              AND i.opened_at < now() - interval '20 seconds'
              AND NOT EXISTS (SELECT 1 FROM incident_events e
                              WHERE e.incident_id = i.id AND e.type = 'REMEDIATION')
            """);
        for (var i : incidents) {
            long id = ((Number) i.get("id")).longValue();
            Action a = ACTIONS.get((String) i.get("name"));
            if (a == null) continue;
            log(id, "Restarting " + a.service() + " automatically");
            Thread.startVirtualThread(() -> restart(id, a));
        }
    }

    private void restart(long incidentId, Action a) {
        try {
            String key = Path.of(System.getProperty("user.home"), ".ssh", "sentinel_lab").toString();
            Process p = new ProcessBuilder("ssh", "-i", key, "-o", "BatchMode=yes", "-o", "ConnectTimeout=5",
                    "saif@" + a.ip(), "sudo -n systemctl start " + a.service())
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.INHERIT)
                    .start();
            boolean done = p.waitFor(20, TimeUnit.SECONDS);
            if (!done) p.destroyForcibly();
            log(incidentId, done && p.exitValue() == 0 ? "Restart command succeeded" : "Restart command failed");
        } catch (Exception e) {
            log(incidentId, "Restart failed: " + e.getMessage());
        }
    }

    private void log(long incidentId, String message) {
        db.update("INSERT INTO incident_events(incident_id, type, message) VALUES (?, 'REMEDIATION', ?)",
                incidentId, message);
    }
}
