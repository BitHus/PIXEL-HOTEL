# BLOCK ICONS, drawn as real pixels (25 Dec, owner: "the block icons are still a bit odd"). Not a shrunk 3D render: every face is a small pixel
# drawing (14 x 14, or 28 x 28 for the 64 px picture) of 2-3 big features, laid on an exact 2:1 cube, so every line is a clean stair of pixels.
# Same recipe as the other bag pictures: Endesga 32, hard alpha, 1 px dark rim, 28 px + rim, flat tones (top light, left middle, right dark).
#   python art-src/ui-icons/blocks-25dec/build.py [--out=dir] [--big=dir] [ids ...]
# Default: the shipped client/src/assets/sprites/icons/<id>.png. --big also writes the 64 px drawings. The colours and the pattern come from
# blockLooks.json (looks.ts): a new block needs no code here, a new PATTERN needs a function below. Wild finds and toys are models: MODELS.
import json, math, re, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
ICONS = ROOT / 'client/src/assets/sprites/icons'
src = (ROOT / 'shared/src/palette.ts').read_text(encoding='utf-8')
HEX = re.findall(r"'#([0-9a-fA-F]{6})'", src)[:32]
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES'):])[:32]
RGB = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n, h in zip(NAMES, HEX)}

# ---- materials: five flat tones, [joint, right side, left side, top, glint]
RAMP = {k: v.split() for k, v in {
    'rust': 'outline walnut rust clay sand', 'clay': 'walnut rust clay sand cream', 'cream': 'oak tan cream white white',
    'sand': 'walnut oak sand cream white', 'oak': 'outline walnut oak sand cream', 'walnut': 'ink outline walnut oak sand',
    'outline': 'ink outline walnut oak sand', 'crimson': 'outline walnut crimson red rose', 'red': 'outline crimson red rose skin',
    'orange': 'walnut rust orange gold butter', 'gold': 'rust orange gold butter white', 'butter': 'clay gold butter white white',
    'lime': 'forest green lime butter white', 'green': 'pine forest green lime butter', 'forest': 'ink pine forest green lime',
    'pine': 'ink night pine forest green', 'navy': 'ink night navy sky cyan', 'sky': 'night navy sky cyan white', 'cyan': 'navy sky cyan white white',
    'white': 'slate steel silver white white', 'silver': 'slate steel silver white white', 'steel': 'dusk slate steel silver white',
    'slate': 'night dusk slate steel silver', 'dusk': 'ink night dusk slate steel', 'night': 'ink night dusk slate steel', 'ink': 'ink night dusk slate steel',
    'plum': 'ink outline plum orchid rose', 'orchid': 'outline plum orchid rose skin', 'rose': 'walnut oak rose skin cream',
    'skin': 'oak tan skin cream white', 'tan': 'walnut oak tan sand cream', 'magenta': 'outline crimson magenta rose skin',
    'brick': 'outline crimson rust clay sand', 'frame': 'walnut orange gold butter white', 'edge': 'dusk steel silver white white',
    'mortar': 'walnut oak cream cream white',
    'verd': 'pine forest green cyan white', 'teal': 'ink pine navy sky cyan', 'pale': 'plum rose skin white white', 'granite': 'walnut tan skin cream white', 'salt': 'oak rose skin white white',
    'gcyan': 'navy sky cyan cyan white', 'gbutter': 'clay gold butter butter white',
}.items()}
LIFT = {'T': 1, 'L': 0, 'R': -1}


def colour(mat, off, face):
    if mat[0] == '=':  # the same on every side (light, fire, a hole)
        return mat[1:]
    return RAMP[mat][max(0, min(4, 2 + LIFT[face] + off))]


class Face:
    """One face, 14 units wide and high; s = pixels per unit. A cell is (material, tone): tone 0 = the plain colour of this side."""

    def __init__(self, kind, s, mat, units=14):
        self.kind, self.s, self.n, self.mat, self.u = kind, s, units * s, mat, units
        self.c = [[(mat, 0)] * self.n for _ in range(self.n)]
        self.lit = True  # the first row under a top edge catches light
        self.edge = False  # smooth: the front upright edge catches light too

    def put(self, x, y, t, mat=None):
        self.c[y % self.n][x % self.n] = (mat or self.mat, t)

    def rect(self, x, y, w, h, t=0, mat=None):
        """in units"""
        s = self.s
        for j in range(round(y * s), round((y + h) * s)):
            for i in range(round(x * s), round((x + w) * s)):
                self.put(i, j, t, mat)

    def dot(self, x, y, t, mat=None):
        self.rect(x, y, 1, 1, t, mat)

    def dots(self, pts, t, mat=None):
        for x, y in pts:
            self.dot(x, y, t, mat)

    def stone(self, x, y, w, h, t=0, mat=None, nip=True, joint=(None, -2)):
        """a raised piece: a lit top row, a shaded foot, corners off"""
        self.rect(x, y, w, h, t, mat)
        s = self.s
        X, Y, W, H = (round(v * s) for v in (x, y, w, h))
        for i in range(W):
            self.put(X + i, Y, t + 1, mat)
            if H >= 4 * s:
                self.put(X + i, Y + H - 1, t - 1 if s > 1 else t, mat)
        if nip:
            for i, j in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)):
                self.put(X + i, Y + j, joint[1], joint[0])

    def line(self, pts, t, mat=None, w=1):
        """a crooked line through unit points, one unit thick"""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0)) * self.s or 1
            for k in range(int(n) + 1):
                x, y = (x0 + (x1 - x0) * k / n) * self.s, (y0 + (y1 - y0) * k / n) * self.s
                for i in range(max(1, round(self.s * w))):
                    X, Y = int(x + .5) + (i if abs(y1 - y0) >= abs(x1 - x0) else 0), int(y + .5) + (0 if abs(y1 - y0) >= abs(x1 - x0) else i)
                    if 0 <= X < self.n and 0 <= Y < self.n:
                        self.put(X, Y, t, mat)


# ---- the patterns: p(face, look). alt = the right side wears another piece of the same wall.
P = {}
OVER = {}


def pat(*names):
    def deco(f):
        for n in names:
            P[n] = f
        return f
    return deco


def fill(f, t, mat=None):
    f.rect(0, 0, f.u, f.u, t, mat)


STONES = {
    'L': [(0, 0, 8, 6), (9, 0, 5, 4), (0, 7, 5, 7), (6, 7, 8, 7), (9, 5, 5, 1.99)],
    'R': [(0, 0, 5, 7), (6, 0, 8, 5), (6, 6, 8, 8), (0, 8, 5, 6)],
    'T': [(0, 0, 6, 8), (7, 0, 7, 5), (0, 9, 9, 5), (7, 6, 7, 2.99), (10, 9, 4, 5)],
}


@pat('stone')
def p_stone(f, l):
    fill(f, -2)
    for i, (x, y, w, h) in enumerate(STONES[f.kind]):
        f.stone(x, y, w, h if h == int(h) else int(h) + 1 if f.kind == 'T' else 2, 0)


def bricks(f, joint, rows=((0, 4, 0), (5, 4, 1), (10, 4, 0)), w=7):
    fill(f, *joint)
    for y, h, o in rows:
        x = -w / 2 if o ^ (f.kind == 'R') else 0
        x = int(x)
        while x < 14:
            for j in range(int(h * f.s)):
                for i in range(int((w - 1) * f.s)):
                    X, Y = x * f.s + i, y * f.s + j
                    if 0 <= X < f.n:
                        f.put(X, Y, 1 if j == 0 and f.kind != 'T' else 0)
            x += w


@pat('brick')
def p_brick(f, l):
    m = l['mortar']
    j = (0, 'mortar') if l['base'] == 'brick' else (-2, None)
    bricks(f, j)


@pat('planks')
def p_planks(f, l):
    if l['base'] == 'dusk' and l['top'] == 'walnut' and f.kind == 'T':
        f.mat = 'walnut'  # bog oak: a brown sawn top
    fill(f, 0)
    if l['shape'] == 'fence':
        return
    plain = l['shape'] != 'cube'
    for k, y in enumerate((0, 5, 10)):
        if f.kind == 'T':
            f.rect(y + 4, 0, 1, 14, -2) if y < 10 else None
            f.rect(y + 1, (2, 7, 4)[k], 1, 5, -1) if not plain else None
        else:
            f.rect(0, y, 14, 1 / f.s, 1)
            f.rect(0, y + 4, 14, 1, -2) if y < 10 else None
            if not plain:
                f.rect((2, 6, 3)[k] if f.kind == 'L' else (6, 2, 5)[k], y + 2, 5, 1, -1)


@pat('soil')
def p_soil(f, l):
    if l['id'] != 'dirt':
        f.dots([(3, 4), (9, 3), (6, 9), (11, 10)], -1)
        f.rect(2, 10, 3, 1, -1)
        return
    if f.kind == 'T':
        fill(f, 0, 'green')
        for x, y in ((2, 3), (8, 2), (5, 8), (11, 7), (9, 11), (2, 11)):
            f.rect(x, y, 2, 1, -1, 'green')
        f.dots([(4, 5), (10, 4), (7, 10)], 1, 'green')
        return
    f.lit = False
    d = [4, 5, 5, 3, 3, 4, 6, 6, 4, 3, 5, 5, 4, 3]
    if f.kind == 'R':
        d = d[5:] + d[:5]
    for x, h in enumerate(d):
        f.rect(x, 0, 1, h, 0, 'green')
        f.rect(x, h, 1, 1, -1)
    f.rect(0, 0, 14, 1, 1, 'green')
    for x, y in (((3, 8), (9, 10)) if f.kind == 'L' else ((2, 10), (8, 8))):
        f.stone(x, y, 3, 2, 0, 'tan', nip=False)
    f.dots([(6, 12), (1, 11), (12, 8)], -1)


@pat('honey')
def p_honey(f, l):
    fill(f, 0)
    f.line([(1, 9), (9, 1)], 1, w=2)
    f.line([(4, 11), (12, 3)], 1)
    f.rect(8, 9, 3, 2, -2)
    f.rect(9, 8, 1, 4, -2)
    f.dot(3, 3, 2)


@pat('hearth')
def p_hearth(f, l):
    fill(f, -1, 'dusk')
    if f.kind == 'T':
        fill(f, 0, '=orange')
        f.rect(3, 3, 8, 8, 0, '=gold')
        f.rect(5, 5, 4, 4, 0, '=butter')
        return
    fill(f, 0, '=crimson')
    for x, y in ((0, 0), (11, 0), (0, 11), (11, 11)):
        f.rect(x, y, 3, 3, 0, 'dusk')
    for x, h in enumerate((3, 5, 9, 11, 8, 5, 3)):
        f.rect(3.5 + x if f.s > 1 else 4 + x - (x > 6), 12 - h, 1, h, 0, '=orange')
    f.rect(5, 6, 4, 6, 0, '=gold')
    f.rect(6, 8, 2, 4, 0, '=butter')


def rings(f, tones, mat=None, x=0, y=0, w=14):
    """nested squares from the edge inward: a list of (width, tone[, mat])"""
    for t in tones:
        f.rect(x, y, w, w, t[1], t[2] if len(t) > 2 else mat)
        x, y, w = x + t[0], y + t[0], w - 2 * t[0]


def plate(f):
    """a smooth block: lit front edges (as on the metal bars)"""
    f.edge = True


@pat('cobble')
def p_cobble(f, l):
    fill(f, -2)
    for x, y, w, h in {'L': [(0, 0, 5, 4), (6, 0, 7, 5), (0, 5, 6, 5), (7, 6, 6, 4), (1, 11, 5, 3), (7, 11, 6, 3)],
                       'R': [(0, 0, 6, 5), (7, 0, 6, 4), (0, 6, 4, 4), (5, 5, 8, 5), (0, 11, 7, 3), (8, 11, 5, 3)],
                       'T': [(0, 0, 6, 4), (7, 0, 6, 6), (0, 5, 6, 5), (7, 7, 6, 6), (0, 11, 6, 3)]}[f.kind]:
        f.stone(x, y, w, h)


@pat('ashlar')
def p_ashlar(f, l):
    bricks(f, (-2, None), ((0, 6, 0), (7, 7, 1)), 14 if f.kind != 'T' else 7)
    f.dots([(3, 3), (10, 10)], -1)


@pat('steps')
def p_steps(f, l):
    P['planks'](f, l)


@pat('bale')
def p_bale(f, l):
    fill(f, 0, 'gold')
    for x, y in ((1, 2), (4, 4), (10, 1), (12, 5), (2, 9), (10, 10), (4, 12), (12, 12)):
        f.rect(x, y, 1, 2, -1, 'gold') if f.kind != 'T' else f.rect(x, y, 2, 1, -1, 'gold')
    f.dots([(3, 1), (11, 3), (1, 6), (11, 9), (3, 11)], 1, 'gold')
    f.rect(6, 0, 2, 14, -1 if f.kind == 'T' else 0, 'oak')
    if f.kind != 'T':
        f.rect(0, 7, 14, 1, -1, 'oak')
    else:
        f.rect(0, 6, 14, 2, -1, 'oak')


@pat('banner')
def p_banner(f, l):
    if f.kind == 'T':
        P['planks'](f, dict(l))
        f.c = [[('oak', t) for _, t in r] for r in f.c]
        f.rect(4, 0, 6, 14, 0)
        return
    f.lit = False
    fill(f, 0, 'oak')
    f.rect(0, 0, 14, 2, 1, 'oak')
    f.rect(2, 1, 10, 9, 0)
    for x in range(2, 12):
        f.rect(x, 10, 1, (3, 3, 2, 1, 0, 0, 1, 2, 3, 3)[x - 2], 0)
    f.rect(4, 1, 1, 10, 0, 'gold')
    f.rect(9, 1, 1, 10, 0, 'gold')


@pat('chime')
def p_chime(f, l):
    fill(f, 0, 'oak')
    if f.kind == 'T':
        rings(f, [(2, 0, 'oak'), (1, -1, 'oak')])
        for i, m in enumerate(('red', 'gold', 'sky', 'green')):
            f.rect(3 + 2 * i, 3, 2, 8, 0, m)
        return
    f.rect(2, 3, 10, 8, -2)
    for i in range(3):
        f.rect(3, 4 + i * 2 + (i > 0) * 0, 8, 1, 0, 'cream')


@pat('cloth')
def p_cloth(f, l):
    bricks(f, (-2, None), ((0, 2, 0), (3, 2, 1), (6, 2, 0), (9, 2, 1), (12, 2, 0)), 7)


@pat('conch')
def p_conch(f, l):
    fill(f, 0, 'plum')
    f.line([(0, 9), (5, 5), (13, 8)], -1, 'plum', 2)
    f.line([(5, 5), (8, 0)], 1, 'plum')
    f.rect(1, 11, 6, 2, -1, 'plum')
    f.line([(5, 6), (9, 13)], 1, 'plum')
    f.rect(2, 2, 3, 1, 2, 'plum')
    f.rect(2, 3, 1, 2, 2, 'plum')


@pat('coping')
def p_coping(f, l):
    if l['shape'] == 'slab':
        rings(f, [(1, 0), (1, -1), (4, 0)]) if f.kind == 'T' else [f.rect(x, 2, 1, 5, -2) for x in (4, 9)]
        return
    if f.kind == 'T':
        plate(f)
        return
    f.rect(0, 0, 14, 4, 0)
    f.rect(0, 0, 14, 1, 1)
    f.rect(0, 4, 14, 1, 0, 'rust')
    f.rect(0, 5, 14, 1, -2)
    f.rect(6 if f.kind == 'L' else 8, 6, 1, 8, -1)


@pat('crystal')
def p_crystal(f, l):
    if l['overlay'] == 'rime':
        P['icebrick'](f, l)
        return
    fill(f, 0)
    f.rect(1, 1, 6, 5, 1)
    f.rect(8, 3, 5, 5, -1)
    f.rect(3, 8, 6, 5, 1)
    f.rect(4, 9, 5, 4, 0)
    f.rect(2, 2, 2, 1, 2)
    f.dots([(10, 10), (11, 11)], -1)


@pat('delft')
def p_delft(f, l):
    m = l['detail']
    if f.kind == 'T':
        rings(f, [(2, 0), (2, 0, m), (6, 0)])
        return
    f.rect(0, 3, 14, 1, 0, m)
    f.rect(0, 5, 14, 5, 0, m)
    f.rect(0, 11, 14, 1, 0, m)
    for x in (2, 6, 10):
        f.rect(x, 6, 2, 3, 0)


@pat('dock')
def p_dock(f, l):
    fill(f, 0)
    for x in (0, 5, 10):
        f.rect(x + 4, 0, 1, 14, -2) if x < 10 else None
        f.rect(x + 1, 4 + x // 2, 1, 4, -1)
    if f.kind != 'T':
        f.rect(0, 5, 14, 2, 0, 'mortar')
        f.rect(0, 6, 14, 1, 0, 'tan')


@pat('dyecake')
def p_dyecake(f, l):
    plate(f)
    if f.kind == 'T':
        rings(f, [(3, 0), (1, -1), (2, 0), (3, 0)])
        return
    f.rect(0, 5, 14, 5, 0, 'cream')
    f.rect(0, 9, 14, 1, -1, 'cream')
    f.rect(0, 10, 14, 1, -1)


@pat('fleck')
def p_fleck(f, l):
    P['stone'](f, l)


@pat('flowers')
def p_flowers(f, l):
    if f.kind == 'T':
        fill(f, 0, 'green')
        for x, y, m in ((2, 2, 'red'), (8, 1, 'gold'), (5, 6, 'white'), (10, 8, 'orchid'), (1, 9, 'gold'), (6, 11, 'red')):
            f.rect(x, y, 2, 2, 0, m)
        f.dots([(5, 3), (11, 5), (4, 9), (9, 12), (12, 11), (1, 6)], -1, 'green')
        return
    f.lit = False
    fill(f, 0, 'oak')
    for x in (4, 9):
        f.rect(x, 4, 1, 10, -2, 'oak')
    f.rect(0, 0, 14, 3, 0, 'green')
    for x in (1, 5, 6, 10, 12):
        f.rect(x, 3, 1, 1 + x % 2, 0, 'green')
    for x, m in ((2, 'red'), (7, 'gold'), (11, 'orchid')):
        f.rect(x, 1, 2, 2, 0, m)


@pat('gift')
def p_gift(f, l):
    m = 'butter' if f.kind != 'R' else 'gold'
    f.rect(6, 0, 3, 14, 0, 'gold')
    if f.kind == 'T':
        f.rect(0, 6, 14, 3, 0, 'gold')
        f.rect(4, 4, 2, 2, 0, 'gold')
        f.rect(9, 9, 2, 2, 0, 'gold')
        f.rect(6, 6, 3, 3, 1, 'gold')
        return
    f.rect(0, 0, 14, 3, 0)
    f.rect(6, 0, 3, 3, 0, 'gold')
    for x in (0, 9):
        f.rect(x, 3, 6 if x == 0 else 5, 1, -1)


@pat('gingerbread')
def p_gingerbread(f, l):
    if f.kind == 'T':
        fill(f, 0, 'white')
        for x, y, m in ((3, 3, 'red'), (9, 2, 'green'), (5, 8, 'gold'), (10, 9, 'red')):
            f.rect(x, y, 2, 2, 0, m)
        return
    f.lit = False
    f.rect(0, 0, 14, 2, 0, 'white')
    d = (3, 4, 4, 2, 2, 5, 5, 3, 2, 4, 4, 2, 3, 3)
    for x in range(14):
        f.rect(x, 0, 1, d[x if f.kind == 'L' else 13 - x], 0, 'white')
        f.rect(x, d[x if f.kind == 'L' else 13 - x], 1, 1, -1)
    f.rect(3, 9, 2, 2, 0, 'red')
    f.rect(9, 9, 2, 2, 0, 'green')


@pat('glass')
def p_glass(f, l):
    if l['shape'] == 'pane':
        fill(f, 0, 'walnut')
        if f.kind != 'T':
            f.rect(2, 2, f.u - 4, f.u - 4, 0, 'sky')
            f.line([(4, 12), (12, 4)], 1, 'sky', 2)
            f.rect(f.u / 2 - 1, 2, 2, f.u - 4, 0, 'walnut')
        return
    b = 'gcyan' if l['id'] == 'glass' else 'gbutter' if l['base'] == 'butter' else l['base']
    rings(f, [(1, 0, 'edge' if l['mortar'] != 'ink' else 'dusk'), (12, 0, b)])
    t = 2 if b[0] == 'g' and b != 'green' else 1
    f.line([(2, 9), (9, 2)], t, b, 2)
    f.line([(6, 11), (11, 6)], t, b)
    if f.kind != 'T':
        f.rect(1, 12, 12, 1, -1, b)


@pat('glowshroom')
def p_glowshroom(f, l):
    P['stone'](f, l)
    f.rect(6, 6, 3, 6, 0, '=silver')
    f.rect(3, 4, 9, 3, 0, '=cyan')
    f.rect(5, 2, 5, 2, 0, '=cyan')
    f.rect(5, 3, 2, 2, 0, '=white')
    f.rect(3, 7, 9, 1, 0, '=sky')


@pat('gravel')
def p_gravel(f, l):
    pale = l['base'] == 'tan'
    j = (-1, 'oak') if pale else (-2, None)
    fill(f, *j)
    ms = ['tan', 'cream', 'silver'] if pale else [l['base'], 'silver', 'sand']
    for i, (x, y, w, h) in enumerate([(0, 0, 6, 4), (7, 0, 6, 5), (0, 5, 5, 5), (6, 6, 7, 4), (0, 11, 7, 3), (8, 11, 5, 3)]):
        f.stone(x, y, w, h, 0, ms[(i + 'LRT'.index(f.kind)) % 3], joint=(j[1], j[0]))


@pat('hawser')
def p_hawser(f, l):
    if f.kind == 'T':
        rings(f, [(1, -1, 'oak'), (1, 0, 'oak'), (2, 0, 'oak')], w=8)
        return
    fill(f, 0, 'walnut')
    for y in (3, 6, 9):
        f.rect(0, y, 14, 2, 0, 'mortar')
        for x in range(0, 14, 3):
            f.rect(x + (y == 6), y + 1, 1, 1, 0, 'tan')


@pat('hedge', 'moss')
def p_hedge(f, l):
    if l['pattern'] == 'moss':
        fill(f, 0)
        for x, y, w in ((1, 2, 4), (8, 4, 5), (3, 8, 4), (9, 11, 4), (0, 12, 3)):
            f.rect(x, y, w, 1, -1)
            f.rect(x, y - 1, w - 1, 1, 1)
        return
    fill(f, -1)
    for x, y in ((0, 0), (5, 1), (10, 0), (2, 5), (8, 5), (0, 9), (5, 9), (11, 9), (3, 12)):
        f.rect(x, y, 3, 3, 0)
        f.rect(x, y, 2, 1, 1)
        f.dot(x + 2, y + 2, -1)


@pat('herringbone')
def p_herringbone(f, l):
    if f.kind == 'T':
        return bricks(f, (-2, None))
    for k in range(-10, 19, 5):
        for x in range(14):
            y = k + (x if x < 7 else 13 - x)
            if 0 <= y < 14:
                f.dot(x, y, -2)


@pat('hextile')
def p_hextile(f, l):
    bricks(f, (-1, l['mortar'] if l['mortar'] != 'gold' else 'steel') if l['base'] != 'silver' else (-1, None), ((0, 6, 0), (7, 7, 0)), 7)
    j = (-1, l['mortar'] if l['mortar'] != 'gold' else 'steel') if l['base'] != 'silver' else (-1, None)
    for x, y in ((0, 0), (7, 0), (0, 7), (7, 7)):
        for i, k in ((0, 0), (5, 0), (0, 5), (5, 5)):
            f.dot(x + i, y + k, *j) if f.kind != 'T' else None
        f.rect(x + 1, y + 1, 2, 1, 1)


@pat('icebrick')
def p_icebrick(f, l):
    b = 'sky' if l['id'] == 'frost_brick' else 'cyan'
    if f.kind == 'T':
        fill(f, 0, 'white')
        f.rect(3, 4, 4, 1, -1, 'white')
        f.rect(8, 9, 4, 1, -1, 'white')
        return
    f.lit = False
    f.mat = b
    bricks(f, (0, 'white'))
    d = (2, 3, 5, 3, 2, 2, 4, 3, 2, 3, 6, 4, 2, 2)
    for x in range(14):
        f.rect(x, 0, 1, d[x], 0, 'white')


@pat('kilim', 'rug')
def p_kilim(f, l):
    if l['pattern'] == 'rug':
        rings(f, [(1, 0, 'mortar'), (2, 0), (1, 0, 'mortar'), (2, 0), (2, 0, 'gold')])
        return
    d = 'cream' if l['base'] != 'gold' else 'red'
    for y in (0, 11):
        f.rect(0, y, 14, 3, -1)
        f.rect(0, y + 1, 14, 1, 0, d)
    for x in (1, 5, 9, 13):
        f.rect(x, 5, 2 if x < 13 else 1, 4, 0, d)


@pat('knapped')
def p_knapped(f, l):
    P['brick'](f, l)
    f.c = [[(f.mat, t) if t != -2 else ('steel', -1) for _, t in r] for r in f.c]


@pat('lamp', 'window', 'starlight')
def p_lamp(f, l):
    m, g = ('walnut', '=butter')
    if l['pattern'] == 'window':
        m, g = 'walnut', None
        if f.kind == 'T':
            f.mat = 'walnut'
            P['planks'](f, l)
            return
    if l['pattern'] == 'starlight':
        m, g = 'navy', '=butter'
    rings(f, [(2, 0, m), (1, -1, m), (8, 0, g or 'sky')])
    if g:
        f.rect(3, 3, 8, 8, 0, '=gold')
        f.rect(4, 4, 6, 6, 0, '=butter')
        f.rect(6, 6, 2, 2, 0, '=white')
    else:
        f.line([(4, 8), (8, 4)], 1, 'sky')
    if l['pattern'] == 'starlight':
        for i in range(4):
            for x, y in ((3 + i, 6 - i), (10 - i, 6 - i), (3 + i, 7 + i), (10 - i, 7 + i)):
                f.dot(x, y, -1, m)
        for x, y in ((3, 3), (9, 3), (3, 9), (9, 9)):
            f.rect(x, y, 2, 2, -1, m)
    elif f.kind != 'T' or g is None or True:
        f.rect(6.5 if f.s > 1 else 7, 3, 1, 8, -1, m)
        f.rect(3, 6.5 if f.s > 1 else 7, 8, 1, -1, m)


@pat('landing')
def p_landing(f, l):
    fill(f, 0)
    f.rect(0, 0, 14, 1, 1) if f.kind != 'T' else None
    f.rect(0, 7, 14, 1, 1) if f.kind != 'T' else None
    if f.kind != 'R':
        for x in (3, 9):
            f.rect(x, 0, 2, 14, 0, 'cream')


@pat('lattice')
def p_lattice(f, l):
    fill(f, -1, 'walnut')
    for x in (0, 6, 12):
        f.rect(0, x, 14, 2, -1)
    for x in (0, 6, 12):
        f.rect(x, 0, 2, 14, 0)


@pat('cinder', 'lava')
def p_lava(f, l):
    if l['pattern'] == 'cinder':
        # near-black lumps in broad fire, as its face in the world (ember stone is the light grey one with a thin glowing vein)
        fill(f, 0, '=orange')
        for x, y, w, h in {'L': [(0, 0, 5, 5), (7, 0, 7, 4), (2, 7, 6, 6), (10, 6, 4, 6)], 'R': [(0, 1, 6, 5), (8, 0, 6, 4), (0, 8, 4, 6), (6, 6, 7, 6)],
                           'T': [(0, 1, 6, 5), (8, 0, 5, 4), (1, 8, 5, 5), (8, 6, 6, 6)]}[f.kind]:
            f.stone(x, y, w, h, -1, 'ink')
        f.dots({'L': [(5, 5), (6, 5), (6, 6), (9, 5)], 'R': [(6, 5), (7, 5), (5, 6), (4, 7)], 'T': [(6, 6), (7, 5), (7, 7), (6, 5)]}[f.kind], 0, '=butter')
        return
    fill(f, 0, 'crimson')
    f.rect(2, 2, 4, 3, 1, 'crimson')
    f.rect(9, 9, 4, 3, 1, 'crimson')
    pts = {'L': [(0, 11), (4, 8), (6, 9), (9, 4), (13, 3)], 'R': [(0, 3), (5, 5), (7, 9), (13, 11)], 'T': [(1, 13), (5, 8), (9, 6), (12, 0)]}[f.kind]
    f.line([(x, min(13, y + 1)) for x, y in pts], 0, '=orange', 2)
    f.line(pts, 0, '=butter')
    f.line([pts[2], (pts[2][0] + 3, 13)], 0, '=orange')


@pat('limewash')
def p_limewash(f, l):
    for x, y, w in ((1, 8, 3), (5, 8, 5), (2, 11, 5), (8, 11, 2)) if f.kind == 'L' else ((7, 3, 4), (6, 6, 2), (9, 6, 4)) if f.kind == 'R' else ():
        f.rect(x, y, w, 2, 0, 'clay')


@pat('logs')
def p_logs(f, l):
    if f.kind == 'T':
        m = 'sand' if l['base'] == 'walnut' else 'tan' if l['base'] == 'oak' and l['overlay'] == 'none' else 'cream'
        rings(f, [(1, 0, 'walnut'), (2, 0, m), (1, -1, m), (2, 0, m), (1, -1, m)])
        return
    fill(f, 0)
    for x, y, h in ((1, 0, 9), (4, 4, 10), (7, 0, 6), (8, 7, 7), (11, 2, 12)):
        f.rect(x, y, 1, h, -1)
        f.rect(x + 1, y, 1, h - 2, 1) if x in (4, 11) else None


@pat('marble')
def p_marble(f, l):
    plate(f)
    pts = {'L': [(3, 0), (5, 4), (4, 8), (7, 13)], 'R': [(9, 0), (7, 5), (10, 9), (9, 13)], 'T': [(0, 9), (6, 8), (8, 4), (13, 3)]}[f.kind]
    f.line(pts, -1)
    f.line({'L': [(5, 4), (10, 9), (10, 13)], 'R': [(7, 5), (2, 8), (3, 13)], 'T': [(6, 8), (9, 13)]}[f.kind], -1)
    f.line({'L': [(4, 6), (4, 9)], 'R': [(9, 7), (10, 10)], 'T': [(7, 6), (8, 4)]}[f.kind], 0, 'sand')


@pat('metal')
def p_metal(f, l):
    if l['id'] == 'verdigris':
        f.mat = 'green'
        fill(f, 0)
        for x, y, w, h in ((3, 6, 5, 4), (8, 8, 3, 4), (10, 2, 2, 2)):
            f.rect(x, y, w, h, 0, 'clay')
        f.rect(2, 2, 4, 1, 0, 'cyan')
        f.rect(2, 3, 1, 2, 0, 'cyan')
    else:
        plate(f)
        f.line([(3, 9), (9, 3)], 1)
        f.line([(6, 10), (10, 6)], 1)
    f.dots([(1, 1), (12, 1), (1, 12), (12, 12)], -1)


@pat('mosaic')
def p_mosaic(f, l):
    fill(f, -1, 'steel')
    for i in range(2):
        for j in range(2):
            m = l['base'] if (i + j) % 2 else 'plum' if l['base'] == 'granite' else 'steel'
            f.rect(i * 7, j * 7, 6, 6, 0, m)
            f.rect(i * 7 + 1, j * 7 + 1, 2, 1, 1, m)


@pat('nodule')
def p_nodule(f, l):
    P['cobble'](f, l)


@pat('painted')
def p_painted(f, l):
    fill(f, 0)
    for x in (4, 9):
        f.rect(x, 0, 1, 14, -2)
    for x, y, h in (((1, 0, 3), (6, 10, 4), (12, 5, 4)) if f.kind == 'L' else ((2, 9, 5), (7, 0, 4), (11, 11, 3)) if f.kind == 'R' else ((1, 8, 3), (7, 2, 4), (12, 9, 3))):
        f.rect(x, y, 1, h, 0, 'oak')


@pat('pantile', 'shingles')
def p_pantile(f, l):
    fill(f, 0)
    r = l['pattern'] == 'pantile'
    for k, y in enumerate((0, 5, 10)):
        o = 2 if k % 2 else 0
        f.rect(0, y, 14, 1, 1)
        for x in range(-2 + o, 14, 5):
            for i in range(1 if not r else 1):
                if 0 <= x < 14:
                    f.rect(x, y, 1, 4, -2 if not r else -1)
            if r:
                for q, z in ((0, 3), (4, 3), (1, 4), (2, 4), (3, 4)):
                    if 0 <= x + 1 + q < 14 and y + z < 14 and q < 4:
                        f.dot(x + 1 + q, y + z, -2)
        if not r and y < 10:
            f.rect(0, y + 4, 14, 1, -2)


@pat('parquet')
def p_parquet(f, l):
    f.mat = l['top'] if f.kind == 'T' and l['top'] == 'walnut' else f.mat
    s7 = 7
    for j in range(2):
        for i in range(2):
            v = (i + j + (f.kind == 'R')) % 2
            f.rect(i * s7, j * s7, 7, 7, 0 if v or l['base'] == 'tan' or f.kind == 'R' else -1)
            for k in ((2, 5) if f.s == 1 else (1.5, 4)):
                f.rect(i * s7 + (k if v else 0), j * s7 + (0 if v else k), 1 if v else 7, 7 if v else 1, -1 if v or l['base'] == 'tan' or f.kind == 'R' else -2)


@pat('plain')
def p_plain(f, l):
    plate(f)
    if l['base'] == 'clay' and l['overlay'] == 'bands':
        f.line([(0, 5), (4, 4), (8, 6), (13, 4)], -1)
        f.line([(2, 13), (5, 9), (4, 5)], -1)
        f.line([(8, 6), (10, 13)], -1) if f.kind != 'T' else None
    elif l['overlay'] == 'speckle':
        f.rect(3, 9, 2, 1, -1)
        f.rect(9, 5, 2, 1, -1)


@pat('plaster')
def p_plaster(f, l):
    plate(f)
    if f.kind != 'T':
        f.rect(0, 10, 14, 1, -1)
        f.rect(0, 11, 14, 3, -1 if f.kind == 'L' else 0)
        f.rect(0, 11, 14, 1, 1)
        f.rect(0, 12, 14, 2, 0)
    f.rect(3, 4, 3, 1, 1)


@pat('reed')
def p_reed(f, l):
    m = 'gold'
    f.mat = m
    if f.kind == 'T':
        fill(f, 0, m)
        for x, y in ((1, 2), (5, 5), (9, 1), (3, 9), (10, 9), (7, 11)):
            f.rect(x, y, 1, 3, -1, m)
        return
    fill(f, 0, m)
    for y in (0, 5, 10):
        f.rect(0, y, 14, 1, 1, m)
        for x in range(14):
            q = (x + y) % 4
            if q == 0:
                f.rect(x, y + 1, 1, 4, -1, m)
            elif q != 2:
                f.dot(x, min(13, y + 4), -2, m)


@pat('quartz')
def p_quartz(f, l):
    fill(f, -1, 'orchid')
    fill(f, 0, 'orchid')
    for x, y, w in (((1, 6, 4), (5, 2, 5), (10, 7, 3)) if f.kind != 'R' else ((1, 7, 3), (4, 2, 5), (9, 5, 4))):
        f.rect(x, y + 1, w, 13 - y, 0, 'pale')
        f.rect(x + w // 2, y, 1, 1, 0, 'pale')
        f.rect(x + w - 1 - (w > 4), y + 1, 1 + (w > 4), 13 - y, -1, 'pale')
        f.rect(x, y + 2, 1, 5, 1, 'pale')


@pat('ripple', 'trowel')
def p_ripple(f, l):
    for y in (2, 6, 10):
        for x in range(14):
            d = (0, 0, 1, 1, 1, 1, 0)[(x + (3 if f.kind == 'R' else y)) % 7]
            f.dot(x, y + d, -1)


@pat('rune')
def p_rune(f, l):
    P['stone'](f, dict(l))
    f.line({'L': [(8, 0), (8, 6), (5, 7), (5, 13)], 'R': [(5, 0), (5, 7), (5, 13)], 'T': [(6, 0), (6, 5), (9, 8), (9, 13)]}[f.kind], 0, '=cyan')
    f.line({'L': [(5, 6), (0, 6)], 'R': [(6, 5), (13, 5)], 'T': [(0, 8), (6, 8)]}[f.kind], 0, '=cyan')


@pat('scallop')
def p_scallop(f, l):
    P['pantile'](f, dict(l, pattern='pantile'))


@pat('sea_brick')
def p_sea(f, l):
    f.mat = 'teal'
    fill(f, 0, 'teal')
    bricks(f, (-2, 'teal'))
    f.rect(2, 2, 3, 1, 0, 'sky')
    f.rect(9, 7, 3, 1, 0, 'sky')


@pat('slab')
def p_slab(f, l):
    plate(f)
    if l['id'] == 'whetstone' and f.kind != 'T':  # two kinds of grit in one stone
        f.rect(0, 8, 14, 6, 1)
    f.line([(2, 8), (8, 2)], 1, w=2)
    f.line([(6, 9), (10, 5)], 1)
    f.rect(0, 13, 14, 1, -1) if f.kind != 'T' else None


@pat('snow')
def p_snow(f, l):
    if f.kind == 'T':
        f.rect(3, 4, 4, 1, -1)
        f.rect(8, 9, 3, 1, -1)
        return
    f.lit = False
    d = (3, 4, 5, 5, 4, 3, 3, 4, 6, 6, 5, 4, 3, 3)
    for x in range(14):
        f.rect(x, 0, 1, d[x], 1)
    f.rect(3, 10, 4, 1, -1)
    f.rect(9, 12, 3, 1, -1)


@pat('strata')
def p_strata(f, l):
    if f.kind == 'T':
        f.line([(0, 4), (5, 5), (9, 3), (13, 4)], -1)
        f.line([(2, 10), (7, 9), (12, 11)], -1)
        return
    f.rect(0, 0, 14, 4, 0)
    for y, o in ((4, 0), (9, 1)):
        a = [(0, y), (4, y), (5, y + 1), (9, y + 1), (10, y), (13, y)] if o ^ (f.kind == 'R') else [(0, y + 1), (6, y), (13, y)]
        f.line(a, -2 if l['base'] != 'x' else -1)
        f.line([(x, y + 1) for x, y in a], 1)
    f.rect(8, 5, 1, 4, -2)


@pat('straw')
def p_straw(f, l):
    P['reed'](f, l)


@pat('starfield', 'aurora', 'tide', 'sunburst', 'gem', 'moon')
def p_gem(f, l):
    k = l['pattern']
    if k == 'starfield':
        fill(f, -1 if f.kind == 'T' else 0, 'navy')
        f.line([(1, 11), (11, 1)], 0, 'plum', 3)
        f.dots([(3, 3), (10, 10), (11, 6), (4, 10)], 0, '=white')
        f.rect(6, 6, 2, 2, 0, '=white')
        f.dots([(5, 6), (8, 7), (7, 5), (6, 8)], 0, '=butter')
    elif k == 'aurora':
        fill(f, 0, '=night')
        for x in range(14):
            y = 3 + (0, 0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 2, 1)[x if f.kind != 'R' else 13 - x]
            for h, m in ((3, '=lime'), (2, '=cyan'), (1, '=orchid')):  # one hanging curtain of light
                f.rect(x, y, 1, h, 0, m)
                y += h
        f.dots([(3, 1), (11, 12), (4, 12)], 0, '=white')
    elif k == 'tide':
        if f.kind == 'T':
            fill(f, 0, 'sky')
            f.line([(1, 4), (4, 3), (7, 5), (12, 3)], 0, '=white')
            f.line([(2, 9), (6, 10), (11, 8)], 0, '=white')
            return
        fill(f, 0, 'sky')
        for x in (2, 6, 10):
            f.rect(x, 3, 1, 9, 1, 'sky')
            f.rect(x + 2, 4, 1, 8, -1, 'sky')
        f.rect(0, 1, 14, 2, 0, '=white')
        f.dots([(2, 3), (3, 3), (7, 3), (11, 3), (11, 4)], 0, '=white')
        f.rect(0, 11, 14, 3, 0, '=cyan')
        f.dots([(1, 11), (4, 12), (5, 11), (8, 11), (9, 12), (12, 11)], 0, '=white')
    elif k == 'sunburst':
        fill(f, 0, 'sand')
        for a, b in (((7, 7), (7, 1)), ((7, 7), (1, 7)), ((7, 7), (12, 7)), ((7, 7), (7, 12)), ((7, 7), (2, 2)), ((7, 7), (12, 2)), ((7, 7), (2, 12)), ((7, 7), (12, 12))):
            f.line([a, b], -1, 'sand')
        f.rect(4, 4, 6, 6, 0, '=gold')
        f.rect(5, 5, 4, 4, 0, '=butter')
        f.dot(5, 5, 0, '=white')
    elif k == 'moon':
        fill(f, 0, 'slate')
        if f.kind == 'T':
            rings(f, [(2, 0, 'slate'), (10, 0, '=sky')])
            f.rect(4, 4, 6, 6, 0, '=cyan')
            f.rect(5, 5, 2, 2, 0, '=white')
            return
        f.rect(3, 4, 8, 10, 0, '=navy')
        f.rect(4, 3, 6, 1, 0, '=navy')
        f.rect(6, 3, 2, 8, 0, '=cyan')
        f.rect(6, 4, 1, 6, 0, '=white')
        f.rect(3, 11, 8, 3, 0, '=sky')
        f.rect(4, 11, 6, 1, 0, '=white')
        f.dots([(1, 3), (12, 7), (1, 10)], -1, 'slate')
    elif l['id'] == 'sevenfold':
        ms = ['=rose', '=gold', '=butter', '=lime', '=cyan', '=sky', '=orchid']
        o = {'T': 0, 'L': 2, 'R': 4}[f.kind]
        for y in range(f.n):
            for x in range(f.n):
                f.put(x, y, 0, ms[(int((x + y) / f.s / 4) + o) % 7])
        f.line([(2, 6), (6, 2)], 0, '=white')
    else:
        m = l['base']
        d = {'navy': 'cyan', 'silver': 'white'}.get(m, l['detail'])
        if m == 'navy':
            m = 'sky' if False else 'navy'
        n = f.n
        for y in range(n):
            for x in range(n):
                q = min(x, y, n - 1 - x, n - 1 - y)
                if q < 4 * f.s:  # four slanted facets
                    t = 1 if y == q or x == q else -1
                    t = 0 if (x == q) ^ (y == q) and x == q else t
                    f.put(x, y, t, m)
        f.rect(4, 4, 6, 6, 0, m)
        f.rect(5, 5, 4, 4, 1, m) if l['id'] != 'stillfrost' else None
        f.line([(5, 7), (7, 5)], 2, m)


@pat('tilled')
def p_tilled(f, l):
    if f.kind == 'T':
        for x in (0, 5, 10):
            f.rect(x, 0, 3, 14, 0)
            f.rect(x + 3, 0, 2, 14, -1)
            for y in (2, 9):
                f.rect(x + 1, y + x // 5, 1, 2, 0, 'green')
        return
    f.stone(2, 5, 3, 2, 0, 'oak', nip=False)
    f.stone(9, 9, 3, 2, 0, 'oak', nip=False)
    f.dots([(7, 3), (3, 11), (12, 4)], -1)


@pat('timber')
def p_timber(f, l):
    fill(f, 0)
    m = 'walnut' if f.kind != 'T' else 'oak'
    if f.kind == 'T':
        rings(f, [(2, -1, 'oak'), (10, 0)])
        f.rect(6, 0, 2, 14, -1, 'oak')
        return
    f.line([(2, 11), (11, 2)] if f.kind == 'L' else [(2, 2), (11, 11)], 0, m, 2)
    f.rect(0, 0, 14, 2, 1, m)
    f.rect(0, 12, 14, 2, 0, m)
    f.rect(0, 0, 2, 14, 0, m)
    f.rect(12, 0, 2, 14, 0, m)


@pat('toadstool')
def p_toadstool(f, l):
    f.mat = 'red'
    if f.kind == 'T':
        for x, y, w in ((2, 3, 3), (8, 2, 2), (7, 7, 4), (2, 10, 2)):
            f.rect(x, y, w, w, 0, 'white')
        return
    f.rect(0, 9, 14, 5, 0, 'cream')
    f.rect(0, 8, 14, 1, -1)
    for x in (2, 6, 10):
        f.rect(x, 9, 1, 3, -1, 'cream')
    f.rect(3, 2, 3, 3, 0, 'white')
    f.rect(10, 4, 2, 2, 0, 'white')


# ---- carved blocks: every one its own cut
def frame(f, l, deep=-1):
    rings(f, [(1, 0), (1, 0), (10, deep)])
    f.rect(2, 11, 10, 1, 1)


@pat('relief')
def p_relief(f, l):
    frame(f, l)
    f.rect(4, 4, 6, 6, 0)
    f.rect(4, 4, 6, 1, 1)
    f.rect(6, 6, 2, 2, -1)


@pat('tracery')
def p_tracery(f, l):
    fill(f, 0)
    for x in (2, 8):
        f.rect(x, 4, 4, 8, -2)
        f.rect(x + 1, 3, 2, 1, -2)
        f.rect(x, 12, 4, 1, 1)


@pat('chevron')
def p_chevron(f, l):
    fill(f, 0)
    for k in (2, 7):
        for x in range(14):
            y = k + abs((x % 7) - 3)
            f.dot(x, y, -1)
            f.dot(x, y + 1, -1 if f.s == 1 and f.kind == 'T' else -2)
    f.rect(0, 0, 14, 1, 1)
    f.rect(0, 13, 14, 1, -1)


@pat('spiral')
def p_spiral(f, l):
    fill(f, 0)
    f.line([(2, 2), (11, 2), (11, 11), (2, 11), (2, 5), (8, 5), (8, 8), (5, 8)], -1)


@pat('fluted')
def p_fluted(f, l):
    fill(f, 0)
    for x in (2, 6, 10):
        f.rect(x, 3, 2, 9, -1)
        f.rect(x + 2, 3, 1, 9, 1)
    if f.kind != 'T':
        f.rect(0, 1, 14, 1, -1)


@pat('fleur', 'leafboss')
def p_boss(f, l):
    frame(f, l)
    for i, w in enumerate((2, 4, 6, 8, 8, 6, 4, 2) if l['pattern'] == 'fleur' else (4, 6, 8, 8, 8, 8, 6, 4)):
        f.rect(7 - w / 2, 3 + i, w, 1, 1 if i < 3 else 0)
    f.rect(6, 6, 2, 2, -1)


@pat('diaper')
def p_diaper(f, l):
    P['brick'](f, l)
    f.rect(2, 2, 10, 10, -2)
    f.rect(3, 3, 8, 8, 0)
    f.rect(3, 3, 8, 1, 1)
    f.rect(5, 5, 4, 4, -1)


@pat('vinescroll')
def p_vine(f, l):
    rings(f, [(1, 0), (1, -1), (10, 0)])
    f.line([(4, 11), (4, 8), (9, 6), (9, 3)], -1)
    for x, y in ((6, 9), (5, 4), (8, 9)):
        f.rect(x, y, 2, 2, -1)


@pat('knotwork')
def p_knot(f, l):
    fill(f, -1)
    for x, y in ((1, 1), (6, 6)):
        rings(f, [(1, 1), (1, 0), (3, -1)], x=x, y=y, w=7)
    f.rect(9, 2, 3, 3, 0)
    f.rect(2, 9, 3, 3, 0)


@pat('sunwheel')
def p_sunwheel(f, l):
    frame(f, l)
    f.rect(6, 2, 2, 10, 0)
    f.rect(2, 6, 10, 2, 0)
    f.line([(3, 3), (10, 10)], 0)
    f.line([(10, 3), (3, 10)], 0)
    f.rect(5, 5, 4, 4, 1)


@pat('panel')
def p_panel(f, l):
    rings(f, [(2, 0), (1, -2), (8, 0)])
    f.rect(3, 3, 8, 1, 1)
    f.rect(6, 4, 1, 7, -1)
    f.rect(9, 4, 1, 7, -1)


@pat('trellis')
def p_trellis(f, l):
    f.mat = 'oak'
    fill(f, 0, 'oak')
    if f.kind != 'L':
        return
    for x in (2, 10):
        for y in (2, 10):
            f.rect(x, y, 6, 6, -2, 'oak')
    for x, y, w in ((1, 1, 4), (9, 0, 5), (14, 6, 4), (0, 9, 4), (7, 8, 4), (13, 15, 4)):
        f.rect(x, y, w, 3, 0, 'green')
        f.rect(x, y, w - 1, 1, 1, 'green')
    for x, y in ((4, 4), (11, 10)):
        f.rect(x, y, 5, 3, 0, 'plum')
        f.rect(x + 1, y + 3, 3, 2, 0, 'plum')
        f.rect(x + 1, y + 1, 2, 1, 1, 'plum')


# ---- overlays
def over(*names):
    def deco(f):
        for n in names:
            OVER[n] = f
        return f
    return deco


@over('speckle')
def o_speckle(f, l):
    if l['base'] == 'granite':
        f.dots({'L': [(6, 2), (3, 12), (10, 10)], 'R': [(4, 5), (11, 11), (8, 2)], 'T': [(2, 6), (9, 3), (6, 11)]}[f.kind], 0, 'rose')
        f.dots({'L': [(3, 3), (11, 2), (2, 10), (9, 11), (12, 9)], 'R': [(2, 3), (10, 2), (9, 10), (2, 11), (12, 8)], 'T': [(3, 4), (10, 2), (4, 11), (11, 11), (9, 7)]}[f.kind], 0 if f.kind != 'R' else 0, 'plum')


@over('veins')
def o_veins(f, l):
    if l['pattern'] == 'brick':
        f.dots([(2, 2), (3, 2), (10, 7), (11, 8)], -1)


@over('bands')
def o_bands(f, l):
    if l['pattern'] == 'stone' and l['base'] == 'slate':
        f.rect(2, 3, 4, 1, 0, 'navy')
        f.rect(9, 10, 4, 1, 0, 'navy')
    elif l['base'] == 'cream':
        f.rect(2, 3, 3, 1, -1)


@over('moss', 'overgrown')
def o_moss(f, l):
    if f.kind == 'T':
        for x, y, w, h in ((0, 0, 6, 5), (5, 0, 4, 3), (0, 5, 4, 4), (8, 7, 6, 7), (6, 10, 3, 4), (11, 4, 3, 3)):
            f.rect(x, y, w, h, 0, 'green')
        f.dots([(2, 2), (11, 9), (9, 12)], -1, 'green')
        return
    d = (4, 5, 5, 3, 2, 0, 0, 0, 2, 3, 5, 6, 4, 3)
    for x in range(14):
        h = d[x if f.kind == 'L' else (x + 5) % 14]
        f.rect(x, 0, 1, h, 0, 'green')
        if h:
            f.dot(x, 0, 1, 'green')
    for x, y, w in (((1, 11, 4), (8, 9, 3)) if f.kind == 'L' else ((9, 10, 4), (3, 12, 3))):
        f.rect(x, y, w, 2, 0, 'green')
        f.dot(x, y, 1, 'green')


@over('lichen')
def o_lichen(f, l):
    for x, y in ((1, 2), (9, 1), (6, 8), (11, 9), (1, 11)):
        f.rect(x, y, 3, 2, 0, 'green')
        f.dot(x, y, 1, 'green')


@over('weathered')
def o_weathered(f, l):
    if l['id'] == 'verdigris':
        return
    if l['pattern'] == 'brick':
        f.rect(1, 1, 4, 2, 1)
        f.rect(8, 11, 4, 2, 1)
        return
    f.rect(2, 2, 3, 1, 1)
    f.rect(2, 3, 1, 2, 1)
    f.rect(9, 9, 3, 2, 1)
    f.line([(8, 0), (7, 3), (9, 6)], -2)
    f.line([(4, 13), (5, 10), (3, 8)], -2)


@over('silvered')
def o_silvered(f, l):
    pass


@over('frost', 'rime')
def o_rime(f, l):
    if l['pattern'] == 'crystal':
        return
    if f.kind == 'T':
        fill(f, 0, 'white')
        f.rect(3, 4, 4, 1, -1, 'white')
        f.rect(8, 9, 4, 1, -1, 'white')
        return
    f.lit = False
    d = (3, 5, 7, 4, 3, 3, 6, 4, 3, 5, 8, 5, 3, 4)
    for x in range(14):
        h = d[x if f.kind == 'L' else (x + 4) % 14]
        f.rect(x, 0, 1, h, 1, 'white')
        f.dot(x, h - 1, 0, 'white')


@over('embers')
def o_embers(f, l):
    if l['pattern'] == 'stone':  # one thin vein over the light grey stones
        pts = {'L': [(0, 4), (4, 6), (7, 11), (13, 9)], 'R': [(0, 9), (5, 7), (8, 2), (13, 4)], 'T': [(1, 10), (5, 8), (8, 9), (12, 3)]}[f.kind]
        f.line(pts, 0, '=orange', 2)
        f.line(pts, 0, '=gold')
        return
    n = 0
    for y in range(f.n):
        for x in range(f.n):
            m, t = f.c[y][x]
            if t == -2 or m in ('mortar', 'cream', 'steel') or (t == -1 and l['pattern'] == 'brick'):
                f.put(x, y, 0, '=gold' if ((x // f.s) * 3 + (y // f.s) * 5) % 11 < 3 else '=orange')


@over('gilt')
def o_gilt(f, l):
    for x, y in ((0, 0), (13, 0), (0, 13), (13, 13)):
        for i in range(5):
            for j in range(5 - i):
                f.dot(abs(x - i), abs(y - j), 0 if i + j < 4 else -1, 'frame')


@over('fireflies')
def o_fireflies(f, l):
    f.dots([(3, 2), (10, 4), (5, 9), (12, 11)], 0, '=butter')


# ---- shapes: boxes (a0, a1, b0, b1, h0, h1) in units; a runs down-right, b down-left, h up
SHAPES = {
    'cube': [(0, 14, 0, 14, 0, 14)],
    'stairs': [(0, 14, 0, 14, 0, 7), (0, 14, 0, 7, 7, 14)],
    'slab': [(0, 14, 0, 14, 0, 7)],
    'post': [(0, 8, 0, 8, 0, 20)],
    'fence': [(0, 3, 0, 3, 0, 17), (13, 16, 0, 3, 0, 17), (3, 13, 1, 2, 11, 14), (3, 13, 1, 2, 4, 7)],
    'pane': [(0, 18, 0, 2, 0, 18)],
    'trellis': [(0, 18, 0, 2, 0, 18)],
    'crowned': [(0, 12, 0, 12, 0, 12)],  # legendary: a little smaller, its crown stands on it
}


# the crown of a legendary block: three pointed shards standing on the top. Columns from left to right: (height, colour)
CROWN = {'hearthstar': ('orange', 'butter', 'gold'), 'moonwell': ('sky', 'white', 'cyan'), 'sevenfold': ('rose', 'butter', 'cyan')}
RAINBOW = ['butter', 'lime', 'cyan', 'sky', 'orchid', 'rose', 'orange', 'gold']


SHADE = {'butter': 'gold', 'white': 'silver', 'gold': 'orange', 'orange': 'rust', 'sky': 'navy', 'cyan': 'sky', 'rose': 'crimson'}


SHARDS = ((-6, 1, 6, 4), (5, 1, 6, 4), (-1, 3, 10, 6))  # middle, foot, height, width


def crown(px, s, cx, cy, cols, shards=SHARDS):
    """cx, cy = the middle of the top face; every shard has its own dark rim, so it stands off the block"""
    for (dx, dy, h, w), c in zip(shards, (cols[0], cols[2], cols[1])):
        body = {}
        for j in range(h):
            half = min(w, 2 * (j // 2 + 1)) if j < h - 1 else w - 2  # j = 0 is the point, the foot is cut
            for i in range(half):
                body[dx - half // 2 + 1 + i, dy - h + j] = SHADE[c] if i >= half // 2 else c
        rim = {(x + i, y + j): 'ink' for x, y in body for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))}
        for (x, y), col in {**rim, **body}.items():
            for a in range(s):
                for b in range(s):
                    px[cx + x * s + a, cy + y * s + b] = col


def render(look, size=32):
    s = size // 32
    legend = look['rank'] == 'legendary'
    if look['id'] == 'ice_crystal':  # three ice points: the shrunk model read as an arrow
        px = {}
        crown(px, s, 0, 0, ('sky', 'cyan', 'sky'), ((-7, -1, 17, 8), (7, 0, 13, 8), (0, 2, 27, 10)))
        return framed(px, size)
    boxes = [tuple(v * s for v in b) for b in SHAPES['crowned' if legend else look['shape']]]
    units = 18 if look['shape'] in ('pane', 'trellis') else 14
    faces = {}
    for k in 'TLR':
        f = faces[k] = Face(k, s, look['base'], units)
        P[look['pattern']](f, look)
        if look['overlay'] in OVER:
            OVER[look['overlay']](f, look)
    H = max(b[5] for b in boxes)
    A = max(b[1] for b in boxes)
    n, off = units * s, s if legend else 0
    px, face_of = {}, {}
    for y in range(-4, size + 4):
        for x in range(-size, size):
            sx, sy = x + .5, y + .75 - H
            hits = []  # (depth, side, u, v, rows under the top edge, columns from the front upright edge, from the other one)
            for a0, a1, b0, b1, h0, h1 in boxes:
                a, b = sy + h1 + sx / 2, sy + h1 - sx / 2
                if a0 <= a < a1 and b0 <= b < b1:
                    hits.append((a + b + h1, 'T', a, b, 9, 9, 9))
                a = sx + b1  # left side, b = b1
                h = (a + b1) / 2 - sy
                if a0 <= a < a1 and h0 < h <= h1:
                    hits.append((a + b1 + h, 'L', a, H - h, h1 - h, a1 - a, a - a0))
                b = a1 - sx  # right side, a = a1
                h = (a1 + b) / 2 - sy
                if b0 < b <= b1 and h0 < h <= h1:
                    hits.append((a1 + b + h, 'R', b1 - b, H - h, h1 - h, b1 - b, b - b0))
            if not hits:
                continue
            _, k, u, v, row, front, _ = max(hits)
            f = faces[k]
            mat, t = f.c[(int(v) + off) % n][(int(u) + off) % n]
            if k != 'T' and t == 0 and mat == f.mat and (f.lit and row < 1 or k == 'L' and f.edge and front < 1):
                t = 1
            if look['frame'] == 'gold' and k != 'T' and (row < s or front < s):
                mat, t = 'frame', 0
            px[x, y] = colour(mat, t, k)
            face_of[x, y] = k
    N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
    for _ in range(s if look['frame'] else 0):  # the rank line: silver, gold or all colours, just inside the dark rim
        todo = [p for p in face_of if any((p[0] + i, p[1] + j) not in face_of for i, j in N4)]
        for x, y in todo:
            k = face_of.pop((x, y))
            if legend:
                px[x, y] = RAINBOW[int((math.atan2(y - 12 * s, x) / math.tau + 1) * 8) % 8]
            else:
                px[x, y] = colour('edge' if look['frame'] == 'silver' else 'frame', 0, k)
    inside = set(px)
    if legend:
        crown(px, s, 0, 6 * s, CROWN[look['id']])
    for p in [p for p, c in px.items() if c != 'ink' or p in inside]:
        for i, j in N4:
            px.setdefault((p[0] + i, p[1] + j), 'ink')
    return framed(px, size)


def framed(px, size):
    """the picture in the middle of its square"""
    x0, x1 = min(p[0] for p in px), max(p[0] for p in px)
    y0, y1 = min(p[1] for p in px), max(p[1] for p in px)
    out = Image.new('RGBA', (size, size))
    for (x, y), c in px.items():
        out.putpixel((x - x0 + (size - (x1 - x0 + 1)) // 2, y - y0 + (size - (y1 - y0 + 1)) // 2), RGB[c] + (255,))
    return out




def looks():
    out = subprocess.run(['node', '--import', 'tsx', '--import', Path(__file__).with_name('assets.mjs').as_uri(), str(Path(__file__).with_name('looks.ts'))], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    ls = json.loads(out)
    for l in ls:
        if l['pattern'] == 'hawser':
            l['shape'] = 'post'
        if l['id'] in ('brick', 'brick_stairs', 'brick_slab', 'brick_post'):
            l['base'] = 'brick'
        elif l['id'] in ('ember_slate', 'rimed_slate'):
            l['pattern'] = 'strata'  # slate lies in layers; else it is the same picture as stone
        elif l['id'] == 'cinder':
            l['base'] = 'walnut'  # burnt brown, not the blue-black of flint
        elif l['id'] in ('stone', 'ember_stone', 'stone_stairs', 'stone_slab', 'stone_post'):
            l['base'] = 'steel'  # plain stone is the light grey one, slate the dark one
        elif l['base'] == 'rose' and l['shape'] != 'model':
            l['base'] = 'salt' if l['id'] == 'rock_salt' else 'granite'
        l['frame'] = {'rare': 'silver', 'ultra_rare': 'gold', 'legendary': 'gold'}.get(l['rank'])
    return ls


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--'))
    out = Path(opt.get('out', ICONS))
    out.mkdir(parents=True, exist_ok=True)
    for l in looks():
        if l['model'] or args and l['id'] not in args:
            continue
        render(l).save(out / f"{l['id']}.png")
        if 'big' in opt:
            Path(opt['big']).mkdir(parents=True, exist_ok=True)
            render(l, 64).save(Path(opt['big']) / f"{l['id']}.png")
