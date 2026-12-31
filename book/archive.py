"""Reads what the life archive importer wrote: months, topics, posts, people and the lists of photos."""
import hashlib
import os
import re
from urllib.parse import unquote

from . import Problem, notes, pictures

HOME = re.compile(r"^kind:[ \t]*[\"']?home[\"']?[ \t]*$", re.M)
CHAT = re.compile(r"^- (\d\d:\d\d) (.+?) · (Claude|ChatGPT) · (\d+) messages?(, below|\.|$)(.*)$", re.M)
SHORT = re.compile(r"^### (\d{4}-\d\d-\d\d) (\d\d:\d\d) (.+) · (?:Claude|ChatGPT)$", re.M)
TOPIC = re.compile(r"^- (\d{4}-\d\d-\d\d) (.+) · (?:Claude|ChatGPT)$", re.M)
SHOT = re.compile(r"^- (?:(\d\d:\d\d) )?(.+)$")
SAID = re.compile(r"^(\d\d:\d\d) \*\*You:\*\* ")
VIDEO = (".mp4", ".mov", ".avi", ".mkv", ".3gp", ".webm", ".m4v", ".wmv", ".mts")


def key(*parts):
    return hashlib.sha1("\0".join(parts).encode()).hexdigest()[:12]


def find(vault):
    """The archive folder in a vault, or the folder itself."""
    if not os.path.isdir(vault):
        raise Problem(f"There is no folder {vault}.")
    for folder, below, names in os.walk(vault):
        depth = os.path.relpath(folder, vault).count(os.sep) + (folder != vault)
        below[:] = [] if depth > 3 else sorted(d for d in below if not d.startswith("."))
        for name in sorted(names):
            if name.lower().endswith(" home.md"):
                try:
                    with open(os.path.join(folder, name), "rb") as f:
                        head = f.read(600).decode("utf-8", "replace").replace("\r", "")
                except OSError:
                    continue
                if "life-archive" in head and HOME.search(head):
                    return folder
    return None


class Archive:
    def __init__(self, folder):
        self.folder, self.trouble = folder, []
        self.chats, self.posts, self.photos, self.own = [], [], [], []
        self.names, self.talks, self.videos = {}, {}, {}
        topics, files, seen, walls = {}, {}, [], set()
        for here, below, names in os.walk(folder):
            below[:] = sorted(d for d in below if not d.startswith("."))
            for name in sorted(names):
                path = os.path.join(here, name)
                files.setdefault(name, path)
                if name.lower().endswith(".md"):
                    seen.append(path)
        self.files = files
        for path in seen:
            place = os.path.relpath(path, folder).replace(os.sep, "/")
            if "/Messages/" in "/" + place:
                continue  # other people's words: the book has no use for them, so they are not even opened
            try:
                props, text, own = notes.parts(notes.read(path))
            except OSError as e:
                self.trouble.append(f"{place} could not be read: {e.strerror}.")
                continue
            kind = props.get("kind", "")
            if kind == "month":
                self._month(text, own)
            elif kind == "topic":
                name = self._title(text, path).removeprefix("Archive topic ")
                for m in TOPIC.finditer(text):
                    title = re.sub(r", in \[\[[^\]]*\]\]$", "", m[2])
                    topics.setdefault((m[1], notes.words(title)), set()).add(name)
            elif kind == "photos":
                self._photos(text, own)
            elif kind == "posts":
                walls.add(self._title(text, path))
                self._posts(text)
            elif kind in ("person", "group"):
                self._name(text, path, kind)
            elif kind == "private month":
                self._talks(text, own)
            elif kind == "chat" and own:
                self._own(props.get("started", "")[:7], own, "chat", self._title(text, path))
        self.talks = {month: sum(n for name, n in talks if name not in walls) for month, talks in self.talks.items()}
        for c in self.chats:
            c["topics"] = sorted(topics.get((c["date"], c["title"]), ()))
        for part in (self.chats, self.posts, self.photos):
            part.sort(key=lambda x: (x["date"], x["time"]))
            ids = {}
            for x in part:  # two that look the same are still two
                n = ids[x["id"]] = ids.get(x["id"], 0) + 1
                x["id"] += f"-{n}" if n > 1 else ""
        self.shots = {p["id"]: p for p in self.photos}

    @staticmethod
    def _title(text, path):
        m = re.search(r"^# (.+)$", text, re.M)
        return notes.words(m[1]) if m else os.path.basename(path)[:-3]

    def _own(self, month, text, where, title=""):
        said = notes.own(text)
        if said and re.fullmatch(r"\d{4}-\d\d", month):
            self.own.append({"month": month, "where": where, "title": title, "text": said})

    def _month(self, text, own):
        text, _, below = text.partition("\n## Short chats")
        heads = list(SHORT.finditer(below))
        first = {}
        for m, after in zip(heads, [*heads[1:], None]):
            said = re.search(r"\*\*You:\*\*[ \t]*(.+)", below[m.end():after.start() if after else len(below)])
            first[m[1], m[2], notes.words(m[3])] = notes.words(said[1])[:300] if said else ""
        text, _, _ = text.partition("\n## Went on this month")
        month = ""
        for block in re.split(r"^## (?=\d{4}-\d\d-\d\d\s*$)", text, flags=re.M)[1:]:
            day = block[:10]
            month = day[:7]
            for m in CHAT.finditer(block):
                title = notes.words(m[2])
                self.chats.append({"id": key("chat", day, m[1], title), "date": day, "time": m[1], "title": title, "from": m[3],
                                   "messages": int(m[4]), "opening": notes.words(m[6]) or first.get((day, m[1], title), "")})
        self._own(month, own, "month")

    def _posts(self, text):
        day = ""
        for block in re.split(r"\n[ \t]*\n(?=#### \d{4}-|\d\d:\d\d \*\*)", text):
            head = re.match(r"#### (\d{4}-\d\d-\d\d)\s*", block)
            if head:
                day, block = head[1], block[head.end():]
            for part in re.split(r"\n+(?=\d\d:\d\d \*\*)", block):
                m = SAID.match(part)
                if m and day:
                    said = re.split(r"\n#{2,4} |\nSource: |\n\n\(👍|\n\nAttached:", part[m.end():])[0]
                    said = notes.words(re.sub(r"\s*\(photos? [^()]*\)", "", said))
                    if said:
                        self.posts.append({"id": key("post", day, m[1], said[:80]), "date": day, "time": m[1], "text": said})

    def _name(self, text, path, kind):
        name = self._title(text, path)
        self.names[name] = kind
        m = re.search(r"^Members: (.+)$", text, re.M)
        for one in notes.words(m[1]).split(", ") if m else ():
            one = re.sub(r" and \d+ (more|others)$", "", one).strip()
            if one:
                self.names.setdefault(one, "person")

    def _talks(self, text, own):
        m = re.search(r"^# .*?(\d{4}-\d\d)", text, re.M)
        if m:
            self.talks[m[1]] = [(notes.words(x[1]), int(x[2])) for x in re.finditer(r"^- (\[\[.+?\]\]) · (\d+) messages?$", text, re.M)]
            self._own(m[1], own, "private month")

    def _photos(self, text, own):
        m = re.search(r"^# .*?(\d{4}-\d\d)", text, re.M)
        month, day = m[1] if m else "", ""
        self._own(month, own, "photos")
        lines = text.split("\n")
        for n, line in enumerate(lines):
            if re.match(r"## \d{4}-\d\d-\d\d\s*$", line):
                day = line[3:13]
                continue
            m = SHOT.match(line)
            if not m:
                continue
            name, *about = re.split(r" · ", m[2])
            shown = re.match(r"\s+!\[\[([^\]|]+)", lines[n + 1]) if n + 1 < len(lines) else None
            shot = {"date": day, "time": m[1] or "", "how": "", "with": "", "caption": ""}
            said = []
            for x in about:
                sent = re.match(r"(sent|posted), with (.+)$", x)
                if sent:
                    shot["how"], shot["with"] = sent[1], notes.words(sent[2])
                elif x in ("sent", "posted"):
                    shot["how"] = x
                elif not re.match(r"\d+ exact cop(y|ies): ", x):
                    said.append(notes.words(x))
            shot["caption"] = " · ".join(said)
            path, why = None, ""
            link = re.match(r"\[((?:\\.|[^\]\\])*)\]\(<?file:(//.+?)>?\)", name)
            if shown:
                path = self.files.get(shown[1].strip())
                why = "" if path else "The copy in the archive is gone."
            elif link:
                path = _local(link[2])
            elif copy := re.match(r"\[\[([^\]|]+)", name):
                path = self.files.get(copy[1].strip())
            else:
                why = "It is inside a ZIP. Let the importer copy the photos into the archive." if " in " in name else "The archive does not say where it is."
            shot["name"] = notes.words(link[1] if link else name)
            if shot["name"].lower().split(" in ")[0].endswith(VIDEO):
                self.videos[day[:4]] = self.videos.get(day[:4], 0) + 1
                continue
            shot["id"] = key("photo", day, shot["time"], shot["name"], shot["with"])
            shot["path"], shot["why"] = path, why
            self.photos.append(shot)

    def measure(self, shot):
        """Adds the size of the picture. Done only for the photos of one year, since it opens every file."""
        if "w" in shot:
            return shot
        shot.update(kind="", w=0, h=0, stamp="")
        if shot["path"]:
            try:
                shot["kind"], shot["w"], shot["h"], shot["stamp"] = pictures.look(shot["path"])
                if not shot["kind"]:
                    shot["why"] = "The browser cannot show this kind of picture. Save it as JPG first."
            except FileNotFoundError:
                shot["why"] = "The file is no longer where the archive says."
            except OSError as e:
                shot["why"] = f"The file cannot be opened: {e.strerror}."
        return shot


def _local(address, windows=os.name == "nt"):
    """The path in a link: ///C:/Users/... or //server/folder/... on Windows, ///home/... elsewhere."""
    path = unquote(address)
    if not windows:
        return path[2:]
    return (path[3:] if path.startswith("///") else path).replace("/", "\\")
