package com.sentinel.backend;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class GroupController {
    private final JdbcTemplate db;

    public GroupController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/api/groups")
    public List<Map<String, Object>> list() {
        return db.queryForList("SELECT id, name FROM resource_groups ORDER BY name");
    }

    @PostMapping("/api/groups")
    public void create(@RequestBody Map<String, String> g) {
        db.update("INSERT INTO resource_groups(name) VALUES (?)", g.get("name"));
    }

    @DeleteMapping("/api/groups/{id}")
    public void delete(@PathVariable long id) {
        db.update("UPDATE resources SET group_id = NULL WHERE group_id = ?", id);
        db.update("DELETE FROM resource_groups WHERE id = ?", id);
    }

    @PutMapping("/api/resources/{id}/group")
    public void assign(@PathVariable long id, @RequestBody Map<String, Long> body) {
        db.update("UPDATE resources SET group_id = ? WHERE id = ?", body.get("groupId"), id);
    }
}
