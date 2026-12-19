# Rare blocks and items: research and proposal (19 Dec 2026)

Owner, 19 Dec: the Growtopia gem, crystal and rainbow blocks look good and are not easy to get; research items and blocks where
needed. Pictures: `pixel-hotel-team/owner-blocks-19dec/` (ruby, gold, diamond and rainbow jewel blocks, two full tile sheets with
animated water, fire and element tiles). This doc is a proposal. No code and no ROADMAP change. We take patterns only, never art
or names.

## 1. What the three games do

### Growtopia
| Block | How you get it | Rarity number |
| --- | --- | --- |
| Crystal Block | A world event: one seed drops, 30 seconds to find it; also treasure hoards and holiday calendars [G1] | 100 |
| Ruby Block | Splice Crystal + Dreamstone seeds [G2] | 123 |
| Emerald Block | Splice Crystal + Acid seeds [G3] | 135 |
| Sapphire Block | Stack five crystals, "harmonize" them with the right blocks around them, break the result; cannot be spliced [G4, G5] | 100 |
| Rainbow Block | Splice Purple + Orange; common, mainly a splice ingredient [G6] | 28 |

- One number (rarity = sum of the parents) sets the gems a break gives, so depth in the tree is worth something [G7].
- Jewel blocks do almost nothing when placed. People want them to build with, to show, and as ingredients: Emerald goes into a
  staff, a headdress and a chair; Emerald + Ruby gives Rainbow Wings; Crystal goes into a top lock [G1, G3].
- The look: a big cut stone filling the whole cell, one strong colour, a bright rim and a diagonal shine. It reads from far away.
- Gem blocks can be painted in other colours; a harmonic crystal can be hunted for with a detector tool (crystals come from
  "Geiger" hunting) [G2, G5].

### Pixel Worlds
- Jewel Blocks come in colours by crossbreeding: Red Jewel = Coal + Red Block, tier 9, rare, about 9 hours to grow, and it can
  **not** be farmed (no multiplying) [P1].
- Some things are only in booster packs or drops and cannot be crossbred; one block is a drop of about 1 in a million from plain
  soil (from a search extract of the fan wiki, not checked on the page) [P2].
- Longer study in `RESEARCH-DEEP-PIXEL-WORLDS.md` (events, fishing cups, quests).

### Cubic Castles
- Emerald, ruby and diamond are **mined**, never crafted: buried in mines, each in its own biome, and you need a bomb to get one
  out. Once you own it, you can place and take it back without a bomb [C1].
- With an expensive cutter (which itself needs a diamond) the gem blocks become stairs and half blocks [C1].
- Crystals and glow shrooms in the caves give real light [C2].

### What makes something feel rare (all three)
1. You cannot buy your way there quickly, and it does not multiply.
2. It takes two or three different activities (mine + farm + splice, or an event).
3. It looks different at a glance: cut facets, shine, light or movement, not only another colour.
4. It is useful for showing off and as an ingredient for something even better.
5. There is one top trophy (the rainbow) that stands for "I did all of it".

What we do not copy: 30-second world events (we have no timers that expire), pack-only rares, one-in-a-million drops, or their
names and shapes.

## 2. Proposal: 14 original rare things

What we already have: 154 tree blocks (incl. the 23 rare works: rimed, ember, gilded; their agents rime / live cinder / gilt are
found only in wild rock), Hearthstar and Moonwell at the top of the legendary road, the precious-block rule (ultra rare and
legendary: asked before placing, long press to break), and mine finds that have few uses (crystal, gold nugget, diamond, amber,
night pearl, resin).

**Idea: jewel blocks are SET, not grown.** You make them at the carpentry bench (`recipes.json`, `makesKind: material`, as the
lantern block already is) from mine finds plus rare worked blocks. So one jewel needs the mine AND the land. No seed, no
multiplying, no gems, no pack, no change to any old splice pair.

**Our own look (not their cut square):** a dark iron-and-oak lantern frame on the cube edges, a faceted stone inside, and a
glowing **heart shape of its own** in the middle that lights the cells around it. Each jewel has a different heart, so they differ
by shape as well as colour. It fits the tavern.

| # | Name | Rank | Look | Made from (proposed) |
| --- | --- | --- | --- | --- |
| 1 | Cinderheart | ultra rare | deep red facets, a coal that pulses, warm light | 6 crystal + 2 ember brick |
| 2 | Tarnwater | ultra rare | blue facets, a slow water line inside | 6 crystal + 2 rimed glass + 1 night pearl |
| 3 | Fernlight | ultra rare | green facets, a curled fern that glows | 6 crystal + 2 green porcelain + 3 resin |
| 4 | Honeyknot | ultra rare | amber with a small leaf caught inside | 2 amber + 2 gilded bog oak |
| 5 | Sunvault | ultra rare | beaten gold, rivets, a shine that sweeps across | 8 gold nugget + 2 gilded marble |
| 6 | Stillfrost | ultra rare | clear stone, white frost star, throws small rainbow spots | 3 diamond + 2 rimed marble |
| 7 | Sevenfold | legendary | leaded window in seven colours, the light turns colour slowly | one each of 1 to 6 + 1 Hearthstar OR Moonwell block |
| 8 | Hearth-in-a-Jar | ultra rare, moving | a small flame flickers behind glass | 1 ember flint + 2 glass + 1 Cinderheart |
| 9 | Stormjar | ultra rare, moving | dark glass, a white flash now and then | 1 rimed glass + 1 gilded obsidian + 1 Tarnwater |
| 10 | Rootheart | ultra rare, moving | living wood that opens and closes its leaves | 2 gilded bog oak + 1 Fernlight + 1 golden acorn |
| 11 | Jewel stairs and slabs | as the jewel | the same facets in shapes | 1 jewel block gives 2 pieces, needs a Jeweller's saw |
| 12 | Jeweller's saw (tool) | ultra rare | small frame saw with a bright blade | 2 diamond + 1 mithril bar (once) |
| 13 | Dowsing lantern (tool) | rare | a hand lantern that glows brighter near a rare node or a rime / cinder / gilt spot | 3 crystal + 1 lantern block |
| 14 | Jewel plinth (tavern furniture) | rare | stone foot, one jewel turns slowly above it | 4 marble + 2 gold nugget + 1 crystal |

### How hard (targets; all supply numbers must be measured first)
- Already in the code: live cinder 2% per wild rock beside lava (about 50 such rocks), rime 1.2% under open sky (about 85), gilt
  0.6% in the deep vein (about 170); these agents never multiply. A mine floor has at most 2 rare nodes (crystal, gold, diamond;
  diamond has the smallest weight).
- Target: the first jewel after about **3 to 5 days** of keen play (about a week casual); all six after 2 to 3 weeks; Sevenfold
  after 4 to 6 weeks and never cheaper than Hearthstar (RL1 rule).
- Before the numbers are fixed, add `npm run simulate:jewels` (finds per mine trip and per land session). Change recipe counts,
  not drop rates.

### Fairness (CLAUDE.md 9 and 13)
No real money, no gems, no pack, no timers, no limited offers, no chance in the craft itself (the card shows exactly what goes
in). Jewels are not bought or sold; tradeable later like all items.

### Which systems carry it
| Part | Existing system |
| --- | --- |
| Recipes | `shared/data/recipes.json` (carpentry, `makesKind: material`) |
| Blocks and ranks | `blocks.json`, the precious rule (`PRECIOUS_RANKS`), the lock files |
| Look, light, movement | `blockLooks.ts` (patterns, `glowOnly`, rarity effect); movement is the one new part |
| Supply | mine nodes, tree drops, `REALM_AGENT_FINDS`, splice tree |
| Book | a "Jewels" page with silhouettes |
| Showing off | plinth, regulars who notice a rare block (built, B5), postcard, room visits |
| Find moment | sound + sparkle + one line (DROPS-RARITY 3) |

Coder notes: new block ids need a SAVE bump and a server-first deploy; check that a block without a seed passes the lock test and
saveRepair; a land holds 255 kinds (palette); cap real lights per room for the phone (for example 8, the rest only emissive).

### One owner question
Precious blocks almost never come back when broken (an ultra rare 7%). For a jewel that took days that is very harsh.
**Recommendation:** jewel blocks still ask before placing and need the long press, but **always come back** when broken (no gems,
no seed). This is an exception to LR1, so the owner decides.

## 3. ROADMAP block (ready to paste; best fun per effort first)

```
### RARE JEWEL BLOCKS [LAND+MINE, layer 2-3] (owner 19 Dec; docs/RESEARCH-RARE-BLOCKS-19DEC.md)
- [ ] RB1 RARE LOOK KIT: iron-and-oak frame, facets, glowing heart, coloured light; contact sheet, artist + critic. Light cap on phones. S-M. three+art.
- [ ] RB2 FIRST THREE JEWELS: Cinderheart, Tarnwater, Fernlight as carpentry recipes + simulate:jewels + SAVE bump. Owner answer on "comes back when broken" first. S. shared+three+server.
- [ ] RB3 JEWEL MOMENT AND BOOK: sound, sparkle and one line when made or first placed; Book "Jewels" page with silhouettes and recipes. S. shared+three.
- [ ] RB4 JEWEL PLINTH: tavern showpiece with a slowly turning jewel; regulars remark on it. S. shared+three.
- [ ] RB5 THREE MORE JEWELS: Honeyknot, Sunvault, Stillfrost (gives amber, gold nugget and diamond a purpose). S. shared+three+art.
- [ ] RB6 DOWSING LANTERN: glows brighter near rare mine nodes and rare-agent rock. M. shared+three.
- [ ] RB7 SEVENFOLD: the one rainbow trophy, legendary, needs all six + a legendary-road block. S after RB5. shared+three+art.
- [ ] RB8 MOVING BLOCKS: Hearth-in-a-Jar, Stormjar, Rootheart (needs block animation; check draw calls). M. three+art.
- [ ] RB9 JEWELLER'S SAW: jewel stairs and slabs. M. shared+three.
```

## Sources
Fandom wiki pages refused automated reading (HTTP 402); where a fandom fact is used it comes from a search extract.
- G1 https://growtopiawiki.com/w/Crystal_Block
- G2 https://growtopiawiki.com/w/Ruby_Block
- G3 https://growtopiawiki.com/w/Emerald_Block
- G4 https://growtopiawiki.com/w/Sapphire_Block
- G5 https://growtopia.fandom.com/wiki/Guide:Crystals and https://growtopia.fandom.com/wiki/Blue_Crystal (search extracts)
- G6 https://growtopiawiki.com/w/Rainbow_Block
- G7 https://growtopiawiki.com/w/Rarity
- P1 https://pixelworlds.wiki.gg/wiki/Red_Jewel_Block
- P2 https://pixelworlds.fandom.com/wiki/Legendary_Soil_Block (search extract)
- C1 https://wiki.cubiccastles.com/index.php/Gemstones and /index.php/Emerald (search extracts)
- C2 https://forums2.cubiccastles.com/index.php?p=%2Fdiscussion%2F21888%2Fa-complete-mines-guide (search extract)
- Own docs: PLAN-SPLICE-TREE.md, PLAN-LEGENDARY-SPLICE.md, RESEARCH-DEEP-GROWTOPIA / PIXEL-WORLDS / CUBIC-CASTLES, RESEARCH-DROPS-RARITY.md
