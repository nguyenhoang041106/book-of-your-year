"""Reads the project notes of the vault: what each project is, and what happened in it on which day."""
import datetime
import os
import re

from . import notes
from .archive import key

DATED = re.compile(r"^\s*[-*+] (?:\[.\] )?((?:19|20)\d\d-\d\d-\d\d)\s*[:.,·–—-]?\s*(.+)$", re.M)
DONE = re.compile(r"^\s*[-*+] \[[xX]\] (.+?)\s*✅\s*((?:19|20)\d\d-\d\d-\d\d)", re.M)
SHOWN = re.compile(r"!\[\[([^\]|#]+\.(?:jpe?g|png|webp|gif))(?:\|[^\]]*)?\]\]|!\[[^\]]*\]\(<?([^)>]+\.(?:jpe?g|png|webp|gif))>?\)", re.I)


def find(vault):
    """Folders of the vault that hold project notes, the fullest first."""
    found = {}
    for folder, below, names in os.walk(vault):
        below[:] = sorted(d for d in below if not d.startswith("."))
        n = 0
        for name in names:
            if name.lower().endswith(".md"):
                try:
                    with open(os.path.join(folder, name), "rb") as f:
                        n += is_project(notes.parts(f.read(1500).decode("utf-8-sig", "replace").replace("\r\n", "\n"))[0])
                except OSError:
                    continue
        if n:
            found[folder] = n
    return sorted(found, key=lambda f: (-found[f], f))


def is_project(props):
    return bool(re.search(r"(?:^|[\[\s,\"'])#?projects?(?:$|[\]\s,\"'])", props.get("tags", "")) or props.get("type") == "project")


def read(folder, vault):
    out, trouble, files = [], [], None
    for name in sorted(os.listdir(folder)):
        path = os.path.join(folder, name)
        if not name.lower().endswith(".md") or not os.path.isfile(path):
            continue
        try:
            text = notes.read(path)
        except OSError as e:
            trouble.append(f"{name} could not be read: {e.strerror}.")
            continue
        props, text, _ = notes.parts(text)
        if not is_project(props):
            continue
        head = re.search(r"^# (.+)$", text, re.M)
        code_free = re.sub(r"^```.*?^```", "", text, flags=re.S | re.M)
        lines = {}
        for day, said in [(m[1], m[2]) for m in DATED.finditer(code_free)] + [(m[2], m[1]) for m in DONE.finditer(code_free)]:
            said = notes.words(re.sub(r"\s*✅.*$", "", said)).strip()
            if said and _day(day):
                lines[key("line", os.path.relpath(path, vault), day, said)] = {"date": day, "text": said}
        shots = []
        for m in SHOWN.finditer(code_free):
            if files is None:
                files = _files(vault)
            want = (m[1] or m[2]).replace("%20", " ").split("/")[-1]
            if want in files and files[want] not in shots:
                shots.append(files[want])
        out.append({"id": key("project", os.path.relpath(path, vault)), "name": notes.words(head[1]) if head else name[:-3], "status": props.get("status", ""),
                    "created": _day(props.get("created")), "updated": _day(props.get("updated")), "about": _about(code_free),
                    "lines": [{"id": k, **v} for k, v in sorted(lines.items(), key=lambda x: x[1]["date"])], "pictures": shots})
    return out, trouble


def _files(vault):
    out = {}
    for folder, below, names in os.walk(vault):
        below[:] = sorted(d for d in below if not d.startswith("."))
        for name in names:
            out.setdefault(name, os.path.join(folder, name))
    return out


def _day(value):
    m = notes.DAY.match(value or "")
    try:
        return datetime.date.fromisoformat(m[0]).isoformat() if m else ""
    except ValueError:
        return ""


def _about(text):
    """The first plain paragraph, which mostly says what the project is or where it stands."""
    text = re.sub(r"^# .+$", "", text, count=1, flags=re.M)
    for block in re.split(r"\n[ \t]*\n", text):
        block = block.strip()
        if block and not re.match(r"[#>|\-*+!`]|\d+[.)] |Updated:|Related:|Liên quan:", block):
            said = " ".join(notes.words(block).split())
            if len(said) > 20:
                return said
    return ""


def in_year(project, year):
    """The project with only the lines of this year, or None if nothing in it is from then."""
    lines = [x for x in project["lines"] if x["date"].startswith(year)]
    if lines or project["created"].startswith(year) or project["updated"].startswith(year):
        return {**project, "lines": lines}
    return None
