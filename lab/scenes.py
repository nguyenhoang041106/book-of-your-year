"""Draws made-up photos: no real place, no real person. Needs Pillow."""
import io
import math
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter

BIG = (2400, 1600)


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(a, b))


def sky(size, *colours):
    w, h = size
    strip = Image.new("RGB", (1, 256))
    for y in range(256):
        t = y / 255 * (len(colours) - 1)
        n = min(int(t), len(colours) - 2)
        strip.putpixel((0, y), mix(colours[n], colours[n + 1], t - n))
    return strip.resize(size, Image.BICUBIC)


def glow(im, x, y, r, colour, soft=1.0):
    light = Image.new("RGB", im.size)
    ImageDraw.Draw(light).ellipse([x - r, y - r, x + r, y + r], colour)
    return ImageChops.screen(im, light.filter(ImageFilter.GaussianBlur(r * soft)))


def ridge(r, w, base, rough, step=40):
    phase, out = [r.random() * 9 for _ in range(4)], []
    for x in range(0, w + step, step):
        t = x / w
        out.append((x, base + rough * (math.sin(t * 5 + phase[0]) + .5 * math.sin(t * 11 + phase[1]) + .22 * math.sin(t * 27 + phase[2]) + .1 * math.sin(t * 61 + phase[3])) / 1.8))
    return out


def land(d, line, size, colour):
    d.polygon([*line, (size[0], size[1]), (0, size[1])], colour)


def mountains(r, size, night=False):
    w, h = size
    im = sky(size, *r.choice([((58, 84, 130), (236, 170, 130), (252, 226, 180)), ((96, 156, 206), (200, 226, 236), (244, 240, 224)), ((70, 60, 110), (220, 120, 110), (250, 200, 140))]))
    im = glow(im, r.randrange(w // 4, 3 * w // 4), int(h * .42), h // 14, (255, 226, 170), 1.2)
    far, near = (150, 160, 178), r.choice([(24, 48, 46), (34, 44, 64), (44, 52, 34)])
    for n in range(5):
        layer = Image.new("RGB", size)
        mask = Image.new("L", size)
        land(ImageDraw.Draw(mask), ridge(r, w, h * (.48 + .1 * n), h * .09), size, 255)
        layer.paste(mix(far, near, n / 4), [0, 0, w, h])
        im.paste(layer, mask=mask.filter(ImageFilter.GaussianBlur(max(0, 3 - n))))
    return im


def sea(r, size):
    w, h = size
    im = sky(size, (120, 180, 220), (214, 234, 240), (250, 236, 210))
    d = ImageDraw.Draw(im)
    at = int(h * .55)
    im.paste(sky((w, h - at), (70, 140, 168), (32, 92, 124), (24, 74, 100)), (0, at))
    for _ in range(900):
        y = at + int((h - at) * r.random() ** 1.5)
        long = 10 + (y - at) // 5
        x = r.randrange(w)
        d.line([x, y, x + long, y], mix((150, 200, 214), (60, 128, 154), r.random()), 2)
    d.polygon([(0, h), (0, int(h * .9)), (w * .4, int(h * .84)), (w * .8, int(h * .95)), (w, int(h * .93)), (w, h)], (226, 204, 164))
    x, y = int(w * .68), at + 40
    d.polygon([(x - 90, y), (x + 100, y), (x + 70, y + 36), (x - 66, y + 36)], (110, 60, 44))
    d.polygon([(x, y - 170), (x + 84, y - 14), (x, y - 14)], (246, 240, 226))
    d.polygon([(x - 8, y - 140), (x - 60, y - 14), (x - 8, y - 14)], (232, 222, 204))
    return im


def lake(r, size):
    w, h = size
    half = mountains(r, (w, h // 2 + 100)).crop((0, 100, w, h // 2 + 100))
    im = Image.new("RGB", size)
    im.paste(half, (0, 0))
    im.paste(Image.blend(half.transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(9)), Image.new("RGB", half.size, (40, 70, 90)), .25), (0, h // 2))
    d = ImageDraw.Draw(im)
    for _ in range(240):
        y = h // 2 + int((h // 2) * r.random() ** 1.7)
        x = r.randrange(w)
        d.line([x, y, x + 30 + (y - h // 2) // 3, y], (190, 206, 214), 2)
    return im


def city(r, size):
    w, h = size
    im = sky(size, (14, 18, 44), (50, 40, 84), (160, 90, 90))
    d = ImageDraw.Draw(im)
    for layer in range(3):
        x = -40
        while x < w:
            wide, high = r.randrange(120, 260), int(h * r.uniform(.2, .55) * (1 - .15 * layer))
            tone = mix((60, 54, 92), (14, 14, 26), layer / 2)
            d.rectangle([x, h - high, x + wide, h], tone)
            for yy in range(h - high + 24, h - 30, 44):
                for xx in range(x + 16, x + wide - 26, 38):
                    if r.random() < .34:
                        d.rectangle([xx, yy, xx + 16, yy + 22], r.choice([(255, 214, 140), (255, 236, 190), (180, 210, 240)]))
            x += wide + r.randrange(0, 26)
    blur = im.filter(ImageFilter.GaussianBlur(5))
    for _ in range(46):
        blur = glow(blur, r.randrange(w), int(h * r.uniform(.66, .98)), r.randrange(14, 46), r.choice([(150, 80, 30), (150, 120, 60), (50, 90, 130), (140, 40, 50)]), .28)
    return blur


def board(r, size):
    """A circuit board with parts on it."""
    w, h = size
    im = Image.new("RGB", size, r.choice([(18, 84, 62), (22, 58, 104), (30, 30, 36)]))
    d = ImageDraw.Draw(im)
    trace = mix(im.getpixel((0, 0)), (255, 255, 255), .16)
    for _ in range(90):
        x, y = r.randrange(0, w, 40), r.randrange(0, h, 40)
        a, b = r.choice([-1, 1]) * r.randrange(80, 500, 40), r.choice([-1, 1]) * r.randrange(40, 200, 40)
        d.line([(x, y), (x + a, y), (x + a + abs(b) * (1 if a > 0 else -1), y + b)], trace, 9, "curve")
        d.ellipse([x - 13, y - 13, x + 13, y + 13], (206, 176, 110))
        d.ellipse([x - 5, y - 5, x + 5, y + 5], (24, 24, 24))
    shade = Image.new("L", size)
    s, chips = ImageDraw.Draw(shade), []
    for _ in range(9):
        a, b = r.choice([(420, 420), (300, 160), (160, 90), (220, 220), (520, 260)])
        x, y = r.randrange(60, w - a - 60), r.randrange(60, h - b - 60)
        if all(x > c[2] + 60 or x + a < c[0] - 60 or y > c[3] + 60 or y + b < c[1] - 60 for c in chips):
            chips.append((x, y, x + a, y + b))
            s.rectangle([x + 16, y + 22, x + a + 20, y + b + 26], 150)
    im.paste((0, 0, 0), mask=shade.filter(ImageFilter.GaussianBlur(14)))
    for x, y, a, b in chips:
        for n in range(x + 14, a - 14, 34):
            d.rectangle([n, y - 18, n + 16, b + 18], (196, 198, 202))
        d.rectangle([x, y, a, b], (36, 37, 41))
        d.rectangle([x + 6, y + 6, a - 6, y + 12], (62, 64, 70))
        d.ellipse([x + 20, b - 40, x + 40, b - 20], (70, 72, 78))
    im = glow(im, int(w * .75), int(h * .3), 24, (255, 60, 40), 1.6)
    return glow(im, 0, 0, h // 2, (60, 60, 50), 1)


def track(r, size):
    """A small robot on a black line."""
    w, h = size
    im = sky(size, (226, 220, 208), (238, 234, 224), (214, 206, 190))
    d = ImageDraw.Draw(im)
    line = [(x, h * .62 + h * .16 * math.sin(x / w * 6 + r.random() * .1)) for x in range(-40, w + 60, 24)]
    d.line(line, (30, 30, 32), 62, "curve")
    x, y = int(w * .52), int(h * .62 + h * .16 * math.sin(.52 * 6))
    shade = Image.new("L", size)
    ImageDraw.Draw(shade).ellipse([x - 330, y - 60, x + 350, y + 220], 130)
    im.paste((60, 50, 40), mask=shade.filter(ImageFilter.GaussianBlur(40)))
    body = r.choice([(200, 70, 50), (40, 110, 160), (232, 170, 50)])
    for a in (-250, 130):
        d.rounded_rectangle([x + a, y + 10, x + a + 130, y + 150], 40, (34, 34, 36))
        d.ellipse([x + a + 30, y + 48, x + a + 98, y + 116], (170, 172, 176))
    d.rounded_rectangle([x - 290, y - 90, x + 290, y + 70], 30, body)
    d.rounded_rectangle([x - 290, y - 90, x + 290, y - 60], 16, mix(body, (255, 255, 255), .3))
    d.rectangle([x - 180, y - 190, x + 120, y - 90], (24, 92, 70))
    for n in range(6):
        d.rectangle([x - 160 + n * 46, y - 222, x - 134 + n * 46, y - 188], (40, 40, 44))
    for a in (190, 250):
        d.ellipse([x + a - 28, y - 60, x + a + 28, y - 4], (236, 238, 240))
        d.ellipse([x + a - 14, y - 46, x + a + 14, y - 18], (30, 30, 34))
    return im


def cup(r, size):
    w, h = size
    im = sky(size, (104, 70, 48), (140, 98, 66), (92, 60, 42))
    d = ImageDraw.Draw(im)
    for _ in range(170):
        y, x = r.randrange(h), r.randrange(w)
        d.line([x, y, x + r.randrange(200, 900), y + r.randrange(-6, 6)], mix((92, 60, 42), (160, 116, 80), r.random()), 3)
    im = im.filter(ImageFilter.GaussianBlur(2))
    x, y, a = int(w * .46), int(h * .52), int(h * .27)
    shade = Image.new("L", size)
    ImageDraw.Draw(shade).ellipse([x - a * 1.4, y - a * 1.1, x + a * 1.8, y + a * 1.7], 150)
    im.paste((20, 10, 6), mask=shade.filter(ImageFilter.GaussianBlur(60)))
    d = ImageDraw.Draw(im)
    for q, c in ((1.5, (238, 232, 222)), (1.36, (226, 218, 206)), (1.0, (250, 247, 240)), (.88, (76, 44, 28)), (.8, (110, 68, 42))):
        d.ellipse([x - a * q, y - a * q, x + a * q, y + a * q], c)
    d.rounded_rectangle([x + a * .9, y - 36, x + a * 1.6, y + 36], 34, (250, 247, 240))
    for n in range(5):
        q = .5 - .09 * n
        d.arc([x - a * q, y - a * q - 10, x + a * q, y + a * q], 200, 340, (206, 168, 128), 16)
    return glow(im, int(w * .9), 0, h // 3, (110, 90, 60), 1)


def guitar(r, size):
    w, h = size
    im = sky(size, (58, 46, 60), (96, 70, 66), (44, 34, 40))
    im = glow(im, int(w * .2), int(h * .15), h // 5, (120, 80, 40), 1)
    d = ImageDraw.Draw(im)
    x, y, u = w * .5, h * .66, min(w, h) * .3
    wood = r.choice([(196, 122, 60), (212, 160, 92), (150, 70, 40)])
    d.rectangle([x - u * .11, y - u * 2.3, x + u * .11, y], (54, 34, 26))
    for c, q in ((mix(wood, (0, 0, 0), .45), 1), (wood, .95)):
        d.ellipse([x - u * q, y - u * .15 + u * (1 - q), x + u * q, y + u * 1.25 * q], c)
        d.ellipse([x - u * .76 * q, y - u * .95 * q, x + u * .76 * q, y + u * .4], c)
    d.ellipse([x - u * .32, y - u * .3, x + u * .32, y + u * .34], (40, 24, 18))
    d.rectangle([x - u * .4, y + u * .72, x + u * .4, y + u * .82], (48, 28, 20))
    for n in range(6):
        d.line([x - u * .08 + n * u * .032, y - u * 2.3, x - u * .1 + n * u * .04, y + u * .77], (230, 226, 214), 3)
    for n in range(12):
        d.line([x - u * .11, y - u * (2.2 - n * .15), x + u * .11, y - u * (2.2 - n * .15)], (170, 160, 140), 4)
    return im


def terraces(r, size):
    w, h = size
    im = mountains(r, size)
    d = ImageDraw.Draw(im)
    for n in range(9):
        t = n / 8
        line = ridge(r, w, h * (.56 + .055 * n), h * .028)
        land(d, line, size, mix((150, 178, 92), (54, 110, 52), t))
        d.line(line, mix((214, 222, 160), (120, 160, 84), t), 7)
    return im


def rain(r, size):
    im = city(r, size).filter(ImageFilter.GaussianBlur(16))
    w, h = size
    d = ImageDraw.Draw(im)
    for _ in range(330):
        x, y, a = r.randrange(w), r.randrange(h), r.randrange(4, 20)
        c = im.getpixel((x, h - 1 - y))
        d.ellipse([x - a, y - a, x + a, y + a * 1.25], mix(c, (255, 255, 255), .22))
        d.arc([x - a, y - a, x + a, y + a * 1.25], 180, 290, mix(c, (255, 255, 255), .7), 3)
    return im


def desk(r, size):
    """Books, a lamp and a plant."""
    w, h = size
    im = sky(size, (222, 212, 196), (236, 226, 208))
    d = ImageDraw.Draw(im)
    at = int(h * .74)
    d.rectangle([0, at, w, h], (138, 96, 66))
    d.rectangle([0, at, w, at + 12], (176, 128, 92))
    x = int(w * .1)
    for _ in range(9):
        wide, high = r.randrange(50, 100), r.randrange(int(h * .26), int(h * .42))
        c = r.choice([(170, 66, 54), (44, 86, 110), (222, 170, 70), (70, 110, 84), (232, 224, 208), (90, 66, 96)])
        d.rectangle([x, at - high, x + wide, at], c)
        d.rectangle([x, at - high + 40, x + wide, at - high + 60], mix(c, (255, 255, 255), .4))
        x += wide + 3
    x = int(w * .78)
    d.polygon([(x - 90, at - 180), (x + 90, at - 180), (x + 66, at), (x - 66, at)], (196, 108, 76))
    for n in range(17):
        a = -math.pi / 2 + (n - 8) * .16
        u = r.uniform(.2, .34) * h
        tip = (x + math.cos(a) * u, at - 180 + math.sin(a) * u)
        d.line([(x, at - 180), tip], (52, 98, 62), 8)
        d.ellipse([tip[0] - 40, tip[1] - 26, tip[0] + 40, tip[1] + 26], mix((58, 118, 72), (128, 172, 96), r.random()))
    return glow(im, int(w * .55), 0, h // 4, (120, 96, 40), 1.2)


def photo(kind, seed, taken=None, tall=False, size=BIG):
    """The bytes of a JPEG. With "taken" it says when it was made, as a phone does."""
    r = random.Random(f"{kind.__name__} {seed}")
    im = kind(r, size[::-1] if tall else size)
    grain = Image.effect_noise(im.size, 14).convert("RGB")
    im = Image.blend(im, ImageChops.overlay(im, grain), .35)
    exif, to = Image.Exif(), io.BytesIO()
    if taken:
        exif.get_ifd(0x8769)[0x9003] = taken
    im.save(to, "JPEG", quality=80, exif=exif)
    return to.getvalue()


if __name__ == "__main__":
    sheet = Image.new("RGB", (1500, 1200))
    for n, k in enumerate((mountains, sea, lake, city, board, track, cup, guitar, terraces, rain, desk, mountains)):
        sheet.paste(Image.open(io.BytesIO(photo(k, n))).resize((490, 327)), (n % 3 * 500, n // 3 * 300))
    sheet.save("/tmp/scenes.png")
