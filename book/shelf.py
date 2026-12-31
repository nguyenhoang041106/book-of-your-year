"""Keeps the choices for each book, outside the vault. A book is one year for one audience."""
import copy
import json
import os
import re

from . import Problem

AUDIENCES = ("me", "family", "anyone")
NEW = {"format": 1, "saves": 0, "year": "", "audience": "", "language": "en", "title": "", "subtitle": "", "name": "", "cover": "", "colour": "green", "size": "A5",
       "bleed": False, "fours": True, "each": 3, "numbers": {}, "items": {}, "photos": {}, "projects": {}, "months": {}, "closing": "", "people": {}, "approved": {}, "out": {}}


class Shelf:
    def __init__(self, folder):
        self.folder = folder

    def path(self, year, audience):
        if not re.fullmatch(r"(19|20)\d\d", year) or audience not in AUDIENCES:
            raise Problem("Choose the year and who will see the book first.")
        return os.path.join(self.folder, f"Book {year} for {audience}.json")

    def all(self):
        found = []
        for name in sorted(os.listdir(self.folder)) if os.path.isdir(self.folder) else ():
            m = re.fullmatch(r"Book (\d{4}) for (me|family|anyone)\.json", name)
            if m:
                found.append({"year": m[1], "audience": m[2]})
        return found

    def open(self, year, audience):
        path = self.path(year, audience)
        for one in (path, path + ".before"):
            try:
                with open(one, encoding="utf-8") as f:
                    book = json.load(f)
                if book["year"] == year and book["audience"] == audience and all(isinstance(book.get(k, v), type(v)) for k, v in NEW.items()):
                    return {**copy.deepcopy(NEW), **book}
            except FileNotFoundError:
                continue
            except (OSError, ValueError, KeyError, TypeError):
                if one == path and os.path.exists(path + ".before"):
                    continue
                raise Problem(f"{os.path.basename(path)} is damaged and is left alone. Move it away to start this book again.") from None
        return None

    def start(self, year, audience, language, other=None):
        """A new book. "other" is the audience of a book of the same year to begin with: its choices and words come along,
        but no agreement and no approval, since those were given for other readers."""
        if self.open(year, audience):
            raise Problem("This book is there already.")
        book = copy.deepcopy(NEW)
        if other:
            book.update(copy.deepcopy(self.open(year, other) or {}))
            for shot in book["photos"].values():
                if shot.get("who") == "agreed":
                    shot.update(who="", names="")
            book.update(people={}, approved={}, out={}, saves=0)
        book.update(year=year, audience=audience, language="vi" if language == "vi" else "en")
        self._write(book)
        return book

    def save(self, book):
        now = self.open(book.get("year", ""), book.get("audience", ""))
        if not now:
            raise Problem("The file with your choices is gone. Go back to the start and open the book again.")
        if now["saves"] != book.get("saves"):
            raise Problem("This book was changed in another window. Load this page again.")
        book = {k: book.get(k, v) for k, v in NEW.items()}
        if any(not isinstance(book[k], type(v)) for k, v in NEW.items()):
            raise Problem("The page sent something that cannot be read.")
        book["saves"] += 1
        self._write(book)
        return book["saves"]

    def _write(self, book):
        path = self.path(book["year"], book["audience"])
        try:
            os.makedirs(self.folder, exist_ok=True)
            with open(path + ".new", "w", encoding="utf-8") as f:
                json.dump(book, f, ensure_ascii=False, indent=1)
                f.flush()
                os.fsync(f.fileno())
            if os.path.exists(path):
                os.replace(path, path + ".before")
            os.replace(path + ".new", path)
        except OSError as e:
            raise Problem(f"Your choices could not be saved: {e.strerror}. The folder is {self.folder}.") from None
