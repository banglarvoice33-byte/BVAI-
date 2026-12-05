#!/usr/bin/env python3
"""Minimal liveness endpoint for the Render video renderer.

Render's web-service contract needs an open HTTP port (health check, and the inbound request that wakes a
sleeping free instance). The renderer used to start the whole Next.js site for that; it never served any
page the video path needs, and it cost ~100 MB of the 512 MB limit that ffmpeg needs. This answers 200 to
every GET/HEAD with a tiny JSON body, uses the standard library only (~10 MB), and holds no secrets.
"""
import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STARTED = time.time()


class Handler(BaseHTTPRequestHandler):
    server_version = "bvai-renderer"
    timeout = 10  # drop idle/slow clients so a stuck connection can never hold a thread forever

    def _reply(self, head_only=False):
        body = json.dumps({"ok": True, "service": "bvai-video-renderer",
                           "uptime_s": int(time.time() - STARTED)}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def do_GET(self):
        self._reply()

    def do_HEAD(self):
        self._reply(head_only=True)

    def log_message(self, *args):  # no per-request log lines; keep Render logs for the render itself
        pass


def main():
    port = int(os.environ.get("PORT", "10000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    server.daemon_threads = True
    print(f"health_server listening port={port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
