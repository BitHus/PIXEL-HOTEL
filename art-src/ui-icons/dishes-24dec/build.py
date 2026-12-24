"""DISH PICTURES (24 Dec, owner: real pixels, the large ones too). Every dish at 64 px (stove panel) and 32 px (bag, orders): Endesga 32, hard pixels,
1 px dark outline, no glow. base-64.png / base-32.png = the 16 dishes of Bladen/gerechten.png set on the pixel grid (pixel-hotel-team/bladen/maak-pixels-64.py);
here they get white porcelain, clean handles, and every other dish its own colours on the vessel that fits it.
python build.py <out64> <out32> [sheet.png]"""
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for n, h in zip(NAMES, HEX)}
N = {v: k for k, v in P.items()}

BASES = ['roast', 'pot', 'cup', 'slice', 'fish', 'dark', 'jar', 'bowl', 'tart', 'glass', 'skewers', 'cakes', 'pasty', 'crock', 'salt', 'rolls']
def oval(cx, cy, rx, ry): return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
def either(*f): return lambda x, y: any(q(x, y) for q in f)
def box(x0, y0, x1, y1): return lambda x, y: x0 <= x <= x1 and y0 <= y <= y1
# Where the food lies (in the 64 px cell).
FOOD = {
    'roast': either(oval(24, 34, 14, 13), oval(44, 34, 11, 13)), 'pot': oval(32, 26, 24, 13), 'cup': oval(25, 24, 23, 11), 'slice': lambda x, y: False,
    'fish': lambda x, y: (oval(29, 28, 28, 10)(x, y) or (x > 46 and y < 33)) and not (x > 37 and y > 30) and not (y > 35), 'dark': oval(32, 27, 22, 11),
    'jar': lambda x, y: y > 16, 'bowl': oval(32, 29, 26, 11), 'tart': oval(32, 27, 25, 14), 'glass': lambda x, y: y < 46, 'skewers': either(box(6, 17, 53, 41)),
    'cakes': either(oval(32, 21, 11, 9), oval(20, 34, 12, 12), oval(44, 34, 12, 12)), 'pasty': either(oval(32, 30, 27, 13), box(8, 28, 58, 41)),
    'crock': oval(27, 25, 20, 9), 'salt': lambda x, y: False, 'rolls': oval(32, 27, 25, 13),
}
WHITE = ('roast', 'cup', 'slice', 'fish', 'bowl', 'cakes', 'salt')
CHINA = {'cream': 'white', 'butter': 'white', 'skin': 'silver', 'sand': 'silver', 'tan': 'steel', 'clay': 'steel', 'oak': 'slate', 'rust': 'slate', 'walnut': 'slate', 'orange': 'steel', 'gold': 'silver', 'plum': 'slate', 'orchid': 'steel', 'rose': 'silver', 'crimson': 'slate', 'red': 'steel'}
SLATE = {'white': 'steel', 'cream': 'steel', 'butter': 'steel', 'silver': 'slate', 'skin': 'slate', 'sand': 'slate', 'tan': 'dusk', 'clay': 'dusk', 'oak': 'dusk', 'steel': 'dusk', 'walnut': 'night', 'rust': 'night', 'gold': 'slate', 'orange': 'dusk'}
WOOD = {'white': 'sand', 'cream': 'sand', 'butter': 'sand', 'silver': 'clay', 'skin': 'clay', 'sand': 'clay', 'tan': 'oak', 'clay': 'oak', 'steel': 'oak', 'slate': 'walnut', 'rust': 'walnut', 'gold': 'clay', 'orange': 'oak'}
# Light, middle and deep of the solid food (pale pixels) and of what it lies in (strong pixels).
PALE = [('white', 'cream', 'butter'), ('skin', 'sand', 'gold'), ('tan',)]
STRONG = [('orange', 'clay', 'rose'), ('red', 'rust', 'oak', 'orchid', 'magenta'), ('crimson', 'walnut', 'plum')]
LEAF = [('lime',), ('green',), ('forest', 'pine')]

CREAMY = ('white', 'cream', 'sand'); SILVER = ('white', 'silver', 'steel'); CRUST = ('butter', 'gold', 'clay'); OR = ('gold', 'orange', 'rust')
RD = ('rose', 'red', 'crimson'); GR = ('lime', 'green', 'forest'); BR = ('clay', 'oak', 'walnut'); YE = ('white', 'butter', 'gold'); BL = ('cyan', 'sky', 'navy')
PU = ('orchid', 'plum', 'outline'); PK = ('rose', 'orchid', 'plum'); ST = ('silver', 'steel', 'slate'); SA = ('cream', 'sand', 'clay'); TN = ('sand', 'tan', 'oak'); SL = ('steel', 'slate', 'dusk')
WINE = ('orchid', 'crimson', 'outline'); LG = ('butter', 'lime', 'green')
KEEP = None
# dish: base, pale food, strong food, leaves, ground (a vessel map)
DISH = {
    'roasted_turnip': ('roast', KEEP, KEEP), 'potato_stew': ('pot', KEEP, KEEP), 'carrot_soup': ('cup', KEEP, KEEP), 'pumpkin_pie': ('slice', KEEP, KEEP), 'grilled_perch': ('fish', KEEP, KEEP), 'carp_stew': ('dark', KEEP, KEEP),
    'pickled_beets': ('jar', KEEP, KEEP), 'onion_tart': ('tart', KEEP, KEEP), 'berry_pudding': ('glass', KEEP, KEEP), 'cap_skewers': ('skewers', KEEP, KEEP), 'honey_cakes': ('cakes', KEEP, KEEP), 'miners_pasty': ('pasty', KEEP, KEEP),
    'hearth_porridge': ('crock', KEEP, KEEP), 'salt_baked_dace': ('salt', KEEP, KEEP), 'stuffed_cabbage': ('rolls', ('butter', 'lime', 'green'), KEEP, ('green', 'forest', 'pine')),
    'leek_broth': ('bowl', ('white', 'butter', 'lime'), ('butter', 'gold', 'clay')),
    'glowcap_broth': ('bowl', ('white', 'cyan', 'sky'), BL, ('white', 'cyan', 'navy')), 'glowgill_broth': ('bowl', ('white', 'silver', 'steel'), PU, ('silver', 'steel', 'slate')), 'bone_broth': ('bowl', CREAMY, CRUST), 'goby_crisps': ('bowl', CRUST, OR, CRUST),
    'plum_dumplings': ('bowl', ('white', 'cream', 'sand'), PU, ('white', 'silver', 'plum')),
    'beet_stew': ('pot', CREAMY, WINE), 'pepper_pot': ('pot', RD, ('orange', 'red', 'crimson')), 'puddocks_stew': ('pot', CREAMY, BR), 'hearty_hotpot': ('dark', TN, BR),
    'loach_leek_pot': ('dark', TN, GR), 'catfish_chowder': ('dark', SL, SA), 'stormwhisker_stew': ('dark', SILVER, SL),
    'mistveil_soup': ('cup', ('white', 'white', 'silver'), ('silver', 'steel', 'slate')),
    'eel_pie': ('tart', CRUST, PU), 'tench_pie': ('tart', YE, ('green', 'forest', 'pine')), 'ember_hearth_pie': ('tart', ('butter', 'orange', 'rust'), RD), 'full_garden_pie': ('tart', YE, OR, RD), 'sunmelon_tart': ('tart', ('white', 'butter', 'gold'), ('butter', 'gold', 'orange'), PK),
    'pepper_roast': ('roast', ('gold', 'orange', 'red'), RD), 'honeyed_roots': ('roast', YE, OR), 'emberroot_roast': ('roast', ('butter', 'orange', 'red'), ('crimson', 'crimson', 'outline')), 'root_hash': ('roast', CRUST, PK), 'long_table_roast': ('roast', ('sand', 'clay', 'oak'), BR, KEEP, WOOD),
    'mudfin_fritters': ('skewers', YE, CRUST), 'minnow_skewers': ('skewers', SILVER, ST), 'shiner_glaze': ('skewers', YE, ('gold', 'orange', 'red')),
    'smoked_dace': ('fish', SILVER, ST, KEEP, SLATE), 'frostfin_on_leeks': ('fish', ('white', 'cyan', 'sky'), ('cyan', 'sky', 'navy')), 'peppered_pike': ('fish', LG, GR), 'sturgeon_roast': ('fish', SILVER, ST), 'sunspot_fry': ('fish', YE, CRUST),
    'gar_steak': ('fish', ('skin', 'tan', 'oak'), BR, KEEP, SLATE), 'koi_glaze': ('fish', ('white', 'orange', 'red'), ('orange', 'red', 'crimson')), 'northlight_supper': ('fish', BL, ('sky', 'navy', 'dusk')), 'smoked_trout': ('fish', ('sand', 'clay', 'oak'), ('clay', 'rust', 'walnut'), KEEP, WOOD),
    'lantern_feast': ('fish', ('white', 'butter', 'orange'), OR, BL),
    'barley_broth': ('crock', ('white', 'butter', 'gold'), CRUST), 'kelp_barley_broth': ('crock', LG, GR), 'parsnip_mash': ('crock', ('white', 'white', 'cream'), YE), 'minted_mash': ('crock', ('white', 'cream', 'lime'), LG),
    'squash_bake': ('rolls', YE, OR), 'winter_roots_bake': ('rolls', CREAMY, PK), 'spiced_plum_pudding': ('glass', KEEP, PU), 'salt_crust_potatoes': ('cakes', ('white', 'white', 'silver'), CRUST),
}
ITEM = {'turnip': PK, 'potato': CRUST, 'carrot': OR, 'onion': TN, 'beet': WINE, 'leek': GR, 'honey_root': ('butter', 'gold', 'orange'), 'pepper': RD, 'berry': PU, 'pumpkin': ('orange', 'rust', 'walnut'), 'sunmelon': ('butter', 'gold', 'orange'),
        'mudfin': BR, 'reed_minnow': SILVER, 'pebble_perch': TN, 'silver_dace': ST, 'pond_loach': ('green', 'forest', 'pine'), 'lantern_carp': OR, 'stripe_pike': GR, 'moss_catfish': SL, 'copper_trout': ('rose', 'rust', 'walnut')}
FLESH = {'turnip': CREAMY, 'potato': YE, 'carrot': ('butter', 'gold', 'orange'), 'onion': CREAMY, 'beet': ('rose', 'orchid', 'plum'), 'leek': ('white', 'butter', 'lime'), 'honey_root': ('white', 'butter', 'gold'),
         'pepper': ('butter', 'orange', 'red'), 'berry': PK, 'pumpkin': OR, 'sunmelon': ('white', 'butter', 'gold')}


def remap(c, ramp, groups):
    if ramp:
        for tone, g in zip(ramp, groups):
            if c in g: return tone
    return c


# Three pictures turn to mush at 32 px: these are set by hand, pixel by pixel. 1 light, 2 middle, 3 deep of the food; a b the pale food; x ink;
# w s d the plate (white, silver, steel); y o lemon; g G leaves; k K the stick.
HAND = {
    'fish': ['............xxxxxxxx............', '........xxxxwwwwwwwwxxxx........', '......xxwwwwxxxxxxwwwwwwxx..xxx.', '....xxwwwxxx333333xxxwwwwwxx33x.', '...xwwwxx1122322322xxxwwwx3323x.', '..xwwxx112x12232232232xxx332xwx.', '.xwwx11x11x122322322322333xwwwwx', '.xwwx111111x12232232232222xxwwwx', '.xwwwxx22222x2232232233xx332xwwx',
             '..xwwwwxx3333333333xxxxxyyx33xx.', '..xswwwgwxxxxxxxxxxwwwxyyyyx3x..', '...xxswGgwwwwgGwwwgwwwyoyoywx...', '.....xxsswwwwGwwwwwGwwwyyyxx....', '.......xxxdssssssssssddxxx......', '..........xxxxxxxxxxxx..........'],
    'skewers': ['.........xxx....xxx....xxx......', '........x112x..x112x..x112x.....', '.......x11223xx11223xx11223xx...', '..xxxxxxa1223xxa1223xxa1223xkkx.', '.xkkkkkkab333kkab333kkab333kkKx.', '.xxxxxxxxabxxxxxabxxxxxabxxxxx..', '..xTTTxxxxTTRxxxxTTRxxxxTTxxTTx.', '..xTRx112xTTx112xxTx112xTTRxxRx.', '.xTRx11223xx11223xx11223xxkkkxRx', '.xTkkka1223kka1223kka1223kkKxTRx', '.xTxxxab333xxab333xxab333xxTTTRx', 'xTTTTTTab3TTTTTab3TTTTTab3TTTTTx', 'xttttttttttttttttttttttttttttttx', 'xqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqx', '.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.'],
    'salt': ['....xxxxxxxxxxxxxxxxxxxxxxxx....', '..xxwwswwwwwswwwwwswwwwwwswwxx..', '.xwwswwwwxxxxxxxxwwwswwwwwxxwwx.', 'xswwwwxxx33333333xxxwwwwxx33xwsx', 'xswwxx112x222222222xxxxx332xwwsx', 'xswx11x112x222222222223333xwwwsx', 'xswx111112x1111222222222xxxwwwsx', 'xswwxx1111x11111111xxxxx22xxwwsx', '.xwwswxxxxxxxxxxxxxwwwswxx33xwx.', '.xwwwwwGgwwswwwwgGwwwwwwwwxxwwx.', '.xssssssssssssssssssssssssssssx.', '.xddddddddddddddddddddddddddddx.', '..xnnnnnnnnnnnnnnnnnnnnnnnnnnx..', '..xddddddddddddddddddddddddddx..', '...xxxxxxxxxxxxxxxxxxxxxxxxxx...'],
}


def by_hand(base, pale, strong, ground):
    t = strong or {'fish': ('sand', 'clay', 'walnut'), 'skewers': ('sand', 'oak', 'walnut'), 'salt': ('silver', 'steel', 'slate')}[base]
    p = pale or ('cream', 'sand', 'clay')
    plate = ('white', 'silver', 'steel') if ground is None else ('steel', 'slate', 'dusk') if ground is SLATE else ('sand', 'clay', 'oak')
    key = {'1': p[0] if base == 'fish' and pale else t[0], '2': t[1], '3': t[2], 'a': p[0], 'b': p[1], 'x': 'ink', 'w': plate[0], 's': plate[1], 'd': plate[2], 'y': 'butter', 'o': 'gold', 'g': 'lime', 'G': 'green', 'k': 'cream', 'K': 'sand', 'T': 'oak', 'R': 'walnut', 't': 'clay', 'q': 'oak', 'n': 'slate'}
    rows = HAND[base]
    im = Image.new('RGBA', (32, 32))
    y0 = (32 - len(rows)) // 2
    for y, r in enumerate(rows):
        for x, ch in enumerate(r[:32]):
            c = key.get(ch)
            if c: im.putpixel((x, y + y0), P[c])
    o = im.load()
    for x in range(32):
        for y in range(32):
            if o[x, y][3] and any(not (0 <= a < 32 and 0 <= b < 32) or not o[a, b][3] for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))): o[x, y] = P['ink']
    return im


def draw(base, pale, strong, leaf=KEEP, ground=None, n=64):
    if n == 32 and base in HAND: return by_hand(base, pale, strong, ground)
    i = BASES.index(base)
    im = Image.open(f'{HERE}/base-{n}.png').convert('RGBA').crop((i % 4 * n, i // 4 * n, i % 4 * n + n, i // 4 * n + n))
    o = im.load(); k = 64 / n; food = FOOD[base]
    cells = {(x, y): N[o[x, y]] for x in range(n) for y in range(n) if o[x, y][3]}
    # Seen through a handle: nothing.
    hole = {'cup': box(43, 20, 54, 38), 'dark': either(box(2, 24, 9, 32), box(55, 24, 62, 32))}.get(base)
    if hole:
        gone = [c for c, v in cells.items() if v in ('white', 'silver', 'steel', 'slate') and hole(c[0] * k, c[1] * k)]
        for c in gone: del cells[c]
        for x, y in gone:
            for d in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if d in cells: cells[d] = 'ink'
    out = {}
    for (x, y), c in cells.items():
        u, v = (x + .5) * k, (y + .5) * k
        if c == 'ink': pass
        elif food(u, v) and not (base == 'tart' and v > 34 and c in ('steel', 'slate', 'dusk', 'night', 'silver', 'plum', 'walnut', 'outline')):
            if base == 'glass':
                if strong and v > 14 and c in ('rose', 'red', 'orchid', 'crimson', 'magenta', 'walnut') and not (15 < u < 33 and v < 25): c = remap(c, strong, [('rose',), ('red', 'orchid', 'magenta'), ('crimson', 'walnut')])
                elif v < 20 and u > 26: c = {'cream': 'white', 'skin': 'silver', 'sand': 'silver', 'tan': 'silver'}.get(c, c)
            elif base == 'cakes' and v < (24 if v < 28 and 21 < u < 43 else 35) and c in ('cream', 'skin', 'sand', 'white') and not pale: c = {'skin': 'silver', 'sand': 'silver'}.get(c, 'white')
            elif c in ('lime', 'green', 'forest', 'pine'): c = remap(c, leaf, LEAF)
            elif c in PALE[0] + PALE[1] + PALE[2]: c = remap(c, pale, PALE)
            else: c = remap(c, strong, STRONG)
        elif c in ('lime', 'green', 'forest', 'pine'): c = remap(c, leaf, LEAF) if base in ('bowl', 'tart') else c
        elif base == 'fish' and 38 < u < 52 and 31 < v < 42 and c in ('butter', 'gold', 'orange', 'cream', 'white') and v < 41: c = 'white' if c == 'cream' else c  # the lemon
        elif base == 'slice' and not (oval(32, 32, 32, 22)(u, v) and c in ('cream', 'white', 'skin', 'silver', 'steel')): pass
        elif base == 'jar': c = {'sand': 'silver', 'skin': 'silver', 'cream': 'white', 'tan': 'steel', 'clay': 'steel', 'orange': 'steel', 'oak': 'slate', 'plum': 'slate', 'orchid': 'steel'}.get(c, c) if v < 14 else c
        elif base == 'pasty': c = {'plum': 'dusk', 'clay': 'slate', 'orange': 'slate', 'tan': 'steel', 'skin': 'steel', 'orchid': 'slate', 'rust': 'dusk', 'oak': 'dusk', 'sand': 'steel', 'walnut': 'dusk', 'crimson': 'dusk'}.get(c, c)
        elif base in WHITE: c = (ground or CHINA).get(c, c)
        out[x, y] = c
    # Lone specks take the colour round them; the rim is one dark line.
    for (x, y), c in list(out.items()):
        ring = [out.get(d) for d in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))]
        if None in ring: out[x, y] = 'ink'
        elif c != 'ink' and c not in ring and c not in ('lime', 'green', 'white'):
            m = max(ring, key=ring.count)
            if m != 'ink' and ring.count(m) >= 3: out[x, y] = m
    # In the middle of its square.
    xs, ys = [c[0] for c in out], [c[1] for c in out]
    dx, dy = (n - 1 - min(xs) - max(xs)) // 2, (n - 1 - min(ys) - max(ys)) // 2
    im = Image.new('RGBA', (n, n))
    for c, v in out.items(): im.putpixel((c[0] + dx, c[1] + dy), P[v])
    return im


def all_dishes():
    todo = dict(DISH)
    slot = json.load(open(os.path.join(ROOT, 'shared/data/slotRecipes.json'), encoding='utf8'))
    for t in slot['templates']:
        for m in slot['families'][t['family']]['members']:
            todo[f"{t['id']}_{m}"] = {'root_pot': ('pot', FLESH.get(m), ITEM[m]), 'root_roast': ('roast', FLESH.get(m), ITEM[m], KEEP, SLATE), 'fruit_glaze': ('cakes', FLESH.get(m), ITEM[m]), 'fish_pie': ('tart', CRUST, ITEM[m])}[t['id']]
    want = {d['id'] for d in json.load(open(os.path.join(ROOT, 'shared/data/food.json'), encoding='utf8'))}
    assert not want - set(todo), want - set(todo)
    return todo


if __name__ == '__main__':
    todo = all_dishes()
    for n, out in zip((64, 32), sys.argv[1:3]):
        os.makedirs(out, exist_ok=True)
        for i, a in todo.items(): draw(*a, n=n).save(f'{out}/{i}.png', optimize=True)
    if len(sys.argv) > 3:
        W = 11
        sheet = Image.new('RGB', (W * 168, ((len(todo) + W - 1) // W) * 134), (58, 46, 52))
        for j, i in enumerate(todo):
            a, b = Image.open(f'{sys.argv[1]}/{i}.png').resize((128, 128), 0), Image.open(f'{sys.argv[2]}/{i}.png')
            x, y = j % W * 168 + 2, j // W * 134 + 3
            sheet.paste(a, (x, y), a); sheet.paste(b, (x + 131, y + 60), b)
        sheet.save(sys.argv[3])
