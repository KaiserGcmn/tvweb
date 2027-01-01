#!/usr/bin/env python3
"""Offers TVWeb.wgt to the TV. Usage: python3 serve.py [FILE.wgt]

The app on the TV asks this computer (service/update-host.txt) for a newer version each time its start screen opens.
Only the package, the update next to it (TVWeb.update) and their version number are served, nothing else of this computer.
"Report a problem" in the app's menu sends a description of the open page here; it is kept in reports/, the last 20."""
import http.server, ipaddress, json, sys, time, zipfile, pathlib

wgt = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).with_name('TVWeb.wgt'))


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] == '/tvweb.json':
            with zipfile.ZipFile(wgt) as z:
                body, kind = json.dumps({'version': z.read('service/version.txt').decode().strip()}).encode(), 'application/json'
        elif self.path == '/TVWeb.wgt':
            body, kind = wgt.read_bytes(), 'application/octet-stream'
        elif self.path == '/TVWeb.update' and wgt.with_suffix('.update').exists():
            body, kind = wgt.with_suffix('.update').read_bytes(), 'application/octet-stream'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        size = self.headers.get('Content-Length') or ''
        size = int(size) if size.isdecimal() else 0
        if self.path != '/report' or not 0 < size <= 300000 or not ipaddress.ip_address(self.client_address[0]).is_private:
            self.send_error(404)
            return
        try:
            report = json.loads(self.rfile.read(size))
        except ValueError:
            self.send_error(400)
            return
        folder = pathlib.Path(__file__).with_name('reports')
        folder.mkdir(exist_ok=True)
        name = folder / time.strftime('%Y%m%d-%H%M%S.json')
        while name.exists(): # two within one second
            name = name.with_name(name.stem + '-2.json')
        name.write_text(json.dumps(report, indent=1, ensure_ascii=False))
        for old in sorted(folder.glob('*.json'))[:-20]:
            old.unlink()
        self.send_response(200)
        self.send_header('Content-Length', '0')
        self.end_headers()


if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('', 8098), Handler).serve_forever()
