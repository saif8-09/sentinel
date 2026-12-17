package com.sentinel.backend;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceRepository extends JpaRepository<MonitoredResource, Long> {}