# HUD LAYOUT MOCKUP (docs/RESEARCH-INVENTORY-HUD.md part C): three phone screens drawn in code, boxes only, our own layout.
# Run from the repo root:  python3 art-src/style/hud-layout-mockup.py  ->  docs/art-sheets/hud-layout-mockup-bottom.png
from PIL import Image, ImageDraw, ImageFont
S = 0.9
BG, INK, PANEL, LINE = (24, 20, 37), (24, 20, 37), (58, 68, 102), (90, 105, 136)
GOLD, CREAM, RED, GREEN, BLUE, ORANGE = (254, 174, 52), (234, 212, 170), (228, 59, 68), (99, 199, 77), (0, 153, 219), (246, 117, 122)
img = Image.new('RGB', (1560, 930), (38, 43, 68))
d = ImageDraw.Draw(img)
f = ImageFont.load_default()

def screen(ox, oy, w, h, title):
    d.text((ox, oy - 18), title, fill=CREAM, font=f)
    d.rectangle([ox, oy, ox + w * S, oy + h * S], fill=(52, 40, 50), outline=LINE)
    P = lambda x, y: (ox + x * S, oy + y * S)
    def box(x, y, bw, bh, fill, label='', r=6, outline=None, text=CREAM):
        d.rounded_rectangle([*P(x, y), *P(x + bw, y + bh)], radius=r, fill=fill, outline=outline)
        if label: d.text((P(x, y)[0] + 3, P(x, y)[1] + 3), label, fill=text, font=f)
    def disc(cx, cy, r, fill, label='', outline=None, dash=False):
        d.ellipse([*P(cx - r, cy - r), *P(cx + r, cy + r)], fill=fill, outline=outline)
        if label: d.text((P(cx - r, cy)[0] + 3, P(cx, cy)[1] - 5), label, fill=CREAM, font=f)
    return P, box, disc

def hud(ox, oy, w, h, title, landscape=False, run=False):
    P, box, disc = screen(ox, oy, w, h, title)
    e = 10
    hb_h, hb_w = 44, 329
    hb_x = (w - hb_w) / 2
    hb_y = h - e - hb_h
    # stick zone (left 40%, lower part) + resting ring
    zx, zy = 0, (h * 0.45 if not landscape else h * 0.25)
    d.rectangle([*P(zx, zy), *P(w * 0.4, h)], outline=(120, 140, 170))
    d.text(P(4, zy + 2), 'stick zone', fill=(150, 170, 200), font=f)
    ring_cy = hb_y - 20 - 52 if not landscape else h - 20 - 52
    disc(70 if not landscape else 78, ring_cy, 52, None, '', outline=GREEN)
    d.text(P(48, ring_cy - 4), 'STICK', fill=GREEN, font=f)
    # top row
    disc(e + 26, e + 26, 26, PANEL, 'you')
    chat_l, chat_r = (e + 52 + 8), (w - e - 44 - 8 - (0 if (landscape or w >= 400) else 0))
    if w >= 400 and not landscape: chat_r -= 96 + 8
    if landscape: chat_l, chat_r = w / 2 - 150, w / 2 + 150
    box(chat_l, e + 4, chat_r - chat_l, 40, PANEL, 'CHAT bar (collapsed, slides DOWN)', outline=GOLD)
    box(w - e - 44, e, 44, 44, PANEL, 'Menu')
    if w >= 400 or landscape: box(w - e - 44 - 8 - 96, e + 6, 96, 32, PANEL, 'gems 182')
    else: box(w - e - 96, e + 52, 96, 32, PANEL, 'gems 182')
    # left edge status
    box(e, e + 60, 58, 34, (92, 60, 40), 'OPEN', outline=GOLD)
    box(e, e + 96, 58, 14, (40, 50, 90), 'night 5:40', r=4)
    box(e + 64, e + 60, 34, 34, ORANGE, 'bell', r=17)
    box(e, e + 116, 44, 44, PANEL, 'guide')
    # orders strip under chat
    box(chat_l, e + 52, (min(chat_r - chat_l, w - e - 96 - 8 - chat_l) if (w < 400 and not landscape) else chat_r - chat_l), 30, (70, 54, 60), 'ORDERS strip (chips)')
    # rotate pill left-mid
    box(e, h * 0.36 if not landscape else h * 0.45, 44, 92, PANEL, 'rot L/R', r=22)
    # right column
    n, bw = 4, 52
    col_bottom = hb_y - 8
    col_top = col_bottom - (n * bw + (n - 1) * 8)
    for i, nm in enumerate(['emote', 'Worlds', 'Shop', 'Build']):
        disc(w - e - 26, col_top + i * (bw + 8) + 26, 26, PANEL, nm)
    # hotbar and handle
    for i in range(6): box(hb_x + i * 47, hb_y, 43, hb_h, (30, 26, 45), str(i + 1), r=4, outline=LINE)
    box(hb_x + 6 * 47 + 2, hb_y, 43, hb_h, (30, 26, 45), 'BAG', r=4, outline=LINE)
    box(w / 2 - 44, hb_y - 22, 88, 22, None, '', outline=GOLD, r=4)
    box(w / 2 - 22, hb_y - 14, 44, 6, GOLD, '', r=3)
    d.text(P(w / 2 - 40, hb_y - 34), 'handle 88x30 keep-out', fill=GOLD, font=f)
    # discs (run)
    if run:
        ax = w - e - 52 - 14 - 64 + 32
        ay = hb_y - 30 - 32
        disc(ax, ay, 32, RED, 'ATTACK')
        disc(ax + 8, ay - 32 - 12 - 26, 26, BLUE, 'DODGE')
        d.line([*P(w / 2 - 60, hb_y - 30), *P(w / 2 + 60, hb_y - 30)], fill=GOLD)
    return P

hud(20, 40, 360, 640, '360x640  tavern (play)')
hud(420, 40, 412, 780, '412x780  crypt run (Attack + Dodge discs)', run=True)
hud(860, 40, 780 * 0.88, 412 * 0.88, '', landscape=True) if False else None
hud(860, 40, 780, 412, '780x412  landscape, crypt run', landscape=True, run=True)
d.text((20, 740), 'Legend: gold outline = slide handles / chat; green = stick ring + zone; red/blue = action discs (runs only); every box is at least 44 px (guide, rotate, bell).', fill=CREAM, font=f)
d.text((20, 758), 'Left edge: you, OPEN sign + night clock + bell, guide, rotate.  Right edge: Menu, gems, emote / Worlds / Shop / Build.  Top centre: chat.  Bottom: stick, hotbar + handle, discs.', fill=CREAM, font=f)
d.text((20, 776), 'Own layout, boxes only; no game art or layout copied.', fill=CREAM, font=f)
img.crop((0, 0, 1560, 800)).save('docs/art-sheets/hud-layout-mockup-bottom.png')
