#!/bin/bash
# Simple Python HTTP server for development. Browsers must not keep old scripts and styles.
cd "$(dirname "$0")/src" || exit 1
exec python3 -c '
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

print("Kollageen: http://localhost:8000")
ThreadingHTTPServer(("", 8000), Handler).serve_forever()
'
