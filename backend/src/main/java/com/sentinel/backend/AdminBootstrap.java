package com.sentinel.backend;

import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrap implements ApplicationRunner {
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;

    public AdminBootstrap(JdbcTemplate db, PasswordEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        Integer n = db.queryForObject("SELECT count(*) FROM users WHERE username = 'admin'", Integer.class);
        if (n != null && n > 0) return;
        String password = System.getenv("SENTINEL_ADMIN_PASSWORD");
        boolean generated = password == null || password.isBlank();
        if (generated) {
            byte[] b = new byte[12];
            new SecureRandom().nextBytes(b);
            password = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        }
        db.update("INSERT INTO users(username, password_hash, role) VALUES ('admin', ?, 'ADMIN')", encoder.encode(password));
        if (generated) System.out.println("Created user 'admin' with generated password: " + password);
    }
}
