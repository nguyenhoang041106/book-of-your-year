"""Serves the page to this computer only. Another website cannot read anything: it lacks the key that is made anew at every start."""
import base64
import html
import json
import os
import re
import secrets
import sys
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from . import VERSION, Problem

HERE = os.path.dirname(os.path.abspath(__file__))
KINDS = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".ttf": "font/ttf", ".svg": "image/svg+xml"}
POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
PRINT = "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src 'self'; base-uri 'none'; form-action 'none'"
MOST = 200 * 1024 * 1024


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, desk, port=0):
        super().__init__(("127.0.0.1", port), Handler)
        self.desk, self.key = desk, secrets.token_urlsafe(24)
        self.host = f"127.0.0.1:{self.server_address[1]}"
        self.address = f"http://{self.host}/?k={self.key}"

    def handle_error(self, request, address):
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, address)


class Handler(BaseHTTPRequestHandler):
    server_version, protocol_version = "BookOfYourYear", "HTTP/1.1"

    def log_message(self, *_):
        pass

    def send(self, data, kind="application/json", code=200, policy=POLICY, keep=False):
        if kind == "application/json":
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Security-Policy", policy)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "private, max-age=600" if keep else "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def allowed(self, given):
        return self.headers.get("Host") == self.server.host and secrets.compare_digest(given.encode(), self.server.key.encode())

    def do_GET(self):
        address = urlsplit(self.path)
        place, ask = address.path, {k: v[0] for k, v in parse_qs(address.query).items()}
        name = place.rsplit("/", 1)[-1]
        if self.headers.get("Host") != self.server.host:
            return self.send(b"refused", "text/plain", 403)
        if place.startswith(("/web/", "/fonts/")) and place.count("/") == 2:  # the program's own files, nothing private
            path = os.path.join(HERE, *place.split("/"))
            if os.path.splitext(name)[1] in KINDS and name in os.listdir(os.path.dirname(path)):
                with open(path, "rb") as f:
                    return self.send(f.read(), KINDS[os.path.splitext(name)[1]], keep=place.startswith("/fonts/"))
            return self.send(b"not found", "text/plain", 404)
        if not self.allowed(ask.get("k", "")):
            return self.send(b"This address has run out. Start the program again and use the page that opens.", "text/plain; charset=utf-8", 403)
        if place == "/":
            with open(os.path.join(HERE, "web", "page.html"), "rb") as f:
                return self.send(f.read().replace(b"{version}", VERSION.encode()), KINDS[".html"])
        if place == "/photo":
            path, kind = self.server.desk.picture(ask.get("id", ""))
            try:
                with open(path, "rb") as f:
                    return self.send(f.read(), kind, keep=True)
            except (OSError, TypeError):
                return self.send(b"not found", "text/plain", 404)
        job = self.server.desk.job
        if job and ask.get("job") == job["key"]:
            if place == "/print":
                return self.send(printed(job, self.server.key).encode(), KINDS[".html"], policy=PRINT)
            if place == "/made" and ask.get("id") in job["pictures"]:
                return self.send(job["pictures"][ask["id"]], "image/jpeg")
        return self.send(b"not found", "text/plain", 404)

    do_HEAD = do_GET

    def do_POST(self):
        desk = self.server.desk
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            length = -1
        if not 0 <= length <= MOST or not self.allowed(self.headers.get("X-Key", "")):
            self.close_connection = True
            return self.send({"error": "refused"}, code=403)
        data = self.rfile.read(length)
        address = urlsplit(self.path)
        try:
            if address.path == "/api/picture":
                desk.add(parse_qs(address.query).get("id", [""])[0], data)
                return self.send({})
            ask = json.loads(data or b"{}")
            do = {"/api/start": lambda: desk.start(), "/api/choose": lambda: desk.choose(), "/api/open": lambda: desk.open(ask["vault"]), "/api/year": lambda: desk.year(ask["year"]),
                  "/api/book": lambda: desk.shelf.open(ask["year"], ask["audience"]), "/api/new": lambda: desk.shelf.start(ask["year"], ask["audience"], ask["language"], ask.get("other")),
                  "/api/save": lambda: desk.shelf.save(ask), "/api/begin": lambda: self.begin(ask),
                  "/api/print": lambda: desk.print(self.job_address(), ask["left"]), "/api/show": lambda: desk.show(ask["file"], ask.get("folder", False)),
                  "/api/stop": lambda: self.server.stop()}.get(address.path)
            if not do:
                return self.send({"error": "not found"}, code=404)
            return self.send(do())
        except Problem as e:
            return self.send({"error": str(e)}, code=400)
        except ConnectionError:
            raise
        except Exception as e:
            traceback.print_exc()
            return self.send({"error": f"Something went wrong inside the program ({type(e).__name__}: {e}). The vault was not touched."}, code=500)

    def begin(self, ask):
        self.server.desk.begin(ask["book"], ask["pages"], ask["title"])
        return self.job_address()

    def job_address(self):
        job = self.server.desk.job
        return f"http://{self.server.host}/print?k={self.server.key}&job={job['key'] if job else ''}"


def style():
    """The style of the pages with the fonts inside. The browser prints as soon as the page is loaded and does not wait for fonts in files of their own."""
    with open(os.path.join(HERE, "web", "book.css"), encoding="utf-8") as f:
        text = f.read()

    def font(m):
        with open(os.path.join(HERE, "fonts", m[1]), "rb") as f:
            return f"url(data:font/ttf;base64,{base64.b64encode(f.read()).decode()})"
    return re.sub(r"url\(/fonts/([\w-]+\.ttf)\)", font, text)


def printed(job, key):
    """The approved pages as one document. A picture is named in the page by its id and comes from the small copies made for print."""
    from .desk import MADE, paper
    w, h = (round(x / 25.4 * 72) for x in paper(job["book"]))  # the paper of a PDF is measured in whole points
    pages = MADE.sub(lambda m: f'{m[1]}/made?k={key}&amp;job={job["key"]}&amp;id={m[2]}"', "".join(job["pages"]))
    return (f'<!doctype html><html lang="{job["book"]["language"]}"><meta charset="utf-8"><title>{html.escape(job["title"])}</title>'
            f"<style>{style()}\n@page{{size:{w}pt {h}pt;margin:0}}.print .page{{width:{w}pt;height:{h}pt}}</style><body class=\"print\">{pages}")
