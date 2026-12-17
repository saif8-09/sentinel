package com.sentinel.backend;

public interface Check {
    record Result(boolean up, double ms) {}

    String type();

    Result run(String target);
}
