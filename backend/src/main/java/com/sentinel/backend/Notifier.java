package com.sentinel.backend;

public interface Notifier {
    void send(String title, String body) throws Exception;
}
