"""Lets Edge or Chrome turn the approved pages into a PDF, and reads the PDF back."""
import os
import re
import shutil
import subprocess
import tempfile
import time
import zlib

from . import Problem

PLACES = (r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe")


def browser():
    """The first of Edge and Chrome that is there. BOOK_BROWSER names another one."""
    given = os.environ.get("BOOK_BROWSER")
    if given:
        return given
    for inside in PLACES:
        for root in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            path = os.path.join(os.environ.get(root, ""), inside)
            if os.environ.get(root) and os.path.isfile(path):
                return path
    for name in ("microsoft-edge", "google-chrome", "chromium", "chromium-browser"):
        if shutil.which(name):
            return shutil.which(name)
    return None


def make(address, target, seconds=600):
    """Prints a page of this program into the file target."""
    program = browser()
    if not program:
        raise Problem("Neither Edge nor Chrome was found.")
    own = tempfile.mkdtemp(prefix="book-browser-")
    part = os.path.join(own, "book.pdf")
    more = os.environ.get("BOOK_BROWSER_MORE", "").split()
    quiet = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
    try:
        run = subprocess.Popen([program, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--disable-component-update", "--disable-background-networking", "--no-proxy-server",
                                f"--user-data-dir={os.path.join(own, 'profile')}", "--no-pdf-header-footer", f"--print-to-pdf={part}", *more, address],
                               stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **quiet)
        end, size = time.monotonic() + seconds, -1
        try:
            while True:  # the file counts, not the program: Edge may hand the work to another process and end at once
                now = os.path.getsize(part) if os.path.exists(part) else -1
                if now > 0 and now == size and _whole(part):
                    break
                if run.poll() is not None and now < 0 and time.monotonic() > end - seconds + 30:
                    raise Problem("The browser ended without making the PDF.")
                if time.monotonic() > end:
                    raise Problem("The browser did not finish the PDF in ten minutes.")
                size = now
                time.sleep(.25)
        finally:
            if run.poll() is None:
                try:
                    run.wait(10)
                except subprocess.TimeoutExpired:
                    run.kill()
                    run.wait()
        shutil.copyfile(part, target)
    except OSError as e:
        raise Problem(f"The PDF could not be made: {e.strerror or e}.") from None
    finally:
        shutil.rmtree(own, ignore_errors=True)


def _whole(path):
    try:
        with open(path, "rb") as f:
            f.seek(max(0, os.path.getsize(path) - 64))
            return b"%%EOF" in f.read()
    except OSError:
        return False


def read(path):
    """What a print shop would look at: pages, size of the paper in mm, fonts, and whether the fonts are inside."""
    with open(path, "rb") as f:
        data = f.read()
    objects = data
    for m in re.finditer(rb"/Type\s*/ObjStm.*?stream\r?\n", data, re.S):  # newer browsers may pack the page list
        try:
            objects += zlib.decompressobj().decompress(data[m.end():])
        except zlib.error:
            continue
    pages = len(re.findall(rb"/Type\s*/Page(?![A-Za-z])", objects))
    boxes = {tuple(round(float(x) / 72 * 25.4, 1) for x in m[1].split()[2:4]) for m in re.finditer(rb"/MediaBox\s*\[([^\]]+)\]", objects)}
    fonts = {m[1].decode("latin-1") for m in re.finditer(rb"/FontName\s*/([^\s/<>\[\]()]+)", objects)}
    drawn = len(re.findall(rb"/Subtype\s*/Type3\b", objects))  # letters as little drawings: what browsers before 2025 did with fonts of a page
    return {"pages": pages, "drawn": drawn, "sizes": sorted(boxes), "fonts": sorted(f.split("+")[-1] for f in fonts), "inside": len(re.findall(rb"/FontFile[23]?\s", objects)) >= len(fonts) > 0,
            "bytes": len(data)}
