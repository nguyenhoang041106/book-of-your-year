"""What a picture file says about itself: its kind and its size, the right way up."""
import os
import struct

TYPES = {"jpeg": "image/jpeg", "png": "image/png", "gif": "image/gif", "webp": "image/webp"}


def look(path):
    """(kind, width, height, stamp). The kind is "" when a browser cannot show the file."""
    stat = os.stat(path)
    stamp = f"{stat.st_size:x}-{int(stat.st_mtime):x}"
    with open(path, "rb") as f:
        head = f.read(32)
        try:
            if head[:2] == b"\xff\xd8":
                kind, size = "jpeg", _jpeg(f)
            elif head[:8] == b"\x89PNG\r\n\x1a\n":
                kind, size = "png", struct.unpack(">II", head[16:24])
            elif head[:6] in (b"GIF87a", b"GIF89a"):
                kind, size = "gif", struct.unpack("<HH", head[6:10])
            elif head[:4] == b"RIFF" and head[8:12] == b"WEBP":
                kind, size = "webp", _webp(head)
            else:
                return "", 0, 0, stamp
        except (struct.error, IndexError):
            return "", 0, 0, stamp
    return (kind, *size, stamp) if size and min(size) > 0 else ("", 0, 0, stamp)


def _webp(head):
    if head[12:16] == b"VP8X":
        return 1 + int.from_bytes(head[24:27], "little"), 1 + int.from_bytes(head[27:30], "little")
    if head[12:16] == b"VP8L":
        bits = int.from_bytes(head[21:25], "little")
        return 1 + (bits & 0x3FFF), 1 + (bits >> 14 & 0x3FFF)
    w, h = struct.unpack("<HH", head[26:30])
    return w & 0x3FFF, h & 0x3FFF


def _jpeg(f):
    f.seek(2)
    turned = False
    while True:
        b = f.read(1)
        while b and b != b"\xff":
            b = f.read(1)
        while b == b"\xff":
            b = f.read(1)
        if not b or b == b"\xda" or b == b"\xd9":
            return None
        mark = b[0]
        if mark == 1 or 0xD0 <= mark <= 0xD8:
            continue
        length = struct.unpack(">H", f.read(2))[0] - 2
        if 0xC0 <= mark <= 0xCF and mark not in (0xC4, 0xC8, 0xCC):
            h, w = struct.unpack(">HH", f.read(5)[1:])
            return (h, w) if turned else (w, h)
        body = f.read(length)
        if mark == 0xE1 and body[:6] == b"Exif\0\0":
            turned = _orientation(body[6:]) >= 5


def _orientation(tiff):
    try:
        order = {b"II": "<", b"MM": ">"}[tiff[:2]]
        at = struct.unpack(order + "I", tiff[4:8])[0]
        for n in range(struct.unpack(order + "H", tiff[at:at + 2])[0]):
            tag, _, _, value = struct.unpack(order + "HHIH", tiff[at + 2 + 12 * n:at + 12 + 12 * n])
            if tag == 0x112:
                return value
    except (KeyError, struct.error):
        pass
    return 1
