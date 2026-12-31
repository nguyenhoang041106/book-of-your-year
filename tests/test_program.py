import http.client
import json
import os
import subprocess
import sys
import threading
from unittest import mock

from book import Problem, pdf
from book.desk import Desk, wrong
from book.server import Server
from book.shelf import NEW, Shelf
from tests.helper import EXAMPLE, HOME, WithFolder


class Choices(WithFolder):
    def setUp(self):
        super().setUp()
        self.shelf = Shelf(os.path.join(self.home, "My books"))

    def test_start_save_open(self):
        book = self.shelf.start("2026", "me", "vi")
        self.assertEqual((book["language"], book["photos"]), ("vi", {}))
        book["title"] = "Một năm"
        self.assertEqual(self.shelf.save(book), 1)
        self.assertEqual(self.shelf.open("2026", "me")["title"], "Một năm")
        with self.assertRaisesRegex(Problem, "another window"):
            self.shelf.save(book)
        with self.assertRaises(Problem):
            self.shelf.start("2026", "me", "vi")
        self.assertEqual(self.shelf.all(), [{"year": "2026", "audience": "me"}])

    def test_agreements_do_not_move_to_other_readers(self):
        book = self.shelf.start("2026", "family", "vi")
        book.update(people={"Lan": True}, approved={"x": "Cover"}, out={"y": "May"}, photos={"a": {"on": True, "who": "agreed", "names": "Lan"}, "b": {"on": True, "who": "none", "names": ""}}, closing="Hết")
        self.shelf.save(book)
        new = self.shelf.start("2026", "anyone", "en", "family")
        self.assertEqual((new["people"], new["approved"], new["out"], new["closing"], new["audience"]), ({}, {}, {}, "Hết", "anyone"))
        self.assertEqual(new["photos"], {"a": {"on": True, "who": "", "names": ""}, "b": {"on": True, "who": "none", "names": ""}})

    def test_damaged_file(self):
        self.shelf.save(self.shelf.start("2026", "me", "vi"))
        path = self.shelf.path("2026", "me")
        with open(path, "w") as f:
            f.write("{")
        self.assertEqual(self.shelf.open("2026", "me")["saves"], 0)  # the one before
        os.remove(path + ".before")
        with self.assertRaisesRegex(Problem, "damaged and is left alone"):
            self.shelf.open("2026", "me")
        with open(path) as f:
            self.assertEqual(f.read(), "{")

    def test_names_of_files_cannot_be_made_up(self):
        for year, audience in (("../..", "me"), ("2026", "../x"), ("", ""), ("20261", "me")):
            with self.assertRaises(Problem):
                self.shelf.path(year, audience)

    def test_wrong_kinds_are_refused(self):
        book = self.shelf.start("2026", "me", "vi")
        with self.assertRaises(Problem):
            self.shelf.save({**book, "photos": []})
        self.assertNotIn("extra", self.shelf.open("2026", "me") if self.shelf.save({**book, "extra": 1}) else {})
        self.assertEqual(set(self.shelf.open("2026", "me")), set(NEW))


class Work(WithFolder):
    def test_vault_and_program_apart(self):
        desk = Desk(os.path.join(EXAMPLE, "tools"))
        with self.assertRaisesRegex(Problem, "lies in the vault"):
            desk.open(EXAMPLE)
        with self.assertRaisesRegex(Problem, "No life archive"):
            Desk(self.home).open(self.vault)
        for nothing in ("", " ", os.path.join(self.top, "x")):
            with self.assertRaisesRegex(Problem, "no folder"):
                Desk(self.home).open(nothing)

    def test_example_year(self):
        desk = Desk(self.home)
        found = desk.open(f' "{EXAMPLE}" ')
        self.assertEqual((found["trouble"], found["projects"]), ([], 4))
        year = desk.year("2026")
        self.assertEqual((len(year["photos"]), len(year["projects"])), (31, 3))
        self.assertNotIn(EXAMPLE, json.dumps(year["photos"]))
        self.assertEqual(desk.picture(year["photos"][0]["id"])[1], "image/jpeg")
        self.assertEqual(desk.picture("../../etc/passwd"), (None, None))
        self.assertEqual(Desk(self.home).start()["vault"], EXAMPLE)

    def test_job(self):
        desk = Desk(self.home)
        book = {"year": "2026", "audience": "me", "language": "vi", "size": "A5", "bleed": False}
        for pages in ([], None, [1]):
            with self.assertRaises(Problem):
                desk.begin(book, pages, "x")
        with self.assertRaises(Problem):
            desk.add("a-1", b"\xff\xd8")
        desk.begin(book, ["<section></section>"], "x")
        for name, data in (("a/b", b"\xff\xd8"), ("a-1", b"<html>")):
            with self.assertRaises(Problem):
                desk.add(name, data)
        with self.assertRaises(Problem):
            desk.show(__file__)
        for page in ('<img class="" src="made:a-1">', '<img class="" src="made:a-2">', '<img class="">'):
            desk.begin(book, [page], "x")
            desk.add("a-2", b"\xff\xd8")
            with mock.patch.object(pdf, "make", side_effect=Problem("made")), self.assertRaisesRegex(Problem, "made" if "a-2" in page else "picture is missing"):
                desk.print("http://x", "")

    def test_what_is_wrong(self):
        job = {"pages": ["", ""], "book": {"size": "A5", "bleed": True}}
        fine = {"pages": 2, "sizes": [(153.8, 216.2)], "fonts": ["Literata-Regular"], "inside": True, "drawn": 0}
        self.assertEqual(wrong(fine, job), [])
        for change, word in (({"pages": 3}, "3 pages"), ({"sizes": [(210, 297)]}, "154 x 216"), ({"sizes": []}, "paper"), ({"inside": False}, "inside"), ({"fonts": ["Cambria"]}, "font of the book"), ({"drawn": 4}, "drawings")):
            self.assertIn(word, " ".join(wrong({**fine, **change}, job)))

    def test_browser_that_makes_nothing(self):
        script = os.path.join(self.top, "browser.sh")
        with open(script, "w") as f:
            f.write("#!/bin/sh\nexit 0\n")
        os.chmod(script, 0o755)
        if os.name != "nt":
            clock, sleep = iter(range(0, 9999, 5)), pdf.time.sleep
            with mock.patch.dict(os.environ, {"BOOK_BROWSER": script}), mock.patch.object(pdf.time, "monotonic", lambda: next(clock)), mock.patch.object(pdf.time, "sleep", lambda s: sleep(.02)):
                with self.assertRaisesRegex(Problem, "without making"):
                    pdf.make("http://127.0.0.1:1/", os.path.join(self.top, "x.pdf"))
        with mock.patch.dict(os.environ, {"BOOK_BROWSER": os.path.join(self.top, "none")}), self.assertRaisesRegex(Problem, "could not be made"):
            pdf.make("http://127.0.0.1:1/", os.path.join(self.top, "x.pdf"))
        self.assertFalse(os.path.exists(os.path.join(self.top, "x.pdf")))


class Page(WithFolder):
    def setUp(self):
        super().setUp()
        self.desk = Desk(self.home)
        self.server = Server(self.desk)
        self.server.stop = lambda: None
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def ask(self, way, place, body=None, **head):
        c = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1], timeout=20)
        c.request(way, place, body, {k.replace("_", "-"): v for k, v in head.items()})
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, data, r.headers

    def test_only_with_the_key(self):
        key = self.server.key
        self.assertEqual(self.ask("GET", "/")[0], 403)
        self.assertEqual(self.ask("GET", "/?k=wrong")[0], 403)
        self.assertEqual(self.ask("GET", f"/?k={key}", Host="evil.example")[0], 403)
        code, data, head = self.ask("GET", f"/?k={key}")
        self.assertEqual(code, 200)
        self.assertIn("default-src 'none'", head["Content-Security-Policy"])
        self.assertNotIn("Access-Control-Allow-Origin", head)
        self.assertEqual(self.ask("POST", "/api/start", "{}")[0], 403)
        self.assertEqual(self.ask("POST", "/api/start", "{}", X_Key="wrong")[0], 403)
        self.assertEqual(self.ask("POST", "/api/start", "{}", X_Key=key, Host="evil.example")[0], 403)
        self.assertEqual(self.ask("POST", "/api/start", "{}", X_Key=key)[0], 200)

    def test_only_its_own_files(self):
        key = self.server.key
        for place in ("/web/../main.py", "/web/%2e%2e/main.py", "/web/page.htm", "/fonts/make_fonts.py", "/web/", "/fonts/..%5cmain.py", f"/photo?id=../../x&k={key}", f"/print?k={key}", f"/made?k={key}&job=&id=x"):
            self.assertIn(self.ask("GET", place)[0], (403, 404), place)
        self.assertEqual(self.ask("GET", "/web/app.js")[0], 200)
        self.assertEqual(self.ask("GET", "/fonts/Literata-Regular.ttf")[0], 200)

    def test_answers_in_words(self):
        key = self.server.key
        for place, body, code, word in (("open", {"vault": "nowhere"}, 400, "no folder"), ("year", {"year": "2026"}, 400, "Choose the vault"), ("nothing", {}, 404, "not found"), ("save", {"year": "2026", "audience": "me"}, 400, "gone"), ("print", {"left": ""}, 400, "Make the PDF")):
            got = self.ask("POST", "/api/" + place, json.dumps(body), X_Key=key)
            self.assertEqual(got[0], code, got[1])
            self.assertIn(word, json.loads(got[1])["error"])

    def test_the_vault_stays_as_it_is(self):
        import shutil
        shutil.rmtree(self.vault)
        shutil.copytree(EXAMPLE, self.vault)
        before, key = self.everything(), self.server.key
        for name, body in (("open", {"vault": self.vault}), ("year", {"year": "2026"}), ("new", {"year": "2026", "audience": "me", "language": "vi"})):
            code, data, _ = self.ask("POST", "/api/" + name, json.dumps(body), X_Key=key)
            self.assertEqual(code, 200, data)
            if name == "year":
                for shot in json.loads(data)["photos"]:
                    self.assertEqual(self.ask("GET", f"/photo?id={shot['id']}&k={key}")[0], 200)
        self.assertEqual(self.everything(), before)

    def test_print_page(self):
        address = self.desk.begin({"year": "2026", "audience": "me", "language": "vi", "size": "A5", "bleed": True}, ['<section class="page"><img src="made:abc-300">src="made:x"</section>'], "<b>x</b>")
        self.desk.add("abc-300", b"\xff\xd8x")
        code, data, head = self.ask("GET", f"/print?k={self.server.key}&job={address}")
        self.assertEqual(code, 200)
        self.assertIn(b"size:437pt 612pt", data)
        self.assertIn(b"&lt;b&gt;x", data)
        self.assertIn(b'&amp;id=abc-300">src="made:x"</section>', data)
        self.assertNotIn("script-src", head["Content-Security-Policy"])
        self.assertEqual(data.count(b"url(data:font/ttf;base64,"), 6)  # the browser prints without waiting for fonts in other files
        self.assertNotIn(b"/fonts/", data)
        self.assertNotIn(b"stylesheet", data)
        self.assertEqual(self.ask("GET", f"/made?k={self.server.key}&job={address}&id=abc-300")[1], b"\xff\xd8x")


class Commands(WithFolder):
    def test_read(self):
        run = lambda *w: subprocess.run([sys.executable, os.path.join(HOME, "book_of_your_year.py"), *w], capture_output=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        done = run("read", EXAMPLE)
        self.assertEqual((done.returncode, json.loads(done.stdout)["years"]["2026"]["photos"], done.stderr), (0, 31, ""))
        self.assertEqual((run("read", self.vault).returncode, run("help").returncode, run("what").returncode), (1, 0, 1))
