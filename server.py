"""
Simple local HTTP server for NIT Kurukshetra Campus AI Application
"""
import http.server
import socketserver
import os
import sys
import re
import urllib.request
import urllib.parse

PORT = 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/drive-pdf':
            params = urllib.parse.parse_qs(parsed.query)
            file_id = (params.get('id') or [''])[0].strip()
            if not re.match(r'^[a-zA-Z0-9_-]{10,120}$', file_id):
                self.send_response(400)
                self.end_headers()
                self.wfile.write(b'Invalid file id')
                return
            try:
                url = f'https://drive.google.com/uc?export=download&id={urllib.parse.quote(file_id)}'
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = resp.read()
                    ct = resp.headers.get('Content-Type', 'application/pdf')
                self.send_response(200)
                self.send_header('Content-Type', ct)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(data)
            except Exception as e:
                self.send_response(502)
                self.end_headers()
                self.wfile.write(str(e).encode('utf-8'))
            return
        super().do_GET()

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
