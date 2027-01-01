"""Style and layout references for the sheets: two good drawn icons large on top, today's six pictures small below.
Usage: python make_refs.py <icons dir> <out dir>"""
import sys
from PIL import Image
D, O = sys.argv[1], sys.argv[2]
SETS = {
 'zwaarden': 'starter_sword copper_sword iron_sword mithril_sword tavern_sword harbour_cutlass',
 'bijlen': 'starter_axe copper_axe iron_axe steel_axe woodland_axe bearded_axe',
 'houwelen': 'starter_pickaxe copper_pickaxe iron_pickaxe steel_pickaxe oak_cudgel boar_spear',
 'scheppen': 'copper_shovel iron_shovel steel_shovel starter_net bucket bucket_full',
 'wapens': 'winged_spear flanged_mace thorn_mace gravemoon_axe health_potion cave_salt',
 'harnas': 'leather_armor iron_armor mithril_armor coal chest_hinge rusty_buckle',
 'ronde2': 'starter_axe steel_axe starter_pickaxe starter_net mithril_armor crystal',
 'juweel': 'gem crystal diamond amber gold_nugget iron_ore',
}
for n, ids in SETS.items():
    im = Image.new('RGB', (1536, 1024), 'white')
    for k, i in enumerate(('beet_seed', 'root_ale')):
        a = Image.open(f'{D}/{i}.png').convert('RGBA').resize((512, 512), 0)
        im.paste(a, (200 + k * 620, 40), a)
    for k, i in enumerate(ids.split()):
        a = Image.open(f'{D}/{i}.png').convert('RGBA').resize((224, 224), 0)
        im.paste(a, (16 + k * 254, 720), a)
    im.save(f'{O}/iconen1-{n}-ref.png')
