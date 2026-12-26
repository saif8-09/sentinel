package com.sentinel.backend;

import java.net.InetAddress;
import org.springframework.stereotype.Component;

@Component
public class DnsCheck implements Check {
    public String type() { return "DNS"; }

    public Result run(String target) {
        long t = System.nanoTime();
        try {
            InetAddress.getByName(target);
            return new Result(true, (System.nanoTime() - t) / 1e6);
        } catch (Exception e) {
            return new Result(false, (System.nanoTime() - t) / 1e6);
        }
    }
}
