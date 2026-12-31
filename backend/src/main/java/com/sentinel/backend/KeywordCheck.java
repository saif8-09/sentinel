package com.sentinel.backend;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.springframework.stereotype.Component;

// Target format: url|word
@Component
public class KeywordCheck implements Check {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public String type() { return "KEYWORD"; }

    public Result run(String target) {
        long t = System.nanoTime();
        try {
            String[] p = target.split("\\|", 2);
            var req = HttpRequest.newBuilder(URI.create(p[0])).timeout(Duration.ofSeconds(5)).GET().build();
            var res = client.send(req, HttpResponse.BodyHandlers.ofString());
            boolean up = res.statusCode() < 400 && res.body().contains(p[1]);
            return new Result(up, (System.nanoTime() - t) / 1e6);
        } catch (Exception e) {
            return new Result(false, (System.nanoTime() - t) / 1e6);
        }
    }
}
