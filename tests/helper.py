import os
import shutil
import tempfile
import unittest

HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXAMPLE = os.path.join(HOME, "examples", "Made-up vault")


class WithFolder(unittest.TestCase):
    """An empty folder for each test, with a small vault in it when one is written."""

    def setUp(self):
        self.top = os.path.realpath(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.top, True)
        self.vault = os.path.join(self.top, "Vault của tôi")
        self.home = os.path.join(self.top, "program")
        os.makedirs(self.vault)
        os.makedirs(self.home)

    def write(self, place, text):
        path = os.path.join(self.vault, *place.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(text if isinstance(text, bytes) else text.encode())
        return path

    def note(self, place, kind, text, below=""):
        return self.write("Life archive/" + place, f"---\ntags: [life-archive]\nkind: {kind}\n---\n{text}\n\n%% life-archive x 1. Write your own notes below it. %%\n{below}")

    def everything(self):
        found = {}
        for folder, _, names in os.walk(self.vault):
            for name in names:
                path = os.path.join(folder, name)
                with open(path, "rb") as f:
                    found[os.path.relpath(path, self.vault)] = (f.read(), os.stat(path).st_mtime_ns)
        return found


def jpeg(w, h, turned=0):
    """The beginning of a JPEG, which is all that the program reads itself."""
    out = b"\xff\xd8"
    if turned:
        body = b"Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0" + bytes([turned, 0, 0, 0]) + b"\0\0\0\0"
        out += b"\xff\xe1" + (len(body) + 2).to_bytes(2, "big") + body
    return out + b"\xff\xdb\0\x04\0\0\xff\xc0\0\x0b\x08" + h.to_bytes(2, "big") + w.to_bytes(2, "big") + b"\x01\x01\x11\0\xff\xda"
