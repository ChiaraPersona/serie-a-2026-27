"""Exercise the local bridge without writing any real lineup drafts."""
import importlib.util
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
import urllib.request
import urllib.error

spec = importlib.util.spec_from_file_location('preview', Path(__file__).with_name('local-preview-server.py'))
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)
calls = []

class Backend:
    def __init__(self, host, port, timeout):
        assert (host, port) == ('127.0.0.1', 8787)
    def request(self, method, target, body, headers):
        calls.append((method, target, body, headers))
    def getresponse(self):
        return self
    status = 200
    def read(self):
        return b'{"ok":true}'
    def close(self):
        pass

preview.HTTPConnection = Backend
with tempfile.TemporaryDirectory() as directory:
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(preview.QuietHandler, directory=directory))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f'http://127.0.0.1:{server.server_port}'
    def rejected(request, expected):
        before = len(calls)
        try:
            urllib.request.urlopen(request)
            raise AssertionError('Request unexpectedly accepted')
        except urllib.error.HTTPError as error:
            assert error.code == expected
        assert len(calls) == before
    try:
        with urllib.request.urlopen(base + '/personal-api/catalog') as response:
            assert response.read() == b'{"ok":true}'
            assert 'no-store' in response.headers['Cache-Control']
        rejected(urllib.request.Request(base + '/personal-api/draft', data=b'{}', headers={'Origin': 'https://other.example'}), 403)
        rejected(urllib.request.Request(base + '/personal-api/draft', data=b'{}'), 403)
        rejected(urllib.request.Request(base + '/personal-api/secret'), 404)
        rejected(urllib.request.Request(base + '/personal-api/draft', data=b'x' * 64001, headers={'Origin': base}), 413)
        request = urllib.request.Request(base + '/personal-api/draft', data=b'{}', headers={'Origin': base, 'Content-Type': 'application/json', 'X-Lineup-Token': 'test-token'})
        with urllib.request.urlopen(request) as response:
            assert response.status == 200
        method, target, body, headers = calls[-1]
        assert (method, target, body) == ('POST', '/api/draft', b'{}')
        assert headers['Origin'] == 'http://127.0.0.1:8787'
        assert headers['X-Lineup-Token'] == 'test-token'
        print('PASS: local bridge, allowlisted routes, same-origin writes, body limit, token forwarding; no canonical changes')
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
