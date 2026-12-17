package com.sentinel.backend;

import java.util.concurrent.TimeUnit;
import org.springframework.stereotype.Component;

@Component
public class PingCheck implements Check {
    public String type() { return "PING"; }

    public Result run(String target) {
        long t = System.nanoTime();
        try {
            boolean win = System.getProperty("os.name").toLowerCase().contains("win");
            Process p = new ProcessBuilder(win
                    ? new String[] {"ping", "-n", "1", "-w", "3000", target}
                    : new String[] {"ping", "-c", "1", "-W", "3", target})
                    .redirectErrorStream(true).start();
            p.getInputStream().readAllBytes();
            boolean done = p.waitFor(6, TimeUnit.SECONDS);
            return new Result(done && p.exitValue() == 0, (System.nanoTime() - t) / 1e6);
        } catch (Exception e) {
            return new Result(false, (System.nanoTime() - t) / 1e6);
        }
    }
}
