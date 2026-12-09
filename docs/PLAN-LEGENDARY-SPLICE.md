# PLAN: LEGENDARY BLOCKS FROM A DEEP SPLICE ROAD (9 Dec 2026, proposal, owner decides)

Owner, 9 Dec: "Where do legendary blocks come from? Far up the splice tree, so you need to do a lot together? Or rare in the random
block pack. But always combine at most 2 things, then break those blocks, then 2 together again, otherwise it is too confusing."
Builds on OWNER-DECISIONS L19 ("one or two LEGENDARY BLOCKS, propose odds and sources before shipping"). Every number is a PROPOSAL.

Short answer: BOTH. The main road is a 5-step splice road (always two seeds), and the Random Blocks Pack gets a tiny lottery chance
(0.2% a roll, about 1 pack in 100). The road takes about one day of waiting and under an hour of tapping alone; friends halve the work.

Picture: docs/art-sheets/legendary-tree/tree.png (source tree.svg, redraw with `node docs/art-sheets/legendary-tree/tree.mjs <dir>`).

## 1. What Growtopia and Pixel Worlds do (research)
- ALWAYS TWO. Growtopia: plant seed 1, use seed 2 on the young tree; a third seed is refused. A pair that does not work says so. Pixel
  Worlds (crossbreeding) is the same, and the tree changes its look at once [GT-splice, PW-guide].
- THE LOOP. The new tree gives BLOCKS; breaking a block sometimes drops its seed; you plant those and splice again. Low tiers MULTIPLY
  (Pixel Worlds tier 1 Cave Wall gives about 1.9 seeds back per seed planted and broken), higher tiers barely (tier 2 Black Brick 1.28)
  [PW-farm]. So you mass-farm cheap seeds and "climb" ("massing") [GT-massing].
- DEPTH = RARITY. Growtopia rarity = the SUM of the parts' rarity: deeper splice = rarer = longer grow time and more gems [GT-rarity].
  The wiki groups recipes in tiers 1-5 / 6-10 / 11-17; Pixel Worlds' book has tiers 1-9 (+ specials), tier 1 cannot be made at all,
  high tiers grow 10 h to more than a day [PW-farm]. Wearables cannot be broken, so they END a chain.
- THE VERY TOP is often NOT a splice: Growtopia's Legen / Dary seeds come from a machine (Chemical Combiner) and never drop from blocks
  [GT-dary]. Legendary = a different source, kept scarce.
- HOW PLAYERS LEARN: mostly OUT of the game: the official advice is "keep your own notes" and look recipes up on the wiki [prior
  research RESEARCH-DEEP-GROWTOPIA 1.1]. The guessing is loved, the note-keeping is a chore the game never helps with.
- TRADE AND TEAMWORK follow from the shape: because mid-tier seeds barely multiply, each player specialises in one middle ingredient
  and sells or swaps it; the middle of the tree is the market, the top is the trophy you show off.

## 2. What OUR game does today (measured 9 Dec with the real rules, tsx on spliceRule.ts)
- 88 seeds, 79 splice-able, 17 "starters" (not splice-only). 3,081 pairs make something; 45 are hand-made (splice.json), the rest
  comes from the GENERAL HASH RULE (any two different seeds give a seed of a weighted category, rank = the higher input, 1 in 8 equal
  pairs one rank up, capped at ultra rare).
- THE TREE IS FLAT. From the starters: 49 seeds at depth 1, 16 at depth 2, ONE at depth 3 (braids, a common hair seed). The only
  legendary seed (Heartwood throne, furniture) is depth 1: cinder block + glowcap spore. No legendary BLOCK exists; the Random Blocks
  Pack's legendary weight is 0 (its ultra rare is always the cinder block).
- WHAT THE HASH RULE ADDS: width, not depth. Almost every pair "works", and one result has up to 110 different pairs (Lord's chair).
  Good for "try anything", bad for a sense of a ROAD: nothing tells you where you are going, rarity is luck (1 in 8), not depth.
- DISCOVERY TODAY: the Book's Splice tab, the clue ladder (after 1 try a seed's mixes name their CATEGORY, after 2 the result
  SILHOUETTE; never the name), the splice dialog shows rank + grow time, lineage "grown from A + B" on found seeds. There is no goal.
- SEEDS: a splice harvest gives ONE new seed (no luck, it never fails). Basic terrain seeds multiply (>= 1.1). Rare and ultra block
  seeds do NOT (plant one: 2-3 blocks, 30% seed back, 8% seed per broken block = about 0.7 seeds back). So every rare or ultra
  ingredient has to be spliced again from basics. That is exactly what keeps a deep result valuable, but it is not explained.
- CONFUSING TODAY: (1) too many pairs work, no road; (2) legendary is one step away for anyone with a cinder block and a glowcap;
  (3) rank jumps by hash, not by effort; (4) the clue ladder hints only at the NEXT step, never at a far goal.

## 3. The proposal: THE LEGENDARY ROAD
Two legendary BLOCKS, each FIVE splice steps above the basic seeds. Every step = exactly two seeds. The bottom three steps use
splices that ALREADY exist (the 4 hand-made ones and 5 results of the hash rule as it stands, checked 9 Dec); only the top two
steps are new.

| Step | Seed made (rank) | = seed + seed | Splice grows | Today |
|---|---|---|---|---|
| 0 | planks, stone, clay, thatch (common, basic) | bought / pack / they multiply | 30-45 s | exists |
| 1 | Glass (rare) | planks + stone | 21 min | special recipe |
| 1 | Lantern block (rare) | clay + thatch | 21 min | special recipe |
| 2 | Cinder block (ultra) | glass + lantern block | 3 h | special recipe |
| 2 | Amber block (rare) | clay + glass | 21 min | hash rule |
| 2 | Frost brick (rare) | glass + thatch | 21 min | hash rule |
| 3 | Lava glass (ultra) | cinder block + planks | 3 h | hash rule |
| 3 | Obsidian (ultra) | cinder block + stone | 3 h | hash rule |
| 3 | Quartz (ultra) | cinder block + glass | 3 h | hash rule |
| 4 | SUNSTONE (ultra, NEW) | lava glass + amber block | 3 h | NEW special (replaces: feast table seed) |
| 4 | STARCORE (ultra, NEW, the SHARED core) | obsidian + quartz | 3 h | NEW special (replaces: lava glass seed) |
| 4 | TIDESTONE (ultra, NEW) | frost brick + quartz | 3 h | NEW special (replaces: lava glass seed) |
| 5 | HEARTHSTAR BLOCK (legendary, NEW) | Sunstone + Starcore | 12 h | NEW special |
| 5 | MOONWELL BLOCK (legendary, NEW) | Tidestone + Starcore | 12 h | NEW special |

- The two legendaries (original designs): HEARTHSTAR BLOCK = a warm amber-gold block with a slow heartbeat glow and tiny rising
  embers, lights the room like a lamp. MOONWELL BLOCK = a deep night-blue block whose top face ripples like water under a silver
  shimmer, soft cool light, a quiet chime when stepped on. Both wear the legendary gold rank outline and halo (L19: rare must LOOK rare).
- SHARED MIDDLE (for friends): Starcore is needed by BOTH legendaries; Quartz feeds Starcore AND Tidestone; Cinder block feeds all
  three step-3 seeds. A "fire" friend (lava glass, Sunstone) and a "cold" friend (frost brick, Tidestone) both need Starcores.
- The cores are ultra rare BLOCKS too: plant one alone and it grows 1-2 core blocks (decor), but planting it on average LOSES the
  seed (0.5 back), so players keep cores for splicing, and spare cores are the thing to trade.
- One legendary = one whole tree. Proposed: a legendary seed gives NO seed back at harvest, and a broken legendary block ALWAYS comes
  back as itself (no seed, no gems), so you can move it but never multiply it, and it can never become a gem tap.

### What one legendary costs (counted, no luck, nothing lost)
- Hearthstar: 18 splices (glass 5, lantern 3, cinder 3, amber 1, lava glass 1, obsidian 1, quartz 1, Sunstone 1, Starcore 1,
  Hearthstar 1) from 19 basic seeds (6 planks, 6 stone, 4 clay, 3 thatch).
- Moonwell: 19 splices (glass 6, lantern 3, cinder 3, frost brick 1, quartz 2, obsidian 1, Tidestone 1, Starcore 1, Moonwell 1) from
  20 basic seeds (6 planks, 7 stone, 3 clay, 4 thatch). Both together: 37 splice cells, under the farm cap of 80.

### Time
- ALONE, perfect timing, everything in parallel: 0:00 glass + lantern, 0:21 cinder (+ amber, frost), 3:22 lava glass / obsidian /
  quartz, 6:23 the cores, 9:24 the legendary splice, ready at about 21.5 h. Six visits.
- ALONE, casual (two visits a day): about 2.5 days. Hands-on time: about 45 min for one legendary, about 80 min for both (the two
  roads run side by side, so both also take about 21.5 h).
- TWO FRIENDS: the WAIT stays about one day (the road is 5 steps deep for everyone), but each does half the work (about 40 min each
  for one legendary each), needs half the farm cells and half the basic seeds. With a READY core from a friend you skip steps 1-4 of
  that half; with both cores in hand only the last 12 h remain. That is the trade value of the middle.
- Making a SECOND copy costs the whole tree again (mid seeds do not multiply): legendaries stay scarce on the market.

## 4. The pack chance (Random Blocks Pack, 320 gems, 5 rolls)
- packs.json random_blocks rankWeights legendary 0 -> 0.4 (RANK_WEIGHTS legendary 0.5 x 0.4 = 0.2). The card then shows, per roll:
  Common 75.2% / Rare 20.1% / Ultra rare 4.5% / LEGENDARY 0.2% (Hearthstar block, Moonwell block, half each).
- Per pack: 1 - 0.998^5 = about 1.0%, so about 1 in 100 packs = 32,000 gems = roughly 60-75 hours of mixed play on average
  (gem income about 420-675 an hour). Far slower than the road on purpose: the road is the way, the pack is a happy surprise.
- Proposed extra card line (fairness rule "odds shown"): "Legendary: about 1 in 100 packs". The other ranks barely move (75.4 -> 75.2,
  20.1 -> 20.1, 4.5 -> 4.5). Gate: maxPackGemReturn stays green because a legendary block pays no gems.

## 5. How the player discovers it (no wiki needed)
1. GOAL FIRST. Book > Splice gets a "Legendary road" page: the two legendary blocks shown from day one as glowing gold silhouettes
   with "???" names. You always know there is something at the top.
2. THE ROAD FILLS IN. Each step on the page is "?" until you have found ONE of its two parents; then it shows the silhouette and a
   one-line clue; when you make it, the name and the pair appear (uses Player.seen + splicesFound, no new save field).
   Clues (original text, proposal):
   - Starcore: "Black glass of the deep, with the clearest stone."
   - Sunstone: "Glass that remembers fire, held in honey light."
   - Tidestone: "Brick of ice, and stone that is clear as water."
   - Hearthstar: "A sun in the hand, a star at the heart."
   - Moonwell: "The tide, under a star."
3. THE EXISTING LADDER STAYS: category after 1 try, silhouette after 2, plus the "could try" glow when the bag holds both halves of an
   unfound road step.
4. ONE NUDGE: the first time a player makes a cinder block seed, a Quill letter ("an old mason's note") points to the Legendary road
   page. Optional, small.

## 6. What must be built (size S-M, no SAVE bump)
| Part | Files | Size |
|---|---|---|
| 5 new blocks + seeds (3 cores ultra, 2 legendary), spliceOnly; cores marked `specialOnly` | shared/data/blocks.json, shared/src/blockTypes.ts (2 optional fields) | S |
| 5 new recipes | shared/data/splice.json | S |
| keep the hash rule FROZEN: `specialOnly` seeds stay out of the general pool (else every general result in block:ultra moves) | shared/src/spliceRule.ts poolOf (1-2 lines); spliceRule.test.ts golden must stay green | S |
| legendary blocks in the pack (`inPack: true` even though spliceOnly) + odds | shared/src/packs.ts packPool, shared/data/packs.json, packs.test.ts | S |
| legendary block: back 100%, no seed, no gems; legendary seed: no seed back | shared/src/config/blocks.ts BLOCK_DROPS.legendary, config/farm.ts + farm.ts harvest roll; balance tests | S |
| Legendary road page (pure derive from splice.json: nodes, found, clue) | NEW shared/src/legendaryRoad.ts + test, NEW shared/data/legendaryRoad.json (clues), client Book page (ui/bookPanel.ts or the 3D book) | M (about half a day) |
| Art: 5 block looks (two with glow + legendary halo), 5 seed icons | client/src/three block materials + seed charms, docs/art-sheets | M (about a day, artist) |
| Docs | CLAUDE.md 10b, BRIEF 10b, NOTES, OWNER-DECISIONS, ROADMAP | S |

- SAVE IMPACT: none (new ids are data; Player.seen and splicesFound already exist; SAVE_VERSION stays 55).
- SIDE EFFECT: three existing pairs change their result (lava glass + amber block was feast table seed; obsidian + quartz and frost
  brick + quartz were lava glass seed). A player who already found them sees the new result in the Book; a plant already growing
  from one of these pairs gives the new core seed. Feast table and lava glass keep many other pairs (83 and 13).
- TRADE: TRADE_LEGENDARY_ENABLED stays false at first; cores (ultra) trade once server trading lives (P4). Gifts are common-only, so
  until trading exists "together" means playing side by side, not handing cores over (see question 4).

## 7. Questions for the owner
1. Is about ONE DAY of waiting (2-3 days casual) and under an hour of tapping right for a legendary? If too fast: legendary splice
   24 h instead of 12 h, or a sixth step.
2. Pack chance 0.2% a roll (about 1 in 100 packs, 60-75 h of gems): OK, lower, or none at all?
3. Names and looks: Hearthstar block (warm, light) and Moonwell block (water shimmer, chime)?
4. Teamwork helpful (proposal: a solo player can always finish) or REQUIRED? And may a core seed be a GIFT between friends before
   trading exists (today gifts are common things only)?
5. Today a splice harvest gives the new SEED straight away (one, never fails). Growtopia gives blocks and you break them for seeds.
   Keep ours (simpler, no luck; proposal) or switch?
6. The Heartwood throne (legendary furniture) is one step from a cinder block + glowcap. Move it onto the road (for example
   Starcore + gilded chair) so every legendary is deep?

## Sources
- [GT-splice] Growtopia Wiki, Tree / splicing: https://growtopiawiki.com/w/Tree
- [GT-rarity] Growtopia Wiki, Rarity: https://growtopia.fandom.com/wiki/Rarity , https://growtopiawiki.com/w/Rarity
- [GT-dary] Growtopia Wiki, Dary Seed: https://growtopia.fandom.com/wiki/Dary_Seed
- [GT-massing] Quick guide to massing: https://gameplay.tips/guides/growtopia-quick-guide-to-massing.html
- [PW-farm] Pixel Worlds farming blog (tiers 1-9, growth rates, grow times): https://pixelworldsfarm.blogspot.com/2018
- [PW-guide] Pixel Worlds Wiki, Crossbreeding (via docs/RESEARCH-SEEDS-LOOK-9DEC.md): https://pixelworlds.fandom.com/wiki/Crossbreeding
- Earlier repo research: docs/RESEARCH-DEEP-GROWTOPIA.md 1.1, docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md 1.6, docs/RESEARCH-ITEMS.md.

## 8. BUILT 9 Dec (coder LR1; owner answers 9 Dec win over the proposal above)
- Owner: always exactly TWO seeds a step; legendaries far up the tree AND very rare in the Random Blocks Pack; "NO, the drops must be random, you
  must not always get a seed"; breaking gives "sometimes a seed, sometimes nothing, sometimes both, sometimes a gem ... most often nothing or gems";
  precious blocks have no safe pick-up ("the old diamond rooms were special because you rarely got them back"); "you may choose the numbers".
- So (question 5 answered: SWITCH): a BLOCK splice harvest gives the new BLOCKS (SEED_YIELD of its rank) and its seed only by chance (SEED_BACK_CHANCE
  0.3), no gems. Drink / dish / crop / furniture / clothes splices are unchanged (one seed). The road and the 5 recipes are as in section 3; the
  cores and legendaries are `specialOnly` (no hashed pair moved: spliceRule.test golden green). Pack legendary weight 0.4 (0.2% a roll).
- BREAK TABLE (config BLOCK_DROPS, real gems): common 0.14 / 0.11 / 0.06 x 1, rare 0.14 / 0.08 / 0.08 x 2-4, ultra rare 0.07 / 0.06 / 0.10 x 6-10,
  legendary 0 / 0.10 / 0.33 x 20-30 (block back / seed / gem chance x pile). Why the gem chances are low: the ECON-1 wallet gate (466 / 570 / 785,
  +-15%) had 0.3% room at the new stage; GEMS.harvest went back 0.30 -> 0.25 to pay for it. Wallet hour new / level 3 / level 8: 534 / 577 / 727
  before -> 535 / 579 / 732 after; breaking 12 / 18 / 28 gems an hour (2 / 3 / 4%).
- Pick up: common and rare whole in build mode; precious (ultra rare, legendary) never, except a block placed before 10 Dec 2026 and never hit since.
- TIME (tools/simulate-legendary.ts, 400 runs, 80 farm cells, real rolls): about 490 splices, 1,250 blocks broken (4,100 punches), 750 basic seeds,
  about 4.3 h hands-on for one legendary; perfect timing 1.2 days, visiting 4 times a day 3.3 days (90%: 5.3), twice a day 5 days (90%: 9).
  SUPERSEDED by 8b.

## 8b. SHORTER ROAD (owner 9 Dec, same day: "make everything less"; target ~2 h hands-on, 1.5-2 days at 4 visits, 2-3 at 2)
- Grow times untouched. Two levers: (1) the road is FOUR steps: the cores come from depth-2 seeds (SUNSTONE = cinder + amber, STARCORE = cinder +
  lantern, TIDESTONE = frost brick + glass; lava glass, obsidian, quartz left the road and their LR1 pairs went back to the general rule; these three
  pairs changed result instead: amber + cinder was quartz, cinder + lantern was obsidian, frost brick + glass was lava glass). (2) a BLOCK splice gives
  its seed with SPLICE_BLOCK_SEED_CHANCE 0.4 (was 0.3; Seed keeper adds, cap 0.8; never 1; plain harvests keep 0.3). Break table unchanged.
- Kept: random, never guaranteed, mostly nothing or gems when breaking, no loop (2 seeds in, at most 1 out), legendary never back whole, gates green.
- `npm run simulate:legendary` (400 runs, 80 cells; days from the FIRST visit; a keen player plants 1.3 x the expected need):

| goal | player | days median / 90% | splices | broken | punches | basic seeds | hands-on |
|---|---|---|---|---|---|---|---|
| Hearthstar | perfect | 0.8 / 0.8 | 209 | 549 | 1,803 | 310 | 1.8 h |
| Hearthstar | 4 visits a day | 2.0 / 2.0 | 209 | 548 | 1,802 | 310 | 1.8 h |
| Hearthstar | 2 visits a day | 3.0 / 3.0 | 209 | 548 | 1,802 | 310 | 1.8 h |
| Moonwell | perfect | 0.8 / 0.8 | 158 | 419 | 1,339 | 243 | 1.4 h |
| Moonwell | 4 visits a day | 1.2 / 2.0 | 157 | 419 | 1,334 | 245 | 1.4 h |
| Moonwell | 2 visits a day | 2.5 / 3.0 | 157 | 419 | 1,334 | 245 | 1.4 h |

- Planting only the expected need (margin 1): about 90 / 60 splices, 0.8 / 0.5 h hands-on, 2.0 days (90%: 2.2) and 3.0 days (90%: 4.5).
- The day floor is the chain (rare 21 min, cinder 3 h, core 3 h, legendary 12 h + 1 min): at 4 visits the legendary planted at 20:00 is ripe
  at 08:01, one minute after the morning visit; that minute (SPLICE_BONUS_MS) is why Hearthstar sits at 2.0 days, not 1.2. Owner lever if wanted.
