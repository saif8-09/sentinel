package com.sentinel.backend;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class UserController {
    public record NewUser(String username, String password, String role) {}

    private final JdbcTemplate db;
    private final PasswordEncoder encoder;

    public UserController(JdbcTemplate db, PasswordEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        String role = auth.getAuthorities().stream().map(a -> a.getAuthority())
                .filter(a -> a.startsWith("ROLE_")).findFirst().orElse("");
        return Map.of("username", auth.getName(), "role", role);
    }

    @GetMapping("/users")
    public List<Map<String, Object>> list() {
        return db.queryForList("SELECT id, username, role, enabled FROM users ORDER BY id");
    }

    @PostMapping("/users")
    public void create(@RequestBody NewUser u) {
        if (u.username() == null || u.username().isBlank() || u.password() == null || u.password().length() < 8
                || u.role() == null || !Set.of("ADMIN", "OPERATOR", "VIEWER").contains(u.role()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            db.update("INSERT INTO users(username, password_hash, role) VALUES (?, ?, ?)",
                    u.username(), encoder.encode(u.password()), u.role());
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
    }

    @DeleteMapping("/users/{id}")
    public void delete(@PathVariable long id, Principal me) {
        db.update("DELETE FROM users WHERE id = ? AND username <> ?", id, me.getName());
    }
}
