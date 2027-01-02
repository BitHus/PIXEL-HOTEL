# The buttons as REAL pixels (26 Dec, owner: pixel pictures in the whole UI): Menu tiles, right column, panel tabs, skill pictures.
# 32 px, hard alpha, Endesga 32, 1 px dark rim, no lone pixels: the converter ../pixel-24dec/endesga.py.
# Source: sheet.png (Desktop\Bladen\menuplaatjes.png, twelve Menu pictures) and, for the rest, the 128 px bakes of ../charms-r1.
# The hand work on top (a face, a tag, a window) is in TIDY: rows of pixels laid over the converted picture.
#   python art-src/ui-icons/knoppen-26dec/build.py     (run it again after e2e/tools/icon-bake.mjs --live has written ui/icons)
import importlib.util, sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('px', HERE.parent / 'pixel-24dec/endesga.py')
px = importlib.util.module_from_spec(spec)
spec.loader.exec_module(px)
UI = px.ROOT / 'client/src/assets/ui'
OVER = UI / 'pixel'  # names another bake list still writes at 64 px (fx/iconBakeList.ts): the picture here wins

# one letter per palette colour, for TIDY and for the short palettes of the sheet pictures
K = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef', px.PAL))
BOX = {  # where each drawing sits on the sheet
    'quest': (15, 25, 315, 300), 'skills': (315, 15, 592, 303), 'journal': (598, 15, 905, 300), 'workshop': (905, 20, 1190, 303),
    'smile': (20, 365, 295, 622), 'camera': (310, 350, 600, 626), 'avatar': (608, 340, 893, 630), 'hat': (893, 360, 1190, 626),
    'house': (10, 680, 305, 956), 'board': (318, 685, 605, 950), 'settings': (612, 685, 880, 942), 'catalog': (882, 700, 1200, 945),
}
HOLE = {'settings': (748, 816)}  # white that shows through the drawing
SWAP = {  # name -> {letter: letter}: a calmer or truer colour
    'board': {'J': 'f', 'K': 'D', 'T': 'C'},  # cork, not orange
    'star': {'B': 'K', 'E': 'J', 'A': 'J', 'F': 'A'},
}
TIDY = {  # name -> [(x, y, rows)]: '.' keeps the pixel, '_' clears it
    'house': [(0, 12, [
        '...ZHHAFCCFHHHAAHHHIIIAIIIIIHGZ.',
        '...ZHAFCCFCCFHHHAIAIIIIAIGFCZZ..',
        '..ZHAFCCCFCCCFHIIIIAIIIFDDFCZ...',
        '.ZHAFFFFFFFFFFFHHIIIIHHGFDDFZ...',
        '..ZGFCCFFFFFCCFGHHAAGGFFFDDFZ...',
        '...ZFCCFRRRFCCFGGFFFDDFDFDDFZ...',
        '...ZFCCFRRQFCCFDDFDDDDFDFDDFZ...',
        '...ZFCCFQQQFCCFDDFBAABFDFDDFZ...',
        '...ZFCCFFFFFCCFDDFAAAAFDFFFFZ...',
        '...ZFFFFFFFFFFFDDFAAAAFDFDDFZ...',
        '...ZFCCCFCCCFCCFFFAAAAFFFDDFZ...',
        '...ZVUCCFCCCFCCFDFAAKAFDFDVWZ...',
        '...ZVVVWCCCCFCCFDFAAAAFDVVWWZ...',
        '...ZWVVVVUUWFCCFDFAAAAFVVWZZ_...',
        '....ZZZWVVVVWUVFVFAAAAWWZZ______',
        '.......ZZZZWVVVVWWWWZZZZ________',
        '...........ZZZZZZZZZ____________',
        '________________________________'])],
    'camera': [(9, 12, ['GWGWGWG'] * 6 + ['GXGXGXG'] * 4)],  # the folds of the bellows
    'skill_guardian': [
        (9, 5, ['CCc', 'eec']), (21, 5, ['CC', 'ee', 'cc']), (10, 15, ['cccccccccc', 'cccccccccc']),
        (11, 8, ['ccCCCCcc', 'cCCIIeCc', 'CCIIIIee', 'CIIIIIHe', 'CIIIIIHe', 'eIIIIHHe', 'ceHHHHec', 'cceeeecc']),
        (19, 6, ['cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'cc']), (21, 7, ['ccc', 'ccc']), (10, 17, ['CC', 'ee']), (20, 16, ['Ccc', 'eec'])],
    'skill_cat_friend': [(2, 16, [
        'BBBBBBBBBBBBBB',
        'BBZZBBBBBBZZBB',
        'BBTZBBBBBBTZBB',
        'BBZZBBBBBBZZBE',
        'EBBBBBddBBBBBE',
        'EEBBBBFFBBBBEE',
        '.EEEBBEEBBEEEA'])],
    'tab_coin': [(15, 10, ['KKK'] * 12)],
    'big_smile': [
        (15, 15, ['CCC'] * 5), (24, 13, ['CCe'] * 5), (17, 20, ['CCCCCCCCC'] * 3),
        (13, 15, ['..GG..', '.GGGG.', 'GG..GG']), (22, 14, ['.GG.', 'GGGG', 'G..G']),
        (17, 19, ['GGGGGGG', 'GHHHHHG', 'GHIIIHG', '.GIIIG.', '..GGG..'])],
    'frown': [(17, 20, ['CCCCCCCCC'] * 3), (18, 20, ['.GGGG.', 'G....G'])],
    'shrug': [(17, 20, ['CCCCCCCCC'] * 3), (19, 21, ['...GG', 'GGG..'])],
    'refused': [(8, 14, ['T' * 16] * 3 + ['U' * 16])],
    'map': [(18, 7, ['CCCCCCCCC'] * 5 + ['eCCCCCCCC'] * 2 + ['eeeeCCeee'] + ['eeeeeeeee']), (20, 7, ['.IIII.', 'IdIIIH', 'IIIIIH', 'IIIIHH', '.IIHH.', '..HH..', '..HH..'])],  # a round pin, no cross
}
# drawn on the grid: the left half, mirrored; `right` = the shade side of the right half
DRAW = {
    'skill_last_stand': ({'C': 'e', 'e': 'f'}, 3, [
        '.......CCCCCC', '.....CCCCCCCC', '...CCCCCCCCCC', '..CCCCCCCCCCC', '.CCCCCCCCCCCC', '.CCCCCCCCCCCC',
        'CCCCCCCCCCCCC', 'CCCCCCCCCCCCC', 'CCCCCCCCCCCCC', 'CCCCGGGGGCCCC', 'CCCGGGGGGGCCC', 'CCCGGHHHGGCCC', 'CCCGGHIHGGCCC',
        'CCCGGHHHGGCCC', 'CCCGGGGGGGCCC', 'eCCCGGGGGCCCC', 'eeCCCCCCCCCGG', '.eeCCCCCCCGGG', '...eeCCCCCCCC', '.....CCCCCCCC',
        '.....CCGCCGCC', '.....CCGCCGCC', '.....CCGCCGCC', '.....eeGeeGee']),
    'skill_bustling_hall': ({'I': 'N', 'H': 'O'}, 14, [
        '..........CCCC', '.........CCCCC', '.........CCCCC', '.........CCGCC', '..CCCCC..CCGCC', '.CCCCCCCZCCCCC', '.CCCCCCCZeeeee',
        '.CCGCCGCZRRRRR', '.CCGCCGCZRRRRR', '.CCCCCCCZRRRRR', '.eeeeeeeZRRRRR', '.IIIIIIIZQQQQQ', '.IIIIIIIZQQQQQ', '.HHHHHHHZZZZZZ',
        'DDDDDDDDDDDDDD', 'BBBBBBBBBBBBBB', 'BBBBBBBBBBBBBB', 'FFFFFFFFFFFFFF', '.FBF..........', '.FBF..........', '.FBF..........', '.FFF..........']),
    'level': ({'L': 'J'}, 12, [
        '...........L', '..........LK', '.........LKK', '........LKKK', '.......LKKKK', '......LKKKKK', '.....LKKKKKK', '....LKKKKKKK',
        '...LKKKKKKKK', '..LKKKKKKKKK', '.LKKKKKKKKKK', 'LJJJJJLKKKKK'] + ['......LKKKKK'] * 9 + ['......JJJJJJ']),
}


def drawn(name):
    shade, deep, half = DRAW[name]
    w = len(half[0])
    im = Image.new('RGBA', (32, 32))
    x0, y0 = 16 - w, (32 - len(half)) // 2
    for y, row in enumerate(half):
        assert len(row) == w, (name, y)
        for x, c in enumerate(row + row[::-1]):
            if c != '.':
                im.putpixel((x0 + x, y0 + y), K[shade.get(c, c) if x >= 2 * w - deep else c] + (255,))
    body = [(x, y) for y in range(32) for x in range(32) if im.getpixel((x, y))[3]]
    for x, y in body:
        for a, b in px.N4:
            if im.getpixel((x + a, y + b))[3] == 0:
                im.putpixel((x + a, y + b), px.DARK + (255,))
    return im


def shave(im, n):
    """The drawing's own soft rim goes; the converter lays a clean one."""
    im.putalpha(im.getchannel('A').filter(ImageFilter.MinFilter(n)))
    return im


def from_sheet(name):
    sheet = Image.open(HERE / 'sheet.png').convert('RGB')
    x0, y0, _, _ = BOX[name]
    c = sheet.crop(BOX[name])
    p, (w, h) = c.load(), c.size
    todo = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    if name in HOLE:
        todo.append((HOLE[name][0] - x0, HOLE[name][1] - y0))
    back = set()
    while todo:
        x, y = todo.popleft()
        if not (0 <= x < w and 0 <= y < h) or (x, y) in back or min(p[x, y]) <= 225 or max(p[x, y]) - min(p[x, y]) >= 24:
            continue
        back.add((x, y))
        todo.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    a = Image.new('L', (w, h), 255)
    for q in back:
        a.putpixel(q, 0)
    c = c.convert('RGBA')
    c.putalpha(a)
    return shave(c, 7)


def convert(src, name):
    return tidy(px.pixels(src), name)


def tidy(im, name):
    im = im.copy()
    swap = {K[a]: K[b] for a, b in SWAP.get(name, {}).items()}
    for y in range(32):
        for x in range(32):
            r, g, b, a = im.getpixel((x, y))
            if (r, g, b) in swap:
                im.putpixel((x, y), swap[(r, g, b)] + (a,))
    for x0, y0, rows in TIDY.get(name, []):
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c == '_':
                    im.putpixel((x0 + x, y0 + y), (0, 0, 0, 0))
                elif c != '.':
                    im.putpixel((x0 + x, y0 + y), K[c] + (255,))
    return im


def bake(group, name):
    return Image.open(px.BIG / f'ui__{group}__{name}-128.png')


# in place: the HUD set (fx/hudCharms3d.ts)
HUD = ('worlds build firststeps account packs glass fish run_potion run_food lantern sign_open sign_shut run_leave punch jump dodge more sleep heart').split()
PAINTED = 'chat map help sort'.split()
# The axe and pickaxe are drawn by iconen1-01jan/pickaxes.py.
# The shovel is drawn by iconen1-01jan/shovels.py, the sword by swords.py there.
# The hammer (button and tab) is drawn by iconen1-01jan/hammer.py.
TOOLS = 'rod act_down act_use'.split()
TAB_SHEET = {'quest': 'quest', 'journal': 'journal', 'workshop': 'workshop', 'house': 'house', 'hat': 'hat'}  # a tab and its Menu tile are one picture
TAB_HUD = 'worlds packs glass fish heart'.split()
TAB_BAKE = 'bricks chair coin food pot potion sprout sword wood'.split()


def bar_disc():
    """'Not now': a plain red disc (TIDY lays a bar on it, no cross)."""
    im = Image.new('RGBA', (128, 128))
    d = ImageDraw.Draw(im)
    for r, c in ((60, 'H'), (52, 'I')):
        d.ellipse((64 - r - (60 - r) // 2, 64 - r - (60 - r) // 2, 64 + r - (60 - r) // 2, 64 + r - (60 - r) // 2), fill=K[c] + (255,))
    d.arc((14, 14, 106, 106), 190, 260, fill=K['d'] + (255,), width=8)
    return im


def bag():
    """The bag button (owner 28 Dec: A, light leather with a buckle). Its own 50 px grid, never fitted to 32: each pixel becomes a 4 x 4 block, so the
    browser can show it smooth (pixelIcons.ts RENDERED) at any size and it is exact at 33.3 css px on a 3x phone."""
    im = Image.open(HERE / 'bag-a.png').convert('RGBA')
    return im.resize((im.width * 4, im.height * 4), Image.NEAREST)


def pictures():
    out = {}
    for n in BOX:
        out[(OVER if n == 'hat' else UI) / f'icons/{n}.png'] = convert(from_sheet(n), n)
    for n in HUD:
        out[UI / f'icons/{n}.png'] = convert(bake('icons', n), n)
    out[UI / 'icons/bag.png'] = bag()
    for n in TOOLS:
        out[OVER / f'icons/{n}.png'] = convert(bake('icons', n), n)
    for n, s in TAB_SHEET.items():
        out[OVER / f'tabs/{n}.png'] = out[(OVER if s == 'hat' else UI) / f'icons/{s}.png']
    for n in TAB_HUD:
        out[OVER / f'tabs/{n}.png'] = out[UI / f'icons/{n}.png']
    for n in TAB_BAKE:
        out[OVER / f'tabs/{n}.png'] = convert(bake('tabs', n), f'tab_{n}')
    out[OVER / 'tabs/surprise_chest_gold.png'] = convert(bake('icons', 'surprise_chest_gold'), 'surprise_chest_gold')
    for n in ('big_smile', 'frown', 'shrug'):  # the same doll head, another face
        out[UI / f'icons/{n}.png'] = tidy(out[UI / 'icons/smile.png'], n)
    for n in PAINTED:
        out[UI / f'icons/{n}.png'] = convert(shave(Image.open(HERE / f'painted-{n}.png').convert('RGBA'), 1 if n == 'help' else 9), n)
    out[UI / 'icons/level.png'] = drawn('level')
    out[UI / 'icons/star.png'] = tidy(convert(bake('skills', 'house_pride'), ''), 'star')  # a ribbon for a cheer or a prize, not a star
    out[UI / 'icons/refused.png'] = convert(bar_disc(), 'refused')
    for f in sorted((UI / 'skills').glob('*.png')):
        out[OVER / f'skills/{f.stem}.png'] = drawn(f'skill_{f.stem}') if f'skill_{f.stem}' in DRAW else convert(bake('skills', f.stem), f'skill_{f.stem}')
    return out


if __name__ == '__main__':
    done = pictures()
    for f, im in done.items():
        f.parent.mkdir(parents=True, exist_ok=True)
        im.save(f)
    print(len(done), 'button pictures')
