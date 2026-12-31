"""Looks at a finished PDF with pypdf, as a second opinion: python3 lab/check_pdf.py BOOK.pdf [WORDS THAT MUST BE IN IT ...]"""
import json
import sys
import unicodedata

from pypdf import PdfReader

reader, seen, fonts, loose = PdfReader(sys.argv[1]), {}, set(), set()
finest, exif, text = 0, 0, []
for page in reader.pages:
    text.append(page.extract_text())
    for font in page["/Resources"].get("/Font", {}).values():
        font = font.get_object()
        name = font.get("/BaseFont", "/Type3")
        fonts.add(name)
        about = font["/DescendantFonts"][0].get_object()["/FontDescriptor"].get_object() if "/DescendantFonts" in font else font.get("/FontDescriptor", {})
        if hasattr(about, "get_object"):
            about = about.get_object()
        if not any(f in about for f in ("/FontFile", "/FontFile2", "/FontFile3")):
            loose.add(name)

    def place(op, args, cm, tm, page=page):
        global finest
        if op == b"Do":
            x = page["/Resources"]["/XObject"][args[0]].get_object()
            if x["/Subtype"] == "/Image" and "/DCTDecode" in str(x.get("/Filter")):
                wide = (cm[0] ** 2 + cm[1] ** 2) ** .5 / 72
                finest = max(finest, x["/Width"] / wide)
                seen[x.indirect_reference.idnum] = x._data
    page.extract_text(visitor_operand_before=place)
for data in seen.values():
    at = 2
    while data[at] == 0xFF and data[at + 1] not in (0xDA, 0xD9):  # these blocks could tell where a photo was taken; 0xE2 only holds the colours
        exif += data[at + 1] == 0xE1 or 0xE3 <= data[at + 1] <= 0xEF or data[at + 1] == 0xFE
        at += 2 + int.from_bytes(data[at + 2:at + 4], "big")


def flat(s):
    return "".join(unicodedata.normalize("NFC", s).split())


whole = "\n".join(text)
print(json.dumps({"pages": len(reader.pages), "sizes": sorted({tuple(round(float(x) / 72 * 25.4, 1) for x in p.mediabox[2:]) for p in reader.pages}), "fonts": sorted(fonts),
                  "loose": sorted(loose), "pictures": len(seen), "exif": exif, "finest": round(finest, 1), "missing": [w for w in sys.argv[2:] if flat(w) not in flat(whole)], "text": whole}, ensure_ascii=False))
