"""
Simple local HTTP server for NIT Kurukshetra Campus AI Application
"""
import http.server
import socketserver
import os
import sys

PORT = 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            print(f"🚀 NIT Kurukshetra Campus AI Server running at http://localhost:{PORT}")
            print("Press Ctrl+C to stop.")
            httpd.serve_forever()
    except OSError:
        # Fallback to alternate port if 8080 is in use
        PORT = 8085
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            print(f"🚀 NIT Kurukshetra Campus AI Server running at http://localhost:{PORT}")
            print("Press Ctrl+C to stop.")
            httpd.serve_forever()
