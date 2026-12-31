"""The work behind the page: opens the vault, gives the page what one year holds, and makes the PDF. It only reads the vault."""
import json
import os
import re
import secrets
import subprocess
import sys
import threading

from . import Problem, pdf, pictures, projects
from .archive import Archive, find, key
from .shelf import Shelf

ALLOWED = re.compile(r"[A-Za-z0-9-]{1,40}")
MADE = re.compile(r'(<img [^>]*?src=")made:([A-Za-z0-9-]+)"')


class Desk:
    def __init__(self, home):
        self.home = os.path.abspath(home)
        self.books = os.path.join(self.home, "My books")
        self.settings = os.path.join(self.home, "settings.json")
        self.shelf = Shelf(self.books)
        self.archive = self.vault = None
        self.remember = True
        self.projects, self.trouble, self.pictures = [], [], {}
        self.job, self.lock = None, threading.RLock()

    # the vault

    def start(self):
        found = []
        listed = os.path.join(os.environ.get("APPDATA") or os.path.join(os.path.expanduser("~"), ".config"), "obsidian", "obsidian.json")
        try:
            with open(listed, encoding="utf-8") as f:
                found = [v["path"] for v in json.load(f)["vaults"].values() if os.path.isdir(v["path"])]
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            pass
        example = os.path.join(self.home, "examples", "Made-up vault")
        return {"vault": self._settings().get("vault", ""), "found": sorted(found), "example": example if os.path.isdir(example) else "",
                "browser": bool(pdf.browser()), "home": self.home}

    def _settings(self):
        try:
            with open(self.settings, encoding="utf-8-sig") as f:
                settings = json.load(f)
            return settings if isinstance(settings, dict) else {}
        except (OSError, ValueError):
            return {}

    def choose(self):
        """The folder window of Windows. It runs as a program of its own, since a window cannot be opened from here."""
        code = ("import sys,tkinter as t\nfrom tkinter import filedialog as f\nr=t.Tk();r.withdraw();r.attributes('-topmost',True)\n"
                "sys.stdout.buffer.write(f.askdirectory(parent=r,mustexist=True,title='Your vault: the folder that you open in Obsidian').encode())")
        quiet = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
        try:
            done = subprocess.run([sys.executable, "-c", code], capture_output=True, timeout=600, **quiet)
        except (OSError, subprocess.TimeoutExpired):
            done = None
        if done is None or done.returncode:
            raise Problem("The window for choosing a folder did not open. Copy the path from the address bar of the File Explorer and paste it here.")
        return done.stdout.decode()

    def open(self, vault):
        vault = os.path.abspath(vault.strip().strip('"')) if vault.strip() else ""
        if not vault or not os.path.isdir(vault):
            raise Problem("There is no folder with that name. It is the folder that you open in Obsidian.")
        if inside(self.home, vault):
            raise Problem("This program lies in the vault. Move its folder somewhere else first, because it keeps its own files.")
        folder = find(vault)
        if not folder:
            raise Problem("No life archive was found in this folder. The life archive importer makes it. Its folder has a note named Life archive home.")
        with self.lock:
            self.vault, self.archive = vault, Archive(folder)
            self.trouble, self.projects = list(self.archive.trouble), []
            for place in projects.find(vault):
                if inside(place, folder):
                    continue
                more, trouble = projects.read(place, vault)
                self.projects += more
                self.trouble += trouble
            self.pictures = {}
        if self.remember:
            settings = {**self._settings(), "vault": vault}
            try:
                with open(self.settings, "w", encoding="utf-8") as f:
                    json.dump(settings, f, ensure_ascii=False, indent=1)
            except OSError:
                pass  # it only has to be chosen again next time
        return {"vault": vault, "archive": folder, "trouble": self.trouble, "years": self._years(), "books": self.shelf.all(), "projects": len(self.projects)}

    def _years(self):
        a, out = self.archive, {}
        for name, part in (("chats", a.chats), ("photos", a.photos), ("posts", a.posts)):
            for x in part:
                if x["date"]:
                    year = out.setdefault(x["date"][:4], {"chats": 0, "photos": 0, "posts": 0, "projects": 0})
                    year[name] += 1
        for year in out:
            out[year]["projects"] = sum(bool(projects.in_year(p, year)) for p in self.projects)
        return dict(sorted(out.items(), reverse=True))

    # one year

    def year(self, year):
        if not self.archive:
            raise Problem("Choose the vault first.")
        a, out = self.archive, []
        with self.lock:
            for p in self.projects:
                p = projects.in_year(p, year)
                if p:
                    shots = []
                    for path in p["pictures"]:
                        shot = {"id": key("picture", os.path.relpath(path, self.vault)), "path": path, "name": os.path.basename(path), "date": "", "time": "", "how": "project", "with": "", "caption": "", "why": ""}
                        self.pictures[shot["id"]] = a.measure(shot)
                        shots.append(shown(shot))
                    out.append({**p, "pictures": shots})
            photos = [a.measure(p) for p in a.photos if p["date"][:4] == year or not p["date"]]
        return {"year": year, "chats": [c for c in a.chats if c["date"].startswith(year)], "posts": [p for p in a.posts if p["date"].startswith(year)],
                "photos": [shown(p) for p in photos], "own": [o for o in a.own if o["month"].startswith(year)], "projects": out, "names": a.names,
                "talks": {m: n for m, n in a.talks.items() if m.startswith(year)}, "videos": a.videos.get(year, 0)}

    def picture(self, name):
        """The path and the kind of a picture that the archive or a project note names. Nothing else can be asked for."""
        shot = (self.archive.shots.get(name) if self.archive else None) or self.pictures.get(name)
        if not shot or not self.archive.measure(shot)["kind"]:
            return None, None
        return shot["path"], pictures.TYPES[shot["kind"]]

    # the PDF

    def begin(self, book, pages, title):
        """The page sends every approved page as it stands, so the PDF shows exactly what was approved."""
        if not isinstance(pages, list) or not pages or not all(isinstance(p, str) for p in pages):
            raise Problem("No page is approved yet.")
        path = self.shelf.path(book["year"], book["audience"])
        self.job = {"key": secrets.token_hex(8), "pages": pages, "book": book, "title": str(title), "pictures": {}, "name": os.path.basename(path)[:-5]}
        return self.job["key"]

    def add(self, name, data):
        if not self.job or not ALLOWED.fullmatch(name) or data[:2] != b"\xff\xd8":
            raise Problem("A picture could not be prepared for the PDF.")
        self.job["pictures"][name] = data

    def print(self, address, left_out):
        job = self.job
        if not job:
            raise Problem("Start with the button Make the PDF.")
        for page in job["pages"]:
            wanted = [m[2] for m in MADE.finditer(page)]
            if len(wanted) != page.count("<img ") or not job["pictures"].keys() >= set(wanted):
                raise Problem("A picture is missing on one of the pages, so no PDF was made. Load the page again and press Make the PDF once more.")
        n = 1
        while any(os.path.exists(os.path.join(self.books, f"{job['name']}, print {n}{end}")) for end in (".pdf", ", what was left out.txt")):
            n += 1
        target = os.path.join(self.books, f"{job['name']}, print {n}.pdf")
        pdf.make(address, target)
        said = pdf.read(target)
        said["file"], said["wrong"] = target, wrong(said, job)
        with open(target[:-4] + ", what was left out.txt", "w", encoding="utf-8-sig", newline="\r\n") as f:
            f.write(str(left_out))
        return said

    def show(self, path, folder=False):
        path = os.path.abspath(path)
        if not inside(path, self.books) or not os.path.exists(path):
            raise Problem("That file is no longer there.")
        if os.name == "nt":
            if folder:
                subprocess.Popen(["explorer", "/select,", path])
            else:
                os.startfile(path)
        else:
            subprocess.Popen(["xdg-open", os.path.dirname(path) if folder else path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def wrong(said, job):
    """What a look at the finished PDF shows to be wrong, in words."""
    out = []
    if said["pages"] != len(job["pages"]):
        out.append(f"It has {said['pages']} pages in place of {len(job['pages'])}.")
    want = paper(job["book"])
    if any(abs(a - b) > .6 for size in said["sizes"] for a, b in zip(size, want)) or not said["sizes"]:
        out.append(f"The paper is not {want[0]} x {want[1]} mm.")
    if said["drawn"]:
        out.append("This version of the browser put the letters in as drawings. They print, but a bit less sharp, and some print shops refuse them. Update Edge or Chrome and make the PDF again.")
    elif not said["inside"]:
        out.append("Not every font is inside the file.")
    elif not any("Literata" in f for f in said["fonts"]):
        out.append("The font of the book is missing.")
    return out


def paper(book):
    w, h = {"A5": (148, 210), "A4": (210, 297), "square": (210, 210)}[book["size"]]
    more = 6 if book["bleed"] else 0
    return w + more, h + more


def shown(shot):
    return {k: shot[k] for k in ("id", "date", "time", "name", "caption", "how", "with", "why", "kind", "w", "h", "stamp")}


def inside(path, folder):
    path, folder = (os.path.normcase(os.path.realpath(p)) for p in (path, folder))
    return path == folder or path.startswith(folder.rstrip(os.sep) + os.sep)
