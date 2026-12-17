package com.sentinel.backend;

import java.net.InetSocketAddress;
import java.net.Socket;
import org.springframework.stereotype.Component;

@Component
public class TcpCheck implements Check {
    public String type() { return "TCP"; }

    public Result run(String target) {
        long t = System.nanoTime();
        try (Socket s = new Socket()) {
            String[] p = target.split(":");
            s.connect(new InetSocketAddress(p[0], Integer.parseInt(p[1])), 3000);
            return new Result(true, (System.nanoTime() - t) / 1e6);
        } catch (Exception e) {
            return new Result(false, (System.nanoTime() - t) / 1e6);
        }
    }
}
