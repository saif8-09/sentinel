package com.sentinel.backend;

import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class ResourceEditController {
    private final JdbcTemplate db;

    public ResourceEditController(JdbcTemplate db) {
        this.db = db;
    }

    @PutMapping("/api/resources/{id}")
    public void update(@PathVariable long id, @RequestBody Map<String, String> r) {
        db.update("UPDATE resources SET name = ?, type = ?, address = ? WHERE id = ?",
                r.get("name"), r.get("type"), r.get("address"), id);
    }
}
