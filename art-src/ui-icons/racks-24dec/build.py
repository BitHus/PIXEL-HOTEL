# SUPERSEDED 27 Dec by ../pixel-24dec/build.py (own colours, at most 20). Do not run: it would write the old look back.
# The 32 px pictures of the last racks and the big casks (24 Dec): the way of fittings-24dec/build.py, no hand touches. Endesga 32 only.
# First: node e2e/tools/icon-bake.mjs --set=furnall --ids=<IDS with commas> <port>   then: python art-src/ui-icons/racks-24dec/build.py
import subprocess, sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve()
ICONS = HERE.parents[3] / 'client/src/assets/sprites/icons'
IDS = 'rod_rack pick_rack tool_rack smoke_rack boat_shelf curio_shelf keg_rack barrel'.split()
for i in IDS:
    im = Image.open(HERE.parents[1] / f'charms-r1/review__{i}-128.png').convert('RGBA').resize((29, 29), Image.LANCZOS)
    out = Image.new('RGBA', (32, 32))
    out.paste(im, (1, 1))
    out.save(ICONS / f'{i}.png')
subprocess.run([sys.executable, '-W', 'ignore', str(HERE.parents[1] / 'gear-24dec/build.py'), *IDS], check=True, stdout=subprocess.DEVNULL)
