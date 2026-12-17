package com.sentinel.backend;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;

@Entity
@Table(name = "resources")
public class MonitoredResource {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @NotBlank public String name;
    @NotBlank public String type;
    @NotBlank public String address;
    public Long groupId;
}