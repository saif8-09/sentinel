#!/usr/bin/env python3
"""Demo API: /health is OK only while PostgreSQL on srv-db accepts connections."""
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = ("192.168.56.13", 5432)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/health":
            self.send_error(404)
            return
        try:
            socket.create_connection(DB, timeout=2).close()
            code, body = 200, b'{"status":"UP","database":"UP"}'
        except OSError:
            code, body = 503, b'{"status":"DOWN","database":"DOWN"}'
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
