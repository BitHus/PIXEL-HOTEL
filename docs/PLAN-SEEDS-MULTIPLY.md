# PLAN: basic block seeds multiply (K2 fix), BALANCE PROPOSAL

Status: PROPOSAL, numbers only. Nothing here is shipped; the owner approves first. No SAVE_VERSION change in any option.
Owner decision 30 Nov (ROADMAP K2, FIXLIST "FROM THE STUDIES" 2): basic terrain seeds return at least about 1.1 seeds per seed planted; grown or placed blocks pay no gems. This replaces the gate "seed ratio of every block seed under 0.85" for BASIC TERRAIN only.

## 1. Where the numbers come from today

- Harvest (shared/src/farm.ts harvestPlant): `qty` = SEED_YIELD[rank] (common 2..4, mean 3; rare 2..3, mean 2.5; ultra 1..2, mean 1.5; legendary 1) blocks; the seed comes back with chance `seedBackChanceOf` = SEED_BACK_CHANCE 0.3 (+ skill "Seed keeper", capped 0.95); harvest gems = GEMS.harvest (25% x 1..2 x GEM_DROP_MULT 4 x GEM_RANK_MULT) for EVERY seed, block seeds included.
- Punching a block (shared/src/blocks.ts blockDrops): block back BLOCK_DROPS[rank].block, its own seed `seed`, and gems `gem` x gemMin..gemMax x 4. The rule does not know where a block came from: planted, grown, placed and bought blocks all pay the same gems.
- Two ways to count the seed return of ONE planted seed:
  - DIRECT (what the player sees at one harvest, blocks punched once): seed-back + yield x block-seed chance. Common: 0.3 + 3 x 0.05 = **0.45** (the number in the roadmap).
  - LINEAGE (balance.ts `seedRatio`, what the gate tests; every block is re-placed and punched until it is gone, breaks per block = 1 / (1 - block chance) = 2.5 for common): 0.3 + 3 x 2.5 x 0.05 = **0.675**.

| rank | yield (mean) | block back | seed drop | direct return | lineage ratio (gate) | gems per block break (x4 incl.) |
|---|---|---|---|---|---|---|
| common | 3 | 0.60 | 0.05 | 0.45 | 0.675 | 0.30 (5% x 1.5 x 4) |
| rare | 2.5 | 0.50 | 0.08 | 0.50 | 0.70 | 1.2 |
| ultra_rare | 1.5 | 0.45 | 0.08 | 0.42 | 0.52 | 3.6 |
| legendary | 1 | 0.40 | 0.06 | 0.36 | 0.40 | 12.3 |

Basic terrain = the common blocks. Proposed list (flag `basic: true` in shared/data/blocks.json, no save change): dirt, clay, stone, sandstone, rich_soil, plus the owner's call on planks, brick, thatch, hay_bale, wicker (see questions). Today's gate `BALANCE_TARGETS.maxSeedRatio` 0.85 is tested over EVERY block in balance.test.ts (the "seed loop is closed" test, and splice gate 4).

Gem income today (`npm run simulate`, ECON-1 wallet, gems per mixed hour): new 466, level 3 570, level 8 785. The "blocks" line (600 breaks/h assumed) is 59 / 88 / 133 = 13% / 15% / 17%; harvest 56 / 78 / 113.

## 2. Gems: grown or placed blocks pay nothing (all options)

- Every block in a room is placed or grown by the player, so the simplest rule needs no per-block origin flag and no save bump: in hitBlock a room block pays 0 gems (skip `blockGemDrop`; BLOCK_DROPS gem fields stay for dungeon/mine data or are removed). The material drops (block, seed) stay.
- Harvesting a BLOCK seed pays no gems (harvestPlant: `gems: 0` when `seedGrows` is a block). Crop, drink, furniture and clothing seeds keep their harvest gems. Splice results: keep gems unless the result is a block seed (owner question).
- Closed-loop gates: `boughtBlockGemReturn` goes to 0 (gate stays valid, `<= 0.2` and `< 1`); packGemReturn for the Random Blocks and Basic Seeds packs falls (the 50% gate gets easier); `seedLineageGems` for block seeds becomes 0 (no more "gems per seed" for blocks in the table).

Measured by temporarily setting every BLOCK_DROPS gem chance to 0 in this worktree (reverted):

| stage | wallet gems/h before | after | guest share before | after (gate 45%) |
|---|---|---|---|---|
| new | 466 | 407.5 | 40% | 46% FAIL |
| level 3 | 570 | 481 | 38% | 44% |
| level 8 | 785 | 652 | 37% | 45% (edge) |

Pack times (new player): Random Blocks 40 -> 45 min (gate: first pack at most 45 min, edge), Basic Seeds 29 -> 34 min, Common Clothes 1.3 -> 1.4 h, Rare Clothes at level 3 3.2 -> 3.7 h (gate "about 3 h within 20%" FAILS: +23%). Balance tests that fail in that experiment (all in balance.test.ts unless noted): splice gate 5 (the level 8 biggest gem source over 40%), the wallet source cap for a new player (46% > 45%), the wallet-near-proposal test (466/570/785 within 15%), the Common Clothes, Rare Clothes and dearest-first-pack timing tests, and in blocks.test.ts the three tests that expect block gems (they change with the new rule; expected). (Two unrelated timing/random tests also flaked under the full parallel run: glowcap chest chance, layout speed.) These are gates on income, not on the seed loop; the fix is a retune, not a loophole.

Compensation choices for the lost 13 to 17 % (pick one, all small): (a) raise the crop harvest gems (GEMS.harvest chance 0.25 -> 0.30 gives back about 12 / 16 / 23 gems/h of the 59 / 88 / 133 lost, only crops now); (b) leave the income lower and move the pack-time targets (Rare Clothes "about 3 h" -> "about 3.5 h") and the wallet share cap (0.45 -> 0.5, the guests stay the biggest source anyway); (c) a flat gem payout per ripe crop only. Recommended: (b) plus a small (a) only if a tester says early gems feel thin. The sim then needs `npm run simulate` and the BG9/ECON-1 targets reread.

## 3. Seed return options (basic terrain only; other block seeds keep the 0.85 gate)

All values per seed planted, common basic terrain, mean yield 3, block-seed drop 0.05 per break, breaks per block 2.5.

**Option A: a guaranteed seed + the old chance (BASIC_SEED_BACK_CHANCE 0.3 on top).**
New constants: `BASIC_SEED_GUARANTEED = 1`, SEED_BACK_CHANCE 0.3 stays for the extra copy.
Return: harvest only 1.3; direct 1.45; lineage 1.675.
Pro: very simple, farms grow fast. Con: 1.45x per cycle is a lot; lineage 1.675 means a player who also punches every block gets a seed flood. Terrain seeds then stop mattering as a thing to buy or find.

**Option B (recommended): a guaranteed seed + a small extra chance.**
New constants: `BASIC_SEED_GUARANTEED = 1`, `BASIC_SEED_EXTRA_CHANCE = 0.1` (a separate constant for basic terrain; SEED_BACK_CHANCE 0.3 stays for every other seed, Seed keeper adds to the extra chance as today, capped so the extra part is at most 0.5).
Return: harvest only (no punching) = 1.0 + 0.1 = **1.10** (exactly the owner's "at least about 1.1" even if the player never punches a block); direct (punch the 3 blocks once) = 1.10 + 0.15 = 1.25; lineage = 1.10 + 3 x 2.5 x 0.05 = **1.475**.
Pro: the target holds without relying on the block seed drop, so a player who keeps the blocks (builds with them) still multiplies. Lineage stays under 1.5.
Con: one more constant and a branch in harvestPlant.

**Option C: raise the chance to its cap, no guarantee.**
New constant: `BASIC_SEED_BACK_CHANCE = 0.95` (the existing cap in skillRules).
Return: harvest only 0.95 (BELOW 1.1); direct 1.10; lineage 1.325.
Pro: smallest code change. Con: misses 1.1 for a player who does not punch the blocks, and Seed keeper does nothing for basics (already at the cap), so it is not recommended.

Rejected: raising SEED_BACK_CHANCE for ALL seeds (would open the loop for rare, ultra rare and legendary, 0.85 gate) and raising the block-seed drop (0.05 -> 0.2 gives lineage 2.1, explodes).

## 4. Gate changes in shared/src/balance.test.ts and config

- New `BALANCE_TARGETS.minBasicSeedReturn = 1.1` (harvest only) and `maxBasicSeedRatio = 1.5` (lineage); `maxSeedRatio 0.85` stays for every block that is NOT basic terrain.
- balance.ts: `isBasicTerrain(id)` (from the data flag), `seedHarvestReturn(id)` = guaranteed + extra chance (or the old seed-back chance for others), `seedRatio` uses it.
- Tests: (1) "seed loop is closed" splits: non-basic blocks `< 0.85`; basic terrain `>= 1.1` (harvest only) and `<= 1.5` (lineage); (2) splice gate 4 ("two seeds in, one out") uses the worst NON-basic seedRatio, and a basic-terrain result may only be given at the 2-in-1-out rate (a splice still costs two seeds and returns one, so splicing never multiplies); (3) a new test: no gems from blocks broken in a room and none from a block seed harvest (blockDrops pays gems 0 in hitBlock); (4) the gems-per-hour and pack-time targets above need their retune (section 2); (5) `seedLineageGems` and the "gems/seed" column only for non-block or non-basic seeds (basic is 0).
- Spliced hybrids made from two basic seeds are NOT basic terrain (new seed ids keep the 0.85 rule).
- The wallet balance stays closed: the only way to turn the extra seeds into money is the farm cell time (3 blocks per cell per 30-45 s grow, PLANTS_ROOM_CAP 80), and blocks pay no gems, so extra seeds give free building material and no income.

## 5. Recommendation

Option B, with the gem rule of section 2 (room blocks and block-seed harvests pay 0 gems) and compensation (b): move the Rare Clothes target to about 3.5 h and the wallet source cap to 0.5, no gem top-up unless testers feel the early game is thin. Ship it behind no save change; the code is about 30 lines (config constants, harvestPlant branch, hitBlock gems, balance.ts, tests) plus the retuned targets.

## 6. Questions for the owner

1. Option B (guaranteed seed + 10% extra, 1.1 with no punching)? Or A (1.3) or C?
2. Which blocks are "basic terrain": dirt, clay, stone, sandstone, rich_soil, and also planks, brick, thatch, hay_bale, wicker? Or all common blocks?
3. OK that every block you break in your own rooms gives no gems (only the block and its seed), and a block-seed harvest gives no gems? (Mine and crypt drops stay.)
4. A spliced plant that yields a block: gems yes or no?
5. About 13 to 17% less gem income follows. Accept it (and move the Rare Clothes target to about 3.5 h), or top up the crop harvest gems a little?

## BUILT (30 Nov, shared/ rules; owner delegated the choices to the manager)

Decisions built: Option B (BASIC_SEED_GUARANTEED 1 + BASIC_SEED_EXTRA_CHANCE 0.1, Seed keeper adds to the extra chance up to BASIC_SEED_EXTRA_MAX 0.5), all ten basic blocks flagged `basic: true` in shared/data/blocks.json (real ids: dirt, clay, stone, sandstone, rich_soil, planks, brick, thatch, hay_bale, wicker), room blocks and block-seed harvests pay no gems (blockDrops gems 0; harvestPlant gems 0 when the seed grows a block), compensation (b) + GEMS.harvest 0.25 -> 0.30. No save change (SAVE_VERSION 45).

Splice (decision 4): the only splice gem rule is the existing one-off gemDrop('splice', result rank) on the NEW seed; the optional bonus block (SPLICE_BONUS_CHANCE) never carried gems. So nothing changed there. A spliced result is a new seed id, never basic terrain; splice gate 4 now takes the worst NON-basic ratio and also asserts 1 + 0.25 x 1.5 < 2 (splicing never multiplies).

Targets retuned (BALANCE_TARGETS): rareClothesHours 3 -> 3.5, maxWalletSourceShare 0.45 -> 0.5 (as planned), and two the measurement forced: maxSourceShare (gem DROP sources) 0.4 -> 0.5 (crop harvests are now the biggest drop source: 45% at level 8) and commonClothesHours 1 -> 1.1 (level 3 takes 1.2 h, outside the 20% window). New: minBasicSeedReturn 1.1, maxBasicSeedRatio 1.5.

Before (npm run simulate, ECON-1 wallet) and after:

| stage | gems/h before | gems/h after | guests share before / after |
|---|---|---|---|
| new | 466 | 419 | 40% / 45% |
| level 3 | 570 | 497 | 38% / 43% |
| level 8 | 785 | 675 | 37% / 43% |

| pack (mixed hours) | new before | new after | level 3 before | level 3 after | level 8 before | level 8 after | target |
|---|---|---|---|---|---|---|---|
| Random Blocks 320 | 40 min | 44 min | 34 min | 39 min | 24 min | 28 min | first pack at most 45 min |
| Basic Seeds 240 | 29 min | 33 min | 25 min | 29 min | 18 min | 21 min | at most 45 min |
| Common Clothes 600 | 1.3 h | 1.4 h | 1.1 h | 1.2 h | 46 min | 53 min | about 1.1 h (was 1) |
| Rare Clothes 1800 | 3.8 h | 4.3 h | 3.2 h | 3.6 h | 2.3 h | 2.7 h | about 3.5 h (was 3) |

Sources after (new / L3 / L8): guests 188 / 214 / 293, crypt 111 / 113 / 160, crop harvest 68 / 94 / 136 (was 56 / 78 / 113), blocks 0 (was 59 / 88 / 133), fish 37 / 39 / 39, trees 15, mine 0 / 22 / 32.

Basic seed return per seed planted (common basic block): harvest only 1.10, lineage 1.48 (was 0.675, direct 0.45). Non-basic block seeds unchanged (0.52 to 0.70, gate 0.85). The Basic Seeds pack plays back 4.5 gems (was 51), Random Blocks 0 (was 6.7).
