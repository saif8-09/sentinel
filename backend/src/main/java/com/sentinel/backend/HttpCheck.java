package com.sentinel.backend;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.springframework.stereotype.Component;

@Component
public class HttpCheck implements Check {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public String type() { return "HTTP"; }

    public Result run(String target) {
        long t = System.nanoTime();
        try {
            var req = HttpRequest.newBuilder(URI.create(target)).timeout(Duration.ofSeconds(5)).GET().build();
            var res = client.send(req, HttpResponse.BodyHandlers.discarding());
            return new Result(res.statusCode() < 400, (System.nanoTime() - t) / 1e6);
        } catch (Exception e) {
            return new Result(false, (System.nanoTime() - t) / 1e6);
        }
    }
}
