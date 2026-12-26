package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {
    private static final String COLS = "i.id, i.rule_id, i.resource_id, r.name AS resource_name, i.title, "
            + "i.severity, i.status, i.opened_at, i.acknowledged_at, i.closed_at, i.root_incident_id";
    private final JdbcTemplate jdbc;

    public IncidentController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public List<Map<String, Object>> list(@RequestParam(required = false) String status) {
        String base = "SELECT " + COLS + " FROM incidents i JOIN resources r ON r.id = i.resource_id";
        if (status == null)
            return jdbc.queryForList(base + " ORDER BY i.opened_at DESC");
        return jdbc.queryForList(base + " WHERE i.status = ? ORDER BY i.opened_at DESC", status.toUpperCase());
    }

    @GetMapping("/{id}/events")
    public List<Map<String, Object>> events(@PathVariable Long id) {
        return jdbc.queryForList(
                "SELECT time, type, message FROM incident_events WHERE incident_id = ? ORDER BY time", id);
    }

    @PostMapping("/{id}/ack")
    public void ack(@PathVariable Long id) {
        int n = jdbc.update("UPDATE incidents SET status = 'ACKNOWLEDGED', acknowledged_at = now() "
                + "WHERE id = ? AND status = 'OPEN'", id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "incident is not open");
        jdbc.update("INSERT INTO incident_events(incident_id, type, message) VALUES (?, 'ACKNOWLEDGED', 'Acknowledged by operator')", id);
    }

    @PostMapping("/{id}/close")
    public void close(@PathVariable Long id) {
        int n = jdbc.update("UPDATE incidents SET status = 'CLOSED', closed_at = now() "
                + "WHERE id = ? AND status <> 'CLOSED'", id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "incident is already closed");
        jdbc.update("INSERT INTO incident_events(incident_id, type, message) VALUES (?, 'CLOSED', 'Closed by operator')", id);
    }
}
