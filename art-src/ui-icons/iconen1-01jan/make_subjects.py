"""Writes the sheet prompts. Usage: python make_subjects.py <out dir>"""
import sys
HEAD = ("A sheet of six NEW game icons, three columns and two rows, in EXACTLY the pixel-art style of the two big icons (seed pouch and ale mug) in the upper row of the "
 "reference picture: chunky square pixels, each icon drawn on a 32 x 32 pixel grid and enlarged 16 times, one-pixel near-black outline, four or five flat shades per material, "
 "clear highlight at the top left, calm clean surfaces without speckle. {extra} The small pictures in the lower row of the reference are our OLD pictures of the same six things in the same order: "
 "keep what the thing is, its colours and its pose, but draw every one again by hand, bigger, crisper and with much clearer character; do not copy their muddy shading. Each icon is one connected object "
 "about 29 pixels across its longest side, the same scale for the whole family. No text, no labels, no emblems, no frames, no ground shadow, no glow, no loose specks. "
 "Pure white background, clear white space around every icon.\n")
DIAG = "Every tool lies on the same diagonal: handle end at the lower left, head at the upper right, handle about four pixels thick and straight. The six must be told apart at a glance by OUTLINE and by metal colour. "
S = {
'zwaarden': (DIAG, [
 "a worn beginner's SHORT SWORD: short broad dull blue-grey iron blade with one small nick in the edge, plain straight wooden crossguard, brown wood grip and round wooden knob",
 "a COPPER SWORD: a broad leaf-shaped blade, widest past the middle, bright orange-brown copper with a pale peach highlight edge, short golden brass crossguard, dark red leather grip, brass ball pommel",
 "an IRON SWORD: long straight broad blade of dark cool grey iron with a darker groove down the middle and a white edge, heavy square dark iron crossguard, dark red leather grip",
 "a MITHRIL SWORD: long slim elegant very pale silver-white blade with one clean pale cyan line down its middle, silver wing-shaped crossguard sweeping up toward the blade, dark red grip, silver pommel",
 "an OLD TAVERN SWORD: plain medium steel blade, simple curved-down dark iron guard, a long two-hand grip wrapped in bright red leather with two small loose red leather ends tied at the pommel",
 "a HARBOUR CUTLASS, rare: a strongly curved wide silver blade with a gold back edge, a big round golden basket guard around a navy blue grip, one round cyan crystal set in the guard"]),
'bijlen': (DIAG, [
 "a worn beginner's HAND AXE: small simple wedge-shaped dull blue-grey stone-like iron head tied to a pale wooden handle with crossed brown cord, no metal collar",
 "a COPPER AXE: rounded fan-shaped blade of bright orange-brown copper with pale peach cutting edge, medium brown oak handle, dark red leather grip",
 "an IRON AXE: a broad square heavy head of dark charcoal-grey iron with a thin white cutting edge and a blunt hammer back, oak handle, dark red leather grip, iron cap",
 "a STEEL AXE: a big elegant double-curved crescent blade of bright pale silver steel with a short spike at the back, dark walnut handle, dark red leather grip, silver cap",
 "a WOODLAND AXE weapon: narrow-necked hunter's axe, grey steel head, long slim handle wrapped completely in forest green leather",
 "a BEARDED AXE weapon: grey steel viking blade whose lower edge hooks far down along the handle, long slim handle wrapped completely in royal blue leather with dark iron rings"]),
'houwelen': (DIAG, [
 "a worn beginner's PICKAXE: short thick gently curved head of dull blue-grey iron tied to a pale wooden handle with crossed brown cord, blunt tips",
 "a COPPER PICKAXE: curved two-pointed head of bright orange-brown copper with pale peach highlights, oak handle, dark red leather grip",
 "an IRON PICKAXE: heavy angular head of dark charcoal-grey iron, one side a long point and the other side a flat broad chisel, oak handle, dark red leather grip, iron cap",
 "a STEEL PICKAXE: long slim sweeping crescent head of bright pale silver steel with two needle-sharp points and a silver collar, dark walnut handle, dark red leather grip, silver cap",
 "an OAK CUDGEL: a fat knobbly dark-brown oak club, much thicker at the upper end, two broad copper bands round the head, three round copper studs, copper knob at the handle end",
 "a BOAR SPEAR: long straight oak shaft with a green leather grip, a wide leaf-shaped bright steel spear head and two short dark iron lugs sticking out sideways just under it"]),
'scheppen': ("The three shovels and the net lie on the same diagonal: handle end at the lower left, head at the upper right, straight handle about four pixels thick. The two buckets stand upright and are identical except for their filling. ", [
 "a COPPER SHOVEL: small round spoon-shaped blade of bright orange-brown copper with pale peach edge, oak handle, dark red leather grip",
 "an IRON SHOVEL: square flat-ended broad blade of dark charcoal-grey iron with a raised middle ridge, oak handle, dark red leather grip, iron cap",
 "a STEEL SHOVEL: long pointed heart-shaped blade of bright pale silver steel with a clear white edge, silver collar, dark walnut handle, dark red leather grip",
 "an INSECT NET: a round hoop of dark iron with a deep cream-white mesh bag hanging down from it, mesh shown as a clear open grid of cream threads, oak handle with dark red grip",
 "an EMPTY WOODEN BUCKET: round oak staves in calm medium brown, two blue-grey iron hoops, iron bail handle arched above it with a red wooden grip, dark empty inside",
 "the same WOODEN BUCKET FULL of clear sky-blue water up to the rim with a white ripple"]),
'wapens': ("The first four are weapons on the same diagonal: handle end at the lower left, head at the upper right, straight handle about three or four pixels thick. ", [
 "a WINGED SPEAR, rare: dark red shaft with gold rings, a long bright silver blade between two golden wings that curve forward like a crescent, one round red ruby where they meet",
 "a FLANGED MACE: a big round head of six thick pale steel ribs with dark gaps between them, steel ring, purple leather grip, steel knob",
 "a BONE THORN MACE, rare: a round black iron ball with seven big clear cream-white bone thorns standing out all round, gold collar, dark purple handle, a violet crystal at the handle end",
 "a GRAVE MOON AXE, ultra rare: a huge double axe whose two blades are deep purple crescent moons with bright cyan cutting edges, joined firmly to a silver socket with a round cyan crystal in the middle, dark purple handle, silver spike end; one solid connected shape",
 "a HEALTH POTION standing upright: a round clear glass flask with thick pale glass walls, filled two-thirds with bright red liquid with two round bubbles and a white glint, short glass neck, brown cork tied with cream cord",
 "a heap of CAVE SALT standing upright: five clean blocky cube-shaped salt crystals, white with pale icy blue and cool grey shade sides, growing out of one small dark grey stone"]),
'harnas': ("The first three are body armours seen straight from the front, upright and symmetrical, without arms or head: each its own clear shape. ", [
 "a LEATHER ARMOUR: sleeveless brown leather jerkin with V neck, cream laces crossed down the chest, stitched shoulder caps, wide dark belt with a plain brass buckle, short split skirt",
 "an IRON ARMOUR: blue-grey iron breastplate with a raised middle ridge, two big round shoulder plates with rivets, dark belt, three rows of iron skirt plates below",
 "a MITHRIL ARMOUR, rare: gleaming pale silver and sky-blue breastplate with a narrow waist, pointed upswept shoulder plates with silver edges, fine scale pattern on the belly, gold neck edge and gold belt",
 "a lump of COAL: three angular glossy black and charcoal blocks piled together, big flat cut faces with cool blue-grey highlights, no orange, no white balls",
 "an old CHEST HINGE: an iron strap hinge seen at an angle, two long dark blue-grey leaf-shaped plates joined by a thick round pin in the middle, two clear round rivet holes in each plate, a touch of rust at the edges",
 "a RUSTY BUCKLE: one thick square belt buckle frame, rust brown with grey worn corners, one straight grey pin across it, and a short torn end of dark brown leather strap through it"]),
'ronde2': ("The first four lie on the same diagonal: handle end at the lower left, head at the upper right, straight handle about four pixels thick. ", [
 "a worn beginner's HAND AXE: one simple small wedge blade of dull blue-grey iron on ONE side only, a little square block of iron at the back, short pale oak handle, plain dark-brown leather grip, small iron cap at the handle end, no cord",
 "a fine STEEL AXE with ONE blade on ONE side only, like a woodcutter's axe: a tall broad fan-shaped blade of bright pale silver steel with a wide white cutting edge, a small square silver block at the back (no second blade, no spike), dark walnut handle, dark red leather grip, silver cap",
 "a worn beginner's PICKAXE: short thick gently curved two-sided head of dull blue-grey iron with a square iron eye in the middle, blunt tips, pale oak handle, plain dark-brown leather grip, small iron cap, no cord",
 "an INSECT NET seen from the side: a round hoop of dark blue-grey iron at the top of the handle, and from it ONE long pointed cream-white cloth bag hanging down to the right, soft folds and only four or five thick grey mesh lines, no fine grid",
 "a MITHRIL BREASTPLATE standing upright, symmetrical, seen from the front, rare: big smooth plates of saturated bright sky blue with pale icy highlights and deep blue shade, thick silver-white edges, pointed upswept shoulder plates, a gold neck edge, a broad gold belt, a short skirt of five large plain blue plates; no scales, no pattern",
 "a CLUSTER OF BLUE CRYSTALS: three clean sky-blue pointed crystals with sharp big facets, white highlight, deep blue shade side, growing from one small grey stone"]),
'juweel': ("The first four are four DIFFERENT designs for the same very rare treasure, a big ROUGH UNCUT JEWEL as dug from a mine, never a neatly cut gem; it must look precious and rare at first sight. Use sharp large facets with strong light and dark contrast from white-pink over hot magenta to deep wine purple. ", [
 "ROUGH JEWEL design A: one huge irregular magenta raw crystal bursting out of a cracked dark slate shell, thin veins of bright gold in the stone",
 "ROUGH JEWEL design B: a cluster of three thick magenta and violet crystal points, the middle one tall, growing from a lump of dark rock with two gold nuggets in it",
 "ROUGH JEWEL design C: a dark round stone broken open, its hollow filled with one big glossy rough magenta gem, the broken rim lined with a band of gold",
 "ROUGH JEWEL design D: one big chunky asymmetric uncut magenta stone with a white star-shaped glint on its largest facet, a strip of dark rock still clinging to its foot and gold flecks on the edge",
 "a CRYPT SHARD: one tall jagged splinter of dark violet-black crystal with a cold cyan edge along one side and a small second splinter at its foot",
 "a GOLD NUGGET: one smooth lumpy rounded rich yellow nugget with rounded bulges and dents, a white highlight, orange-brown shade side, clearly a soft melted lump and not a faceted rock"]),
}
POS = ('Top left', 'Top middle', 'Top right', 'Bottom left', 'Bottom middle', 'Bottom right')
for n, (extra, items) in S.items():
    open(f'{sys.argv[1]}/iconen1-{n}.subject.txt', 'w', encoding='utf-8').write(HEAD.format(extra=extra.strip()) + '\n'.join(f'{p}: {t}.' for p, t in zip(POS, items)) + '\n')
