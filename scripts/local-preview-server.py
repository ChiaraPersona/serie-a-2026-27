"""Serve the local site without requiring a console window."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from http.client import HTTPConnection
from urllib.parse import urlsplit
import json

class QuietHandler(SimpleHTTPRequestHandler):
    def personal_api(self):
        route = urlsplit(self.path)
        endpoint = route.path.removeprefix('/personal-api/')
        if endpoint not in {'catalog', 'fixture', 'drafts', 'latest-analysis', 'job', 'draft', 'draft/rename', 'recalculate'}:
            self.send_error(404)
            return
        hosts = {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}
        host = self.headers.get('Host', '')
        if host not in hosts or (self.command == 'POST' and self.headers.get('Origin') != f'http://{host}'):
            self.send_error(403)
            return
        connection = HTTPConnection('127.0.0.1', 8787, timeout=10)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length < 0 or length > 64000:
                self.send_error(413)
                return
            body = self.rfile.read(length) if length else None
            headers = {'Host': '127.0.0.1:8787', 'Origin': 'http://127.0.0.1:8787'}
            for name in ('Content-Type', 'X-Lineup-Token'):
                if self.headers.get(name):
                    headers[name] = self.headers[name]
            target = '/api/' + endpoint + ('?' + route.query if route.query else '')
            connection.request(self.command, target, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read()
            self.send_response(response.status)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except (OSError, ValueError):
            payload = json.dumps({'error': 'Il pannello locale non è disponibile.'}).encode()
            self.send_response(503)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(payload)
        finally:
            connection.close()

    def do_GET(self):
        if self.path.startswith('/personal-api/'):
            self.personal_api()
            return
        # Local files can change without a build or a different import URL.
        # Ignore conditional requests too: size/mtime can miss rapid edits.
        for header in ('If-Modified-Since', 'If-None-Match'):
            if header in self.headers:
                del self.headers[header]
        super().do_GET()

    def do_POST(self):
        if self.path.startswith('/personal-api/'):
            self.personal_api()
        else:
            self.send_error(404)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, format, *args):
        pass

if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    server = ThreadingHTTPServer(("127.0.0.1", 8000), partial(QuietHandler, directory=str(root)))
    server.serve_forever()
