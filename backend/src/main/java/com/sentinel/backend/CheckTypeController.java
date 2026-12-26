package com.sentinel.backend;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CheckTypeController {
    private final List<Check> checks;

    public CheckTypeController(List<Check> checks) {
        this.checks = checks;
    }

    @GetMapping("/api/check-types")
    public List<String> types() {
        return checks.stream().map(Check::type).sorted().toList();
    }
}
