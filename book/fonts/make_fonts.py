"""Makes the still fonts of the book from the variable Literata: python static.py FOLDER_WITH_LITERATA OUT"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
src, out = sys.argv[1:3]
for name, file, style, opsz, wght in (("Literata-Regular", "Literata.ttf", "Regular", 11, 400), ("Literata-SemiBold", "Literata.ttf", "SemiBold", 11, 600),
                                      ("Literata-Italic", "Literata-Italic.ttf", "Italic", 11, 400), ("Literata-Display", "Literata.ttf", "Display", 48, 500)):
    f = instancer.instantiateVariableFont(TTFont(os.path.join(src, file)), {"opsz": opsz, "wght": wght})
    for n, text in ((1, "Literata " + style), (2, "Regular"), (3, name), (4, "Literata " + style), (6, name), (16, "Literata"), (17, style)):
        f["name"].setName(text, n, 3, 1, 0x409)
    if "STAT" in f: del f["STAT"]
    o = subset.Options(); o.layout_features = ["*"]; o.name_IDs = ["*"]; o.notdef_outline = True; o.hinting = False
    s = subset.Subsetter(o)
    s.populate(unicodes=[*range(0x20, 0x250), *range(0x2B0, 0x400), *range(0x1E00, 0x1F00), *range(0x2000, 0x2300)])
    s.subset(f); f.save(os.path.join(out, name + ".ttf"))
    print(name, os.path.getsize(os.path.join(out, name + ".ttf")), all(ord(c) in f.getBestCmap() for c in "ẤấẦầẨẩẪẫẬậĂăẮắẰằẲẳẴẵẶặĐđƯưỨứỪừỬửỮữỰựƠơỚớỜờỞởỠỡỢợỲỳỶỷỸỹỴỵΩμ°±×→"))
