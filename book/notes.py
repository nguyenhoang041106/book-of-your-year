"""Reads Markdown notes. Nothing in this program writes into a vault."""
import re
import unicodedata

FRONT = re.compile(r"\A---[ \t]*\n(.*?)\n(?:---|\.\.\.)[ \t]*(?:\n|\Z)", re.S)
MARK = re.compile(r"^%% life-archive .*? %%[ \t]*$", re.M)
LINK = re.compile(r"!?\[\[([^\[\]|#]*)(?:#[^\[\]|]*)?(?:\|([^\[\]]*))?\]\]")
WEB = re.compile(r"!?\[((?:\\.|[^\[\]\\])*)\]\((?:\\.|[^()\\]|\([^()]*\))*\)")
ESCAPED = re.compile(r"\\([!-/:-@\[-`{-~])")
DAY = re.compile(r"(?:19|20)\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])")


def read(path):
    """The text of a note with plain line ends and composed letters."""
    with open(path, "rb") as f:
        data = f.read()
    code = "utf-16" if data[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig"
    return unicodedata.normalize("NFC", data.decode(code, "replace")).replace("\r\n", "\n").replace("\r", "\n")


def parts(text):
    """Properties, the text the importer wrote, and what the person wrote below its last line."""
    front, props = FRONT.match(text), {}
    if front:
        for line in front[1].split("\n"):
            name, colon, value = line.partition(":")
            if colon and name.strip() and not name[0].isspace():
                props[name.strip().lower()] = value.strip().strip("\"'")
        text = text[front.end():]
    marks = list(MARK.finditer(text))
    if not marks:
        return props, text, ""
    return props, text[:marks[-1].start()], text[marks[-1].end():].strip()


def words(text):
    """Text as a reader sees it, without the signs of Markdown."""
    text = LINK.sub(lambda m: "" if m[0][0] == "!" else (m[2] or m[1]).strip(), text)
    text = WEB.sub(lambda m: "" if m[0][0] == "!" else m[1], text)
    text = re.sub(r"%%.*?%%|<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"(?<![\\*])(\*\*|==|~~)(?=\S)(.+?)(?<=\S)\1", r"\2", text)
    text = re.sub(r"(?<![\\\w*])\*(?=\S)([^*\n]+?)(?<=\S)\*(?![\w*])", r"\1", text)
    text = re.sub(r"(?<![\\`])`([^`\n]+)`", r"\1", text)
    text = re.sub(r"[ \t]\^[\w-]+[ \t]*$", "", text, flags=re.M)
    return ESCAPED.sub(r"\1", text).strip()


def own(text):
    """What somebody wrote by hand, as paragraphs."""
    out = []
    for block in re.split(r"\n[ \t]*\n", re.sub(r"^```.*?^```", "", text, flags=re.S | re.M)):
        lines = [re.sub(r"^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[.\]\s+)?)", "", line).strip() for line in block.split("\n")]
        said = words("\n".join(line for line in lines if line))
        if said:
            out.append(said)
    return "\n\n".join(out)
