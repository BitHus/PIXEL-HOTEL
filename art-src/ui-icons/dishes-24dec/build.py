"""DISH PICTURES (24 Dec): puts the finished pictures (<food id>-32.png and -64.png, one drawn for every dish of food.json) in the game, as they are:
no recolouring (owner: blue soup and green fish were not good enough), only moved to the middle of their square. The free-slot dishes (slotRecipes.json) have their own pictures: ../dishes27-26dec/maak-pixels-27.py.
python build.py [folder with the pictures]"""
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/ajren/pixel-hotel-team/bladen/gerecht-pixels'
data = lambda f: json.load(open(os.path.join(ROOT, 'shared/data', f), encoding='utf8'))
todo = {d['id']: d['id'] for d in data('food.json')}
for i, src in todo.items():
    for n, folder in ((64, 'dishes'), (32, 'icons')):
        im = Image.open(f'{SRC}/{src}-{n}.png').convert('RGBA')
        cut = im.crop(im.getbbox())
        out = Image.new('RGBA', (n, n))
        out.paste(cut, ((n - cut.width) // 2, (n - cut.height) // 2))
        out.save(os.path.join(ROOT, 'client/src/assets/sprites', folder, f'{i}.png'), optimize=True)
print(len(todo), 'dishes')
