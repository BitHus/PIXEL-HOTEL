Tool, weapon, armour and material icons (1 Jan). Sheets Desktop\Bladen\iconen1-*.png, drawn by Codex's image tool from the prompts beside this file
(make_subjects.py writes them, make_refs.py makes the style references). `bash build.sh <sheets dir> <out dir>` gives the 32 px Endesga 32 icons.
ronde2 replaces starter_net and mithril_armor of the first sheets (build.sh runs it later, so it wins).
Rough jewel: jewel_a is sprites/icons/gem.png; jewel_b to jewel_d are the other designs for the owner.
Run python art-src/ui-icons/iconen1-01jan/pickaxes.py without arguments to redraw the axes and pickaxes from one pixel grid per tool, including their iron HUD buttons.
Run python art-src/ui-icons/iconen1-01jan/shovels.py the same way for the three shovels and the iron shovel button.
Run python art-src/ui-icons/iconen1-01jan/swords.py the same way for the swords and the steel attack button.
Run python art-src/ui-icons/iconen1-01jan/weapons.py the same way for the other weapons (axes, maces, spears).
Run python art-src/ui-icons/iconen1-01jan/hammer.py for the hammer (button and tab).
These ids are out of pixel-24dec/model-ids.txt: never bake them from a model again.
