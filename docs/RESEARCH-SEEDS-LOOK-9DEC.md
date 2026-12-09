# RESEARCH: how block seeds should look (9 Dec 2026)

The owner said on 9 Dec: "I still don't like the block seeds." This doc covers how Growtopia and Pixel Worlds draw seeds, why ours do not read, and one ORIGINAL design to replace them. The mock is `docs/art-sheets/seeds-9dec/mock.png`: a direction sheet, not game art.

## 1. What we have now (7 Dec, SEED CHARMS R2)
- Bag icon (`client/src/three/fx/seedPodCharms3d.ts`): every block, splice, furniture, clothes and drink seed is a blob in one of 18 shapes (round, drop, ridged, speckled, gem, shard ...), drawn in two colours of what it grows. The shape comes from a hand table or a hash. Rarity is shown by glints, plus a halo for legendary.
- Planted (`client/src/three/blocks/plants3d.ts` `blockbud`): at the sprout stage every seed shows the same two leaves. The ripe plant is a thin stalk with a 0.24-unit cube and a coloured slab on top. On the land it reads as a dark green twig (see `docs/art-sheets/farm-fv5/412-03-row-planted.png`).
- Food seeds keep their burlap sacks (FV4). That part works.

**Why it does not read:**
1. **No category read.** 18 different silhouettes means a block seed does not look like "a block seed". The bag row looks like candy, beads, eggs and gems (`docs/art-sheets/seeds-blocks-7dec/seeds-before-after-dark.png`).
2. **No identity read.** The shape is arbitrary. A brown speckled egg is dirt, an orange ball is clay, a grey ball is stone. You have to learn the table, and nothing on the seed looks like its block.
3. **Weak rarity read.** A small glint at 44 px is easy to miss, and the 7 Dec owner rule says "rare things must LOOK rare".
4. **The plant does not say what you will harvest** until it is ripe, and even then the cube is tiny.

## 2. What Growtopia does (checked against growtopiawiki.com sprites, 9 Dec)
- **One seed silhouette for every item.** It is a small teardrop pointing up and right, with a thick dark outline. Each seed differs only by a base colour plus a pattern overlay (stripes, spots, a swirl) in two colours per item. The wiki infobox lists those two "seed colours" next to each item, for example Dirt `#603913` + `#A67C52`. The sprites I looked at (Dirt, Lava, Rock, Door, Wood Block and others) all keep the same shape. Result: you see "a seed" at once, and the colours hint at the block.
- **The tree is built from parts.** A shared trunk sheet plus a shared leaf or crown sheet (8 crown shapes, 8 trunks; `Tree_Sprites.png`) is tinted at runtime in the item's colours. A Rock tree is a grey pine, a Lava tree a gold puff on a red trunk.
- **The ripe tree carries small copies of the real item as fruit.** That is the moment you see exactly what you will harvest. This is from memory of the game: the wiki pages I could fetch do not describe it.
- **No rarity on the seed itself.** Rarity is a number in the item text, and it sets the grow time. Description text: "Plant this seed to grow a X Tree."
- **Why it reads:** one constant silhouette gives the category, the item's own colours give the identity, and the real item on the tree confirms it. All of it is cheap: one sprite, tinted.

## 3. What Pixel Worlds does
- The same loop: plant on a block, it sprouts, then grows into a tree, and a punch harvests blocks, sometimes seeds and gems. Two compatible seeds on one tree crossbreed it, and "the growing tree's appearance will change". While you hold a compatible seed, a grid shows over the tree. New recipes go into a Recipe Book with 10 tiers. (Source: pixelworlds.fandom.com Game Guide and Crossbreeding, read through the wiki API.)
- Each item also carries a tier and a rarity letter (for example `rarity = C`, `tier = 2` in the item infobox), and items are marked Farmable.
- NOT VERIFIED: the seed and tree sprites themselves. The wiki image host refused the download (403), so I did not look at their art. From memory, the look is like Growtopia's: one seed shape tinted per item, and a tree showing the item when grown. Treat that as unconfirmed.
- **The useful lesson anyway:** a crossbreed CHANGES THE LOOK of the growing plant, and a "can splice" overlay shows while you hold a seed. We already show a splice marker. Our design keeps that.

## 4. Recommendation: THE HUSK SEED (our own design)
One rule: **the husk says "block seed", the block in it says which block, and the husk's colour says how rare.**

- **Bag icon.** A rounded wooden HUSK cup, the same shape for every block seed, with the real block sitting in it. The block is a soft mini cube with its own top and front faces: dirt crumbs, plank boards, cobbles, brick courses, a glass cross, moss, lava veins, quartz facets. A small leaf peeks from one lip, so it reads as alive. It is not a teardrop, an acorn or a sack: those belong to Growtopia, our old R1 icons and our food seeds.
- **Rarity is the husk itself**, following the 7 Dec owner rule and the earlier silver / gold / rainbow idea:
  - Common: wood husk.
  - Rare: silver husk and 1 glint.
  - Ultra rare: gold husk and 2 glints.
  - Legendary: rainbow sheen, a soft halo and 3 glints.
  - The slot's rank border stays as it is today.
- **Planted:** the husk sits half in a soil mound, the block top peeks out, and two lime seed leaves rise.
- **Growing:** a stalk lifts the CLOSED husk like a bud. Only a sliver of the block shows. The husk keeps its rank colour, so a rare plant looks rare in the field from the start.
- **Ripe:** the husk opens into three petals and the REAL block (about 3x today's cube, using the block's own material) sits in it, bobbing. Rare and better blocks get a glow in the husk colour plus glints. You see exactly what you harvest, and it takes Growtopia's lesson without copying the fruit-tree look.
- **Food seeds versus block seeds:**
  - Food seeds keep the burlap SACK in the bag and grow LEAFY crops (FV2 models).
  - Block seeds are HUSKS in the bag and grow a stalk and husk with a BLOCK.
  - The two families never share a silhouette.
- **Splice and other seeds** (furniture, clothes, drink): the same husk with a small model of the grown thing in it. That is phase 2. Saplings keep their root-ball tree.

Mock: `docs/art-sheets/seeds-9dec/mock.png`. It shows 8 blocks (dirt, planks, stone, brick, glass, mossy stone, lava glass, quartz) with the current icon, the new icon, planted, growing and ripe stages, a rarity ladder, the food sack next to a block husk, and a 44 px bag row compared with today. It is SVG drawn flat. The real build is a 3D baked charm in the R13-R15 soft-bake style.

## 5. Build size (client only: no rules, no SAVE bump, no numbers)
- New `fx/seedHuskCharm3d.ts`: the husk (a lathe cup with 2 lips, about 60 tris) plus the mini block, made from the block's own material or atlas (`blocks/blockIconBake.ts` already makes block icons). Rebake about 30 block seeds with `icon-bake --set=seedpod`.
- `plants3d.ts`: replace the `blockbud` form with husk stages (sprout, closed bud, open with the block). The husk tint by rank is 4 materials, shared. Realm instancing stays: one geometry per stage, the block mini shares the block's material.
- Tests:
  - Update `seedPodCharms3d.test` to cover the husk for block seeds.
  - Run the luminance gate.
  - Add a triangle budget for the ripe model (aim for 200 tris or fewer).
- Size: M, about 1 worker-day for block seeds and plants. Phase 2, the splice, furniture, clothes and drink seeds with a mini of the grown thing, is about another half day.
- Open for the owner: is the wood / silver / gold / rainbow husk right? Should the ripe block bob on an open husk, or hang 1 to 3 mini blocks as fruit (closer to Growtopia, so less our own)?

## Sources
- [Growtopia Wiki: Seed](https://growtopiawiki.com/w/Seed)
- [Growtopia Wiki: Tree](https://growtopiawiki.com/w/Tree) (Tree_Sprites.png)
- [Growtopia Wiki: Dirt](https://growtopiawiki.com/w/Dirt) (seed colours, seed and tree sprites 3.png / 3-tree.png)
- [Pixel Worlds Wiki: Game Guide](https://pixelworlds.fandom.com/wiki/Game_Guide)
- [Pixel Worlds Wiki: Crossbreeding](https://pixelworlds.fandom.com/wiki/Crossbreeding)
- [Pixel Worlds Wiki: Grass](https://pixelworlds.fandom.com/wiki/Grass) (tier and rarity letter)
- [pixelworldsfarm.blogspot.com](https://pixelworldsfarm.blogspot.com/2018) (growth rates)
