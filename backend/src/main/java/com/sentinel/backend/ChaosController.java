package com.sentinel.backend;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Lab only. A fixed list of scenarios: nothing from the request is ever executed.
@RestController
@RequestMapping("/api/chaos")
public class ChaosController {
    private record Scenario(String server, String ip, String label, String command, String restore) {}

    private static final String CPU = "nohup timeout 90 yes >/dev/null 2>&1 & nohup timeout 90 yes >/dev/null 2>&1 &";

    private static final Map<String, Scenario> SCENARIOS = Map.of(
            "web", service("srv-web", "192.168.56.11", "nginx"),
            "app", service("srv-app", "192.168.56.12", "demo-api"),
            "db", service("srv-db", "192.168.56.13", "postgresql"),
            "cpu-web", new Scenario("srv-web", "192.168.56.11", "Overload CPU on srv-web (90 s)", CPU, null),
            "cpu-app", new Scenario("srv-app", "192.168.56.12", "Overload CPU on srv-app (90 s)", CPU, null),
            "cpu-db", new Scenario("srv-db", "192.168.56.13", "Overload CPU on srv-db (90 s)", CPU, null));

    private static Scenario service(String server, String ip, String name) {
        return new Scenario(server, ip, "Stop " + name + " on " + server,
                "sudo -n systemctl stop " + name, "sudo -n systemctl start " + name);
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return SCENARIOS.entrySet().stream().sorted(Map.Entry.comparingByKey())
                .map(e -> Map.<String, Object>of("id", e.getKey(), "server", e.getValue().server(),
                        "label", e.getValue().label(), "restorable", e.getValue().restore() != null))
                .toList();
    }

    @PostMapping("/{id}/{action}")
    public void run(@PathVariable String id, @PathVariable String action) throws Exception {
        Scenario s = SCENARIOS.get(id);
        String command = s == null ? null
                : action.equals("break") ? s.command() : action.equals("restore") ? s.restore() : null;
        if (command == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String key = Path.of(System.getProperty("user.home"), ".ssh", "sentinel_lab").toString();
        Process p = new ProcessBuilder("ssh", "-i", key, "-o", "BatchMode=yes", "-o", "ConnectTimeout=5",
                "saif@" + s.ip(), command)
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.INHERIT)
                .start();
        if (!p.waitFor(20, TimeUnit.SECONDS)) {
            p.destroyForcibly();
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "ssh timed out");
        }
        if (p.exitValue() != 0) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "ssh failed");
    }
}
