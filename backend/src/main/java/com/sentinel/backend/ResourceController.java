package com.sentinel.backend;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/resources")
public class ResourceController {
    private final ResourceRepository repo;

    public ResourceController(ResourceRepository repo) { this.repo = repo; }

    @GetMapping
    public List<MonitoredResource> all() { return repo.findAll(); }

    @PostMapping
    public MonitoredResource create(@Valid @RequestBody MonitoredResource r) {
        r.id = null;
        return repo.save(r);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) { repo.deleteById(id); }
}