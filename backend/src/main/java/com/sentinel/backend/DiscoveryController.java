package com.sentinel.backend;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

// POST, so SecurityConfig already limits it to ADMIN. The subnet comes from config, never from the request.
@RestController
public class DiscoveryController {
    public record Host(String address, List<Integer> ports, String knownAs) {}

    private static final int[] PORTS = {22, 80, 443, 445, 3306, 3389, 5432, 8000, 8080, 8443};

    private final JdbcTemplate db;
    private final String prefix;

    public DiscoveryController(JdbcTemplate db, @Value("${sentinel.discovery.prefix:192.168.56.}") String prefix) {
        this.db = db;
        this.prefix = prefix;
    }

    @PostMapping("/api/discovery")
    public List<Host> scan() throws InterruptedException, ExecutionException {
        var tasks = new ArrayList<Future<Host>>();
        var found = new ArrayList<Host>();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 1; i < 255; i++) {
                String ip = prefix + i;
                tasks.add(pool.submit(() -> probe(ip)));
            }
            for (var t : tasks) {
                Host h = t.get();
                if (h != null) found.add(h);
            }
        }
        return found;
    }

    private Host probe(String ip) {
        var open = new ArrayList<Integer>();
        for (int port : PORTS) {
            try (var s = new Socket()) {
                s.connect(new InetSocketAddress(ip, port), 300);
                open.add(port);
            } catch (Exception ignored) {
                // closed or unreachable
            }
        }
        if (open.isEmpty() && !pings(ip)) return null;
        var names = db.queryForList("SELECT name FROM resources WHERE address = ?", String.class, ip);
        return new Host(ip, open, names.isEmpty() ? null : names.get(0));
    }

    private boolean pings(String ip) {
        try {
            return InetAddress.getByName(ip).isReachable(500);
        } catch (Exception e) {
            return false;
        }
    }
}
