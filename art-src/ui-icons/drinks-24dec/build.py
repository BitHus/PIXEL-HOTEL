"""DRINK ICONS (24 Dec): 23 drinks and their three cask tiers as real pixel icons, 32 x 32, Endesga 32, 1 px dark outline, light top-left.
The vessel is the one the 3D carry model has (fx/iconBakeList.ts DRINK_CHARMS); the drink's own colour fills most of the picture and one big
garnish breaks the silhouette, so each drink reads at 20 px. Run: python art-src/ui-icons/drinks-24dec/build.py <outdir>"""
import json, os, re, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', '..')
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for n, h in zip(NAMES, HEX)}
INK = 'ink'
KEY = {'r': 'red', 'R': 'crimson', 'o': 'orange', 'g': 'gold', 'b': 'butter', 'l': 'lime', 'G': 'green', 'F': 'forest', 'w': 'white', 'c': 'cyan',
       's': 'sky', 'n': 'navy', 'p': 'plum', 'q': 'orchid', 'm': 'rose', 'k': 'dusk', 'K': 'night', 'S': 'silver', 't': 'steel', 'd': 'slate',
       'C': 'cream', 'O': 'oak', 'W': 'walnut', 'y': 'clay', 'a': 'sand', 'x': 'ink'}
# One garnish per drink; the ink ring around it is added by stamp().
GARNISH = {
    'berry': ['...GG...', '..Gl....', '.rrG.rr.', 'rmrRrmrR', 'rrrRrrrR', '.rRR.RR.'],
    'pumpkin': ['...GF...', '..oGo...', '.oogoog.', 'oggogooy', 'ogoogooy', 'oogoogoy', '.yoyoy..'],
    'flame': ['...o....', '..oo..o.', '.oro.oo.', '.orroor.', 'orgrorgr', 'orgbbgor', '.rgbbgr.'],
    'moon': ['..bbb...', '.bbb....', 'bbb.....', 'bbb.....', 'bbbg..g.', '.gbbgg..', '..ggg...'],
    'carrot': ['.....lG.', '...lGG..', '...oGFG.', '..ogo...', '.ogoo...', 'oooy....', 'oy......'],
    'ice': ['.wwwww..', 'wccccs..', 'wcwccs..', 'wccccs..', 'wccccs..', '.sssss..'],
    'pine': ['...G....', '..GlG...', '.GlGFF..', '..GlGr..', '.GlGFrr.', 'GlGFFFr.'],
    'leaf': ['....lll.', '..llGGl.', '.lGGlGl.', 'lGGlGGF.', 'lGlGGF..', 'GlGFF...', 'F.......'],
    'grain': ['....b...', '...bgb..', '..bgbg..', '...bgbg.', '.bgbgb..', '..bgg...', '...g....'],
    'squash': ['....GG..', '...oo...', '..oga...', '..ooo...', '.ogooo..', 'oggoooy.', 'ogooooy.', '.oyyy...'],
    'plum': ['...GG...', '..WG....', '.qqpqp..', 'qmqpppp.', 'qqqpppp.', 'qqppppp.', '.ppppp..'],
    'root': ['..G.lG..', '...GG...', '..rrro..', '.rmrroR.', '.rrroR..', '..rRR...', '...R....'],
    'hop': ['...F....', '..lFl...', '.lblGl..', 'lblGlGG.', 'lGlGGlG.', '.lGlGG..', '..GGG...'],
    'mint': ['.ll..ll.', 'lGGllGGl', 'lGlGGlGl', '.GGllGG.', '..lGGl..', '..GllG..', '...GG...'],
    'kelp': ['.F..F...', '.FG.FG..', '..FGFG..', '.FGF.FG.', '.FG.FGG.', '..FGFG..', '..FGG...'],
    'coal': ['..kkd...', '.kdddk..', 'kdSdkkK.', 'kddkkKK.', 'kkkKoKK.', '.KKKKK..'],
    'comb': ['.ggggg..', 'gbbgbbg.', 'gbbgbbg.', '.ggggg..', 'gbbgbbg.', 'gwbgbbg.', '.ggggg..'],
    'bramble': ['...GG...', '..lG....', '.qpqp...', 'qmpqpp..', 'pqppqp..', '.qpqpp..', '..ppp...'],
    'glow': ['..www...', '.wcccs..', 'wcwccss.', 'ccccsss.', '..SS....', '..Sw....'],
    'crown': ['b..b..b.', 'bg.b.gb.', 'bbgbgbg.', 'brbqbrg.', 'gggggg..'],
}
# id: vessel, drink (light, mid, deep), foam (light, shade), garnish
SPEC = {
    'root_ale': ('glass', ('gold', 'orange', 'rust'), ('white', 'silver'), None),
    'briar_beer': ('glass', ('red', 'crimson', 'walnut'), ('white', 'silver'), 'berry'),
    'pumpkin_stout': ('glass', ('oak', 'walnut', 'outline'), ('cream', 'sand'), 'pumpkin'),
    'ember_stout': ('glass', ('dusk', 'night', 'ink'), ('gold', 'orange'), 'flame'),
    'moonmilk_porter': ('glass', ('orchid', 'plum', 'night'), ('white', 'silver'), 'moon'),
    'carrot_cider': ('pint', ('gold', 'orange', 'rust'), ('white', 'silver'), 'carrot'),
    'frost_cider': ('pint', ('cyan', 'sky', 'navy'), ('white', 'cyan'), 'ice'),
    'pinewarm_cider': ('pint', ('lime', 'green', 'forest'), ('cream', 'sand'), 'pine'),
    'sweetmead': ('goblet', ('gold', 'orange', 'rust'), None, 'comb'),
    'nettle_wine': ('goblet', ('lime', 'green', 'forest'), None, 'leaf'),
    'glowcap_tonic': ('flask', ('cyan', 'sky', 'navy'), None, 'glow'),
    'barley_bitter': ('glass', ('butter', 'gold', 'clay'), ('white', 'silver'), 'grain'),
    'harvest_porter': ('glass', ('clay', 'oak', 'walnut'), ('cream', 'sand'), 'squash'),
    'plum_wine': ('goblet', ('orchid', 'plum', 'night'), None, 'plum'),
    'emberroot_toddy': ('pint', ('rose', 'red', 'crimson'), ('butter', 'gold'), 'root'),
    'hedgerow_ale': ('glass', ('lime', 'green', 'forest'), ('white', 'silver'), 'hop'),
    'riverbank_cordial': ('pint', ('white', 'butter', 'gold'), ('white', 'silver'), 'mint'),
    'tidewater_sour': ('glass', ('cyan', 'sky', 'navy'), ('white', 'silver'), 'kelp'),
    'lampblack_ale': ('glass', ('slate', 'dusk', 'night'), ('sand', 'clay'), 'coal'),
    'golden_hive_ale': ('glass', ('white', 'butter', 'gold'), ('cream', 'sand'), 'comb'),
    'bramble_hop': ('pint', ('rose', 'orchid', 'plum'), ('white', 'skin'), 'bramble'),
    'gravelight_stout': ('glass', ('dusk', 'night', 'ink'), ('cyan', 'sky'), 'glow'),
    'kings_mead': ('horn', ('butter', 'gold', 'orange'), None, 'crown'),
}


class Pic:
    def __init__(self): self.p = {}
    def dot(self, x, y, c):
        if 0 <= x < 32 and 0 <= y < 32: self.p[(x, y)] = c
    def box(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.dot(x, y, c)
    def ring(self):
        """1 px ink around all that is there."""
        for (x, y) in list(self.p):
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in self.p: self.dot(x + dx, y + dy, INK)
    def stamp(self, rows, x0, y0):
        cells = {(x0 + x, y0 + y): KEY[ch] for y, r in enumerate(rows) for x, ch in enumerate(r) if ch != '.'}
        for (x, y) in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in cells: self.dot(x + dx, y + dy, INK)
        for (x, y), c in cells.items(): self.dot(x, y, c)


# The metal of the mug or cup tells the age (30 Dec, owner: built in, no thing stuck on): plain iron, bronze (aged), silver (vintage), gold (reserve).
# [light, mid, shade, deep]
METAL = {None: ('steel', 'slate', 'dusk', 'night'), 'aged': ('sand', 'clay', 'oak', 'walnut'), 'vintage': ('white', 'silver', 'steel', 'slate'),
         'reserve': ('butter', 'gold', 'clay', 'clay')}


def tankard(pic, tone, head, metal, wood):
    """The mugs from the sheets of 29 Dec in the drink's own colours: mug-glass.png (thick glass, iron bands, foam over the rim) for the beers,
    mug-wood.png (staves, two thin bands, one big window that is blue in the file) for the ciders and warm drinks."""
    im = Image.open(os.path.join(os.path.dirname(__file__), 'mug-wood.png' if wood else 'mug-glass.png')).convert('RGBA')
    name = {c: n for n, c in P.items()}
    li, mid, deep = tone
    for y in range(32):
        for x in range(32):
            c = im.getpixel((x, y))
            if not c[3]: continue
            n = name[c]
            if wood:
                if n == 'cyan': n = li
                elif n == 'sky': n = deep if x >= 17 or y >= 22 else mid
                elif n in ('white', 'silver', 'cream') and y <= 11: n = head[n != 'white' or x >= 18 or y >= 9]
            elif 5 <= x < 20 and 15 <= y <= 24 and n not in ('ink', 'white', 'silver', 'steel', 'slate', 'dusk', 'night'):
                if x in (5, 19): n = 'steel' if x > 5 else 'silver'  # the thick glass
                elif y <= 17 and n in ('butter', 'gold', 'clay', 'cream'): n = li
                elif n == 'crimson' and x > 14 or y >= 23: n = deep
                else: n = li if n in ('orange', 'cream') else mid
            elif n in ('white', 'silver') and x < 21 and (y <= 11 or y <= 16 and x <= 9): n = head[n == 'silver']
            if metal:
                hi, m, sh, _ = METAL[metal]
                if wood:  # the two bands and the handle
                    if metal == 'aged': hi, m, sh = 'cream', 'sand', 'rust'  # brighter bronze, else it drowns in the wood
                    if y in (12, 24) and n in ('steel', 'slate', 'dusk', 'silver'): n = hi if x < 15 else m
                    elif y in (13, 25) and x <= 21 and n in ('walnut', 'steel', 'slate', 'dusk', 'outline'): n = sh
                    elif x >= 23 and n in ('oak', 'walnut', 'tan', 'clay', 'outline'): n = hi if n in ('tan', 'clay') else m if n == 'oak' else sh if y >= 21 or x >= 26 else m
                elif x >= 21 or y >= 26 or (y >= 22 and (x <= 5 or x >= 19)) or 10 <= y <= 14 and x >= 9:  # the bands, the foot and the handle
                    if n in ('slate', 'dusk', 'night') or n in ('white', 'silver', 'steel') and y >= 12:
                        n = {'white': hi, 'silver': hi, 'slate': hi, 'steel': m, 'dusk': hi if x < 12 else m, 'night': sh}[n]
            pic.dot(x, y, n)


def goblet(pic, tone, _, metal):
    hi, li, sh, deep = METAL[metal]
    widths = [9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4]
    for i, w in enumerate(widths):
        y = 8 + i
        pic.box(14 - w, y, 14 + w, y, tone[1])
        pic.box(14 - w, y, 14 - w + 2, y, tone[0]); pic.box(14 + w - 3, y, 14 + w, y, tone[2])
    pic.box(5, 6, 23, 7, hi); pic.box(16, 7, 23, 7, li)
    pic.box(7, 10, 7, 14, 'white')
    pic.box(10, 19, 18, 19, li); pic.box(12, 20, 16, 20, li)
    pic.box(13, 21, 15, 25, li); pic.box(13, 21, 13, 25, hi); pic.box(12, 22, 16, 23, li); pic.dot(12, 22, hi)
    pic.box(10, 26, 18, 26, li); pic.box(7, 27, 21, 28, li); pic.box(7, 27, 13, 27, hi); pic.box(8, 29, 20, 29, sh)
    pic.ring()


def flask(pic, tone, _, metal):
    hi, li, sh, deep = METAL[metal]
    half = [5, 8, 9, 10, 11, 11, 12, 12, 12, 12, 11, 11, 10, 9, 7]
    for i, w in enumerate(half):
        y = 15 + i
        pic.box(15 - w, y, 15 + w, y, tone[1]); pic.box(15 - w, y, 15 - w + 2, y, tone[0]); pic.box(15 + w - 3, y, 15 + w, y, tone[2])
    pic.box(6, 28, 24, 28, tone[2]); pic.box(8, 29, 22, 29, tone[2])
    pic.box(12, 7, 18, 14, 'silver'); pic.box(12, 7, 13, 14, 'white'); pic.box(18, 7, 18, 14, 'steel'); pic.box(11, 7, 19, 8, 'silver')
    pic.box(12, 2, 18, 6, 'oak'); pic.box(12, 2, 14, 6, 'clay'); pic.box(12, 2, 18, 2, 'sand')
    pic.box(11, 11, 19, 14, li); pic.box(11, 11, 13, 14, hi); pic.box(17, 11, 19, 14, sh); pic.box(7, 28, 23, 28, li); pic.box(7, 28, 12, 28, hi); pic.box(8, 29, 22, 29, sh)
    pic.box(6, 19, 6, 23, 'white'); pic.dot(7, 17, 'white')
    pic.ring()


def horn(pic, tone, _, metal):
    hi, li, sh, deep = METAL[metal]
    # The tube from the wide mouth (upper left) round to the point (upper right): discs that shrink along a curve.
    path = [(11, 13, 7.5), (11, 15, 7.4), (12, 17, 7), (13, 18.5, 6.4), (15, 20, 5.7), (17, 21, 5), (19, 21, 4.3), (21, 20.5, 3.7), (23, 19.5, 3.1), (25, 18, 2.6), (26, 16, 2.1), (27, 14, 1.6), (27.5, 12, 1.1)]
    for k, c in ((0, 'sand'), (1, 'cream')):
        for (cx, cy, r) in path:
            rr = r - k * 1.3
            for y in range(32):
                for x in range(32):
                    if (x - cx + k * 0.9) ** 2 + (y - cy + k * 0.9) ** 2 <= rr * rr: pic.dot(x, y, c)
    for y in range(3, 10):
        for x in range(32): pic.p.pop((x, y), None)
    pic.box(3, 10, 19, 13, li); pic.box(3, 10, 11, 11, hi); pic.box(16, 12, 19, 13, sh); pic.box(4, 9, 18, 9, tone[2])
    pic.box(5, 16, 6, 18, 'white')
    pic.box(26, 11, 28, 13, li); pic.dot(26, 11, hi)
    pic.box(12, 26, 18, 27, li); pic.box(8, 28, 22, 29, li); pic.box(8, 28, 13, 28, hi); pic.box(9, 29, 22, 29, sh)
    pic.ring()


def draw(id_, tier=None):
    vessel, tone, head, mark = SPEC[id_]
    pic = Pic()
    {'glass': lambda p, t, h, m: tankard(p, t, h, m, False), 'pint': lambda p, t, h, m: tankard(p, t, h, m, True), 'goblet': goblet, 'flask': flask, 'horn': horn}[vessel](pic, tone, head, tier)
    if mark:
        g = GARNISH[mark]
        at = {'glass': (13, 9), 'pint': (13, 8), 'goblet': (17, 9), 'flask': (11, 28), 'horn': (8, 9)}[vessel]
        pic.stamp(g, at[0], max(1 if vessel == 'pint' else 2, at[1] - len(g)) if vessel != 'flask' else 20)
    # Centred in the frame on what is seen, 1 px clear all round.
    xs, ys = [x for x, _ in pic.p], [y for _, y in pic.p]
    dx, dy = (31 - min(xs) - max(xs)) // 2, (31 - min(ys) - max(ys)) // 2
    pic.p = {(x + dx, y + dy): c for (x, y), c in pic.p.items()}
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for (x, y), c in pic.p.items(): im.putpixel((x, y), P[c])
    return im


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    want = [d['id'] for d in json.load(open(os.path.join(ROOT, 'shared/data/drinks.json'), encoding='utf8'))]
    assert sorted(want) == sorted(SPEC), set(want) ^ set(SPEC)
    for i in want:
        draw(i).save(f'{out}/{i}.png', optimize=True)
        for t in ('aged', 'vintage', 'reserve'): draw(i, t).save(f'{out}/{i}_{t}.png', optimize=True)
