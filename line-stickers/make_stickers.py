import math, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage

UP = "/root/.claude/uploads/21bcbef8-3b5a-528d-9776-3130b314591d/"
FONT = "/tmp/claude-0/s/332787094146/scratchpad/fonts/jua-korean.ttf"
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

# ---------- subject extraction ----------
def largest(mask):
    lab, n = ndimage.label(mask)
    if n == 0: return mask
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    return lab == (np.argmax(sizes) + 1)

def load_toddler():
    im = np.array(Image.open(UP + "68b43264-image.png").convert("RGB"))
    white = (im.min(axis=2) > 238)
    lab, _ = ndimage.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    fg = largest(~bg)
    fg = ndimage.binary_fill_holes(fg)
    return im, fg

def load_baby():
    im = Image.open(UP + "c7d34835-image.png").convert("RGBA")
    a = np.array(im)
    fg = largest(a[..., 3] > 128)
    fg = ndimage.binary_fill_holes(fg)
    return a[..., :3].copy(), fg

def cartoon(rgb):
    x = rgb.copy()
    for _ in range(2):
        x = cv2.bilateralFilter(x, 9, 40, 9)
    hsv = cv2.cvtColor(x, cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.25, 0, 255)
    hsv[..., 2] = np.clip(hsv[..., 2] * 1.06 + 6, 0, 255)
    x = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    # soft posterize
    q = (np.round(x / 24.0) * 24).clip(0, 255).astype(np.uint8)
    x = cv2.addWeighted(x, 0.6, q, 0.4, 0)
    # gentle ink lines
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    g = cv2.medianBlur(g, 7)
    e = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 11, 5)
    e = cv2.GaussianBlur(e, (3, 3), 0).astype(np.float32) / 255
    x = (x.astype(np.float32) * (0.7 + 0.3 * e[..., None])).astype(np.uint8)
    return x

def make_subject(rgb, fg, box, blush, size=600):
    c = cartoon(rgb)
    rgba = np.dstack([c, (fg * 255).astype(np.uint8)])
    im = Image.fromarray(rgba, "RGBA").crop(box)
    # smooth alpha edge
    a = im.split()[3].filter(ImageFilter.GaussianBlur(2)).point(lambda v: 255 if v > 128 else 0)
    im.putalpha(a)
    d = ImageDraw.Draw(im, "RGBA")
    for (cx, cy, r) in blush:
        cx -= box[0]; cy -= box[1]
        layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([cx - r, cy - r * 0.6, cx + r, cy + r * 0.6], fill=(255, 120, 140, 75))
        layer = layer.filter(ImageFilter.GaussianBlur(r * 0.25))
        im = Image.alpha_composite(im, Image.composite(layer, Image.new("RGBA", im.size, (0,0,0,0)), im.split()[3]))
    s = size / max(im.size)
    return im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)

# ---------- outline ----------
def outline(im, w=14, color=(255, 255, 255, 255), shadow=True):
    pad = w * 2 + 8
    big = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    big.paste(im, (pad, pad), im)
    a = np.array(big.split()[3]) > 100
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (w * 2 + 1, w * 2 + 1))
    dil = cv2.dilate(a.astype(np.uint8), k)
    dil = Image.fromarray(dil * 255).filter(ImageFilter.GaussianBlur(1.2))
    base = Image.new("RGBA", big.size, (0, 0, 0, 0))
    if shadow:
        sh = Image.new("RGBA", big.size, (60, 40, 50, 0))
        sh.putalpha(dil.point(lambda v: int(v * 0.35)))
        sh = sh.filter(ImageFilter.GaussianBlur(4))
        base.paste(sh, (3, 6), sh)
    st = Image.new("RGBA", big.size, color)
    st.putalpha(dil)
    base = Image.alpha_composite(base, st)
    return Image.alpha_composite(base, big)

# ---------- decorations ----------
def heart(d, cx, cy, s, fill=(255, 80, 120, 255), ol=(255, 255, 255, 255)):
    pts = []
    for t in np.linspace(0, 2 * math.pi, 80):
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * s / 16, cy + y * s / 16))
    d.polygon(pts, fill=fill, outline=ol, width=max(2, int(s / 5)))

def sparkle(d, cx, cy, s, fill=(255, 215, 60, 255)):
    pts = []
    for i in range(8):
        r = s if i % 2 == 0 else s * 0.3
        a = i * math.pi / 4 - math.pi / 2
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, fill=fill, outline=(255, 255, 255, 255), width=3)

def drop(d, cx, cy, s, fill=(110, 190, 255, 255)):
    d.ellipse([cx - s, cy, cx + s, cy + 2 * s], fill=fill, outline=(255, 255, 255, 255), width=3)
    d.polygon([(cx - s * 0.85, cy + s * 0.6), (cx, cy - s * 1.2), (cx + s * 0.85, cy + s * 0.6)], fill=fill)

def lines(d, cx, cy, s, color=(255, 120, 60, 255)):  # surprise marks
    for ang in (-150, -110, -70, -30):
        a = math.radians(ang)
        d.line([(cx + math.cos(a) * s * 0.6, cy + math.sin(a) * s * 0.6),
                (cx + math.cos(a) * s * 1.2, cy + math.sin(a) * s * 1.2)], fill=color, width=int(s / 6))

def text(canvas, s, xy, size, fill, stroke=(255, 255, 255), sw=None, anchor="mm", rot=0):
    f = ImageFont.truetype(FONT, size)
    sw = sw if sw is not None else max(4, size // 7)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).text(xy, s, font=f, fill=fill, stroke_width=sw, stroke_fill=stroke, anchor=anchor)
    if rot:
        layer = layer.rotate(rot, center=xy, resample=Image.BICUBIC)
    canvas.alpha_composite(layer)

# ---------- compose ----------
W, H = 370, 320

def finalize(canvas, name):
    bbox = canvas.getbbox()
    c = canvas.crop(bbox)
    s = min((W - 20) / c.width, (H - 20) / c.height)
    c = c.resize((max(2, int(c.width * s)) // 2 * 2, max(2, int(c.height * s)) // 2 * 2), Image.LANCZOS)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.paste(c, ((W - c.width) // 2, (H - c.height) // 2), c)
    out.save(os.path.join(OUT, name))
    return out

def sticker(subj, name, caption, color, deco=None, rot=0, scale=1.0, cap_pos="bottom", subj_shift=(0, 0)):
    S = 900
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sb = subj.resize((int(subj.width * scale), int(subj.height * scale)), Image.LANCZOS)
    if rot: sb = sb.rotate(rot, expand=True, resample=Image.BICUBIC)
    sb = outline(sb)
    ox = (S - sb.width) // 2 + subj_shift[0]
    oy = (S - sb.height) // 2 - 40 + subj_shift[1]
    canvas.alpha_composite(sb, (ox, oy))
    d = ImageDraw.Draw(canvas)
    if deco: deco(d, canvas, ox, oy, sb)
    if caption:
        if cap_pos == "bottom": xy = (S // 2, oy + sb.height - 30)
        elif cap_pos == "top": xy = (S // 2, max(70, oy + 40))
        else: xy = cap_pos
        text(canvas, caption, xy, 120, color, rot=-4)
    return finalize(canvas, name)

def run():
    trgb, tfg = load_toddler()
    brgb, bfg = load_baby()
    # toddler: bust crop; baby: whole cutout
    tod = make_subject(trgb, tfg, (60, 370, 1480, 1536), [(690, 975, 55), (1020, 965, 55)], 620)
    bab = make_subject(brgb, bfg, (440, 300, 1700, 1660), [(925, 1330, 70), (1335, 1305, 70)], 600)
    todhead = make_subject(trgb, tfg, (480, 370, 1200, 1230), [(690, 975, 55), (1020, 965, 55)], 520)

    P = (255, 95, 140); B = (70, 150, 240); G = (60, 170, 110); O = (255, 140, 40); V = (150, 100, 230)

    def hearts(d, c, ox, oy, sb):
        heart(d, ox + sb.width - 60, oy + 70, 55); heart(d, ox + 40, oy + 160, 35, fill=(255, 140, 170, 255))
        heart(d, ox + sb.width - 10, oy + 220, 28)
    def sparkles(d, c, ox, oy, sb):
        sparkle(d, ox + 30, oy + 60, 45); sparkle(d, ox + sb.width - 30, oy + 120, 38)
        sparkle(d, ox + sb.width - 90, oy + 20, 24, fill=(255, 255, 140, 255))
    def sweat(d, c, ox, oy, sb):
        drop(d, ox + sb.width - 80, oy + 90, 26)
    def question(d, c, ox, oy, sb):
        text(c, "?", (ox + sb.width - 40, oy + 80), 170, V, rot=12)
        text(c, "?", (ox + 40, oy + 130), 110, (190, 150, 255), rot=-15)
    def zzz(d, c, ox, oy, sb):
        text(c, "Z", (ox + sb.width - 70, oy + 130), 90, B, rot=10)
        text(c, "z", (ox + sb.width - 10, oy + 60), 70, B, rot=10)
        text(c, "z", (ox + sb.width + 40, oy + 5), 55, B, rot=10)
    def surprise(d, c, ox, oy, sb):
        lines(d, ox + sb.width // 2, oy + 60, 120)
        text(c, "!", (ox + sb.width - 40, oy + 60), 160, O, rot=10)
    def tears(d, c, ox, oy, sb):
        drop(d, ox + 60, oy + 120, 22); drop(d, ox + sb.width - 70, oy + 140, 22)
    def thumbs(d, c, ox, oy, sb):
        sparkle(d, ox + 40, oy + 50, 40)
        heart(d, ox + sb.width - 50, oy + 60, 40, fill=(255, 200, 60, 255))

    tod_set = [
        (tod, "안녕!", B, sparkles, 0, 1.0),
        (todhead, "뭐라고?", V, question, -6, 1.0),
        (tod, "사랑해", P, hearts, 4, 1.0),
        (todhead, "헉!", O, surprise, 0, 1.0),
        (tod, "고마워~", G, sparkles, -4, 1.0),
        (todhead, "삐졌어", B, sweat, 8, 1.0),
        (tod, "최고야!", O, thumbs, 0, 1.0),
    ]
    bab_set = [
        (bab, "메롱~", P, hearts, 0, 1.0),
        (bab, "졸려...", B, zzz, -6, 1.0),
        (bab, "배고파", O, sweat, 5, 1.0),
        (bab, "엄마!", P, hearts, -3, 1.0),
        (bab, "응애~", B, tears, 0, 1.0),
        (bab, "궁금해", V, question, 6, 1.0),
        (bab, "반가워", G, sparkles, -5, 1.0),
    ]
    n = 1
    outs = []
    for subj, cap, col, deco, rot, sc in tod_set + bab_set:
        outs.append(sticker(subj, cap, col, deco, rot, sc) if False else
                    sticker(subj, f"{n:02d}.png", cap, col, deco, rot, sc)); n += 1

    # duo stickers
    def duo(name, cap, col, decofn):
        S = 1200
        canvas = Image.new("RGBA", (S, 900), (0, 0, 0, 0))
        a = outline(tod.resize((560, int(tod.height * 560 / tod.width))).rotate(6, expand=True, resample=Image.BICUBIC))
        b = outline(bab.resize((480, int(bab.height * 480 / bab.width))).rotate(-6, expand=True, resample=Image.BICUBIC))
        canvas.alpha_composite(a, (40, 60))
        canvas.alpha_composite(b, (S - b.width - 40, 160))
        d = ImageDraw.Draw(canvas)
        decofn(d, canvas)
        text(canvas, cap, (S // 2, 790), 130, col, rot=-3)
        return finalize(canvas, name)
    outs.append(duo(f"{n:02d}.png", "우리 둘!", P,
                    lambda d, c: (heart(d, 600, 170, 60), heart(d, 520, 90, 30, fill=(255, 150, 180, 255))))); n += 1
    outs.append(duo(f"{n:02d}.png", "화이팅!", O,
                    lambda d, c: (sparkle(d, 600, 150, 55), sparkle(d, 680, 260, 30)))); n += 1

    # main (240x240) and tab (96x74)
    m = Image.open(os.path.join(OUT, "15.png"))
    for nm, (w, h) in (("main.png", (240, 240)), ("tab.png", (96, 74))):
        c = m.crop(m.getbbox()); s = min(w / c.width, h / c.height)
        c = c.resize((int(c.width * s), int(c.height * s)), Image.LANCZOS)
        o = Image.new("RGBA", (w, h), (0, 0, 0, 0)); o.paste(c, ((w - c.width) // 2, (h - c.height) // 2), c)
        o.save(os.path.join(OUT, nm))

    # preview sheet
    cols, rows = 4, 4
    sheet = Image.new("RGBA", (cols * W, rows * H), (250, 245, 235, 255))
    for i, o in enumerate(outs[:16]):
        bg = Image.new("RGBA", (W, H), (255, 250, 242, 255) if (i // cols + i) % 2 == 0 else (242, 247, 255, 255))
        bg.alpha_composite(o)
        sheet.paste(bg, ((i % cols) * W, (i // cols) * H))
    sheet.convert("RGB").save(os.path.join(OUT, "preview.jpg"), quality=90)

run()
