"""Starts the program: the page in the browser, or "read" for a look without it."""
import json
import os
import subprocess
import sys
import threading
import webbrowser

from . import VERSION, Problem, pdf
from .desk import Desk
from .server import Server

HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HELP = """Without anything: opens the page in the browser.
  read VAULT    reads the vault and says what is in it. It changes nothing."""


def main(words):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    if words[:1] == ["read"] and len(words) == 2:
        return look(words[1])
    if words:
        print(HELP)
        return 0 if words[0] in ("help", "-h", "--help") else 1
    return serve()


def look(vault):
    desk = Desk(HOME)
    desk.remember = False
    try:
        found = desk.open(vault)
        for year in found["years"]:
            desk.year(year)
    except Problem as e:
        print(e)
        return 1
    print(json.dumps(found, ensure_ascii=False, indent=1))
    return 0


def serve(home=HOME, port=0, show=True):
    server = Server(Desk(home), port)
    ended = threading.Event()
    server.stop = ended.set
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"Book of your year {VERSION}\n\nThe page opens in the browser. If it does not, open this address:\n{server.address}\n\nTo end: the button Stop on the page, or the red Stop sign in Thonny.")
    if show:
        open_page(server.address)
    try:
        while not ended.wait(1):
            pass
        ended.wait(.3)
    except KeyboardInterrupt:
        pass
    server.shutdown()
    server.server_close()
    print("Stopped.")
    return 0


def open_page(address):
    """In Edge or Chrome when there, because the same browser makes the PDF and breaks the lines in the same places."""
    program = pdf.browser()
    if program:
        try:
            subprocess.Popen([program, address], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return
        except OSError:
            pass
    webbrowser.open(address)
