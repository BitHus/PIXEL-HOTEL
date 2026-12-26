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
    'riverbank_cordial': ('pint', ('white', 'butter', 'gold'), ('white', 'lime'), 'mint'),
    'tidewater_sour': ('glass', ('cyan', 'sky', 'navy'), ('white', 'silver'), 'kelp'),
    'lampblack_ale': ('glass', ('slate', 'dusk', 'night'), ('sand', 'clay'), 'coal'),
    'golden_hive_ale': ('glass', ('white', 'butter', 'gold'), ('cream', 'sand'), 'comb'),
    'bramble_hop': ('pint', ('rose', 'orchid', 'plum'), ('white', 'rose'), 'bramble'),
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


def column(pic, x0, x1, y0, y1, tone):
    """The drink seen from the side: light at the left, deep at the right and along the foot."""
    li, mid, deep = tone
    pic.box(x0, y0, x1, y1, mid)
    pic.box(x0, y0, x0 + 2, y1, li)
    pic.box(x1 - 2, y0, x1, y1, deep)
    pic.box(x0 + 1, y1, x1, y1, deep)


def foam(pic, x0, x1, y, tone):
    li, sh = tone
    pic.box(x0, y, x1, y + 5, li)
    pic.box(x0 + 1, y - 1, x0 + 6, y - 1, li)
    pic.box(x0 + 2, y - 2, x0 + 5, y - 2, li)
    pic.box(x0 + 8, y - 1, x1 - 1, y - 1, li)
    pic.box(x0 + 9, y - 2, x1 - 3, y - 2, li)
    for x in range(x0, x1 + 1): pic.dot(x, y + 5, sh)
    pic.box(x1 - 1, y + 1, x1, y + 5, sh)
    pic.dot(x0 + 7, y + 1, sh); pic.dot(x0 + 8, y + 2, sh)
    # One drip over the rim.
    pic.box(x0 + 3, y + 5, x0 + 5, y + 7, li); pic.dot(x0 + 4, y + 8, sh); pic.dot(x0 + 5, y + 7, sh)


def handle(pic, x, y, li, sh):
    pic.box(x, y, x + 5, y + 2, li); pic.box(x + 4, y + 1, x + 6, y + 10, li); pic.box(x, y + 9, x + 5, y + 11, sh); pic.box(x + 6, y + 3, x + 6, y + 9, sh)


def glass(pic, tone, head):
    handle(pic, 20, 15, 'silver', 'steel')
    pic.box(3, 11, 20, 29, 'silver')
    column(pic, 4, 19, 11, 26, tone)
    pic.box(20, 12, 20, 29, 'steel'); pic.box(4, 28, 20, 29, 'steel'); pic.box(3, 27, 19, 27, 'white')
    pic.box(6, 18, 6, 24, 'white')
    for x, y in ((11, 24), (14, 21), (12, 19)): pic.dot(x, y, tone[0])
    foam(pic, 3, 20, 9, head)
    pic.ring()


def pint(pic, tone, head):
    handle(pic, 20, 15, 'oak', 'walnut')
    pic.box(3, 11, 20, 29, 'oak')
    pic.box(3, 11, 5, 29, 'clay'); pic.box(18, 11, 20, 29, 'walnut')
    for x in (8, 12, 16): pic.box(x, 11, x, 29, 'walnut')
    # The painted belly carries the drink's colour, an iron hoop above and below.
    column(pic, 3, 20, 17, 25, tone)
    for y in (16, 26):
        pic.box(3, y, 20, y, 'slate'); pic.box(4, y, 7, y, 'silver')
    foam(pic, 3, 20, 9, head)
    pic.ring()


def goblet(pic, tone, _):
    widths = [9, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4]
    for i, w in enumerate(widths):
        y = 8 + i
        pic.box(14 - w, y, 14 + w, y, tone[1])
        pic.box(14 - w, y, 14 - w + 2, y, tone[0]); pic.box(14 + w - 3, y, 14 + w, y, tone[2])
    pic.box(5, 6, 23, 7, 'butter'); pic.box(16, 7, 23, 7, 'gold')
    pic.box(7, 10, 7, 14, 'white')
    pic.box(10, 19, 18, 19, 'gold'); pic.box(12, 20, 16, 20, 'gold')
    pic.box(13, 21, 15, 25, 'gold'); pic.box(13, 21, 13, 25, 'butter'); pic.box(12, 22, 16, 23, 'gold'); pic.dot(12, 22, 'butter')
    pic.box(10, 26, 18, 26, 'gold'); pic.box(7, 27, 21, 28, 'gold'); pic.box(7, 27, 13, 27, 'butter'); pic.box(8, 29, 20, 29, 'clay')
    pic.ring()


def flask(pic, tone, _):
    half = [5, 8, 9, 10, 11, 11, 12, 12, 12, 12, 11, 11, 10, 9, 7]
    for i, w in enumerate(half):
        y = 15 + i
        pic.box(15 - w, y, 15 + w, y, tone[1]); pic.box(15 - w, y, 15 - w + 2, y, tone[0]); pic.box(15 + w - 3, y, 15 + w, y, tone[2])
    pic.box(6, 28, 24, 28, tone[2]); pic.box(8, 29, 22, 29, tone[2])
    pic.box(12, 7, 18, 14, 'silver'); pic.box(12, 7, 13, 14, 'white'); pic.box(18, 7, 18, 14, 'steel'); pic.box(11, 7, 19, 8, 'silver')
    pic.box(12, 2, 18, 6, 'oak'); pic.box(12, 2, 14, 6, 'clay'); pic.box(12, 2, 18, 2, 'sand')
    pic.box(6, 19, 6, 23, 'white'); pic.dot(7, 17, 'white')
    pic.ring()


def horn(pic, tone, _):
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
    pic.box(3, 10, 19, 13, 'gold'); pic.box(3, 10, 11, 11, 'butter'); pic.box(16, 12, 19, 13, 'clay'); pic.box(4, 9, 18, 9, tone[2])
    pic.box(5, 16, 6, 18, 'white')
    pic.box(26, 11, 28, 13, 'gold'); pic.dot(26, 11, 'butter')
    pic.box(12, 26, 18, 27, 'gold'); pic.box(8, 28, 22, 29, 'gold'); pic.box(8, 28, 13, 28, 'butter'); pic.box(9, 29, 22, 29, 'clay')
    pic.ring()


# The cask tier is a plain blob of wax: its own SHAPE and colour per tier, never a mark in it (owner 24 Dec: no symbols on anything).
SEAL = {
    'aged': ['..oooo..', '.ohhwwo.', 'ohhwwwwo', 'ohwwwwso', 'owwwwwso', 'owwwwsso', '.owssso.', '..oooo..'],
    'vintage': ['oooooooo', 'ohhhhhwo', 'ohwwwwso', 'ohwwwwso', 'ohwwwwso', 'ohwwwwso', 'owssssso', 'oooooooo'],
    'reserve': ['...oo...', '..ohho..', '.ohhwwo.', 'ohhwwwso', 'owwwwsso', '.owwsso.', '..osso..', '...oo...'],
}
TIERS = {
    'aged': dict(o='outline', w='sand', h='cream', s='clay'),
    'vintage': dict(o='outline', w='red', h='rose', s='crimson'),
    'reserve': dict(o='ink', w='orchid', h='rose', s='plum'),
}


def draw(id_, tier=None):
    vessel, tone, head, mark = SPEC[id_]
    pic = Pic()
    {'glass': glass, 'pint': pint, 'goblet': goblet, 'flask': flask, 'horn': horn}[vessel](pic, tone, head)
    if mark:
        g = GARNISH[mark]
        at = {'glass': (12, 9), 'pint': (12, 9), 'goblet': (17, 9), 'flask': (11, 28), 'horn': (8, 9)}[vessel]
        pic.stamp(g, at[0], max(2, at[1] - len(g)) if vessel != 'flask' else 20)
    # Centred in the frame on what is seen, 1 px clear all round.
    xs, ys = [x for x, _ in pic.p], [y for _, y in pic.p]
    dx, dy = (31 - min(xs) - max(xs)) // 2, (31 - min(ys) - max(ys)) // 2
    pic.p = {(x + dx, y + dy): c for (x, y), c in pic.p.items()}
    if tier:
        c = TIERS[tier]
        for y, row in enumerate(SEAL[tier]):
            for x, ch in enumerate(row):
                if ch != '.': pic.dot(22 + x, 23 + y, c[ch])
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
        for t in TIERS: draw(i, t).save(f'{out}/{i}_{t}.png', optimize=True)
