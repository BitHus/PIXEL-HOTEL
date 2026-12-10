# PLAN: RARE FINDS GET A GOAL (RF, 10 Dec 2026)

Design spec only. Nothing is built. EVERY NUMBER HERE IS A PROPOSAL (appeal, baseValue, recipe counts, sizes, budgets) until the owner or the manager says otherwise.
Source: docs/AUDIT-OUTDATED-10DEC.md item 3. Direction (manager, owner told, delegated): each of the 12 rare finds becomes the STAR INGREDIENT of one rare decor piece, crafted at the workshop with the existing recipes.json pattern.
Owner rules that steer this: rare things must LOOK rare (L19), everything is an item, original art only, no new money.

## 1. THE PROBLEM (checked in the repo, 10 Dec)

- 12 finds are in no recipe, forge row, dish or drink: moon_membrane, night_pearl (bat), grave_ring, ancient_skull (skeleton), gilded_lock, greedy_heart (mimic), royal_bone, kings_heart (Bone King), gem, gold_nugget, diamond (mine), golden_acorn (legendary tree). Selling is gone (S1), trading is off; the only use is a curio-shelf slot.
- The item card already has a "Used in" section built from recipes.json (client/src/ui/itemLinks.ts:73, itemCard.ts:101). Today these 12 say "Not used in anything yet." A recipe row fixes that line with no UI code.
- Where they come from (shared/data/loot.json, mineBlocks.json, woodcut.ts, mineStep.ts):
  - crypt: rank first (RANK_WEIGHTS 75 / 20 / 4.5 / 0.5), times the table's rankMultiplier. Bat and skeleton: ultra rare 4.5%, legendary 0.5% of a drop. Mimic (0.6 / 2 / 3 / 4): about 13% / 2%. Bone King (0.4 / 2.5 / 5 / 10): common about 28%, ultra rare about 21%, legendary about 4.7%. These shares are derived from the data, NOT measured: the coder measures finds per hour with `npm run simulate:dungeon` in slice 1.
  - mine: `gem` = GEM_CHANCE 0.05 on every ore rock (plus skill points), so it is the most frequent of the 12; gold vein and diamond are rare blocks (0 to DIG_RARE_MAX 2 per floor, depth 3+, weights 2 and 1).
  - trees: golden_acorn = the legendary tree rank only.
- Out of scope: old_one_scale (big catch is off), spare clothes (trade). One line each in section 10.

OPEN CHECK FOR THE CODER (slice 1, before anything else): the mine pushes loot `{ item: 'gem' }` and drops.ts treats 'gem' like money for the magnet. Confirm with a test that it lands in Player.materials.gem (the ultra rare "Gem" item) and not in the wallet. If it is the item, also note the NAME CLASH: the wallet is "gems" in data and "coins" on screen, the item is "Gem". Proposal: rename the item's shown name to "Rough jewel" (id stays `gem`). Owner question 3.

## 2. DESIGN RULES FOR ALL 12

1. One find = one piece = one recipe. The find is the star: it is VISIBLE on the piece (the pearl floats, the ring sits on the finger), so a visitor can tell what it cost.
2. Rank of the piece = rank of the star find, except royal_bone (common find, Bone King only: the piece is rare).
3. LOOKS RARE, in the chunky 3D family (models/chunky*.ts language: fat rounded parts, 3 tones per material, light top-left, no black surfaces), each its OWN model (HAND_MADE, never modelOf + tint):
   - rare: one glowing or gilded part + a base trim in the rank colour (RANK_COLORS).
   - ultra rare: that + a soft light (FurnitureType.light) + one slow idle motion (turn, sway or pulse).
   - legendary: that + drifting motes in the star's colour + a floor glow pool + a taller silhouette than anything common in the room. Reuse the block look helpers (client/src/three/blocks/rareBlockFx.ts) where they fit, do not write a second sparkle system.
4. Decor only. No piece pays coins, gold, tokens, xp or items, ever. Reactions are looks and sounds.
5. inCatalog false, crafted only. Placeable in hotel and tavern (placeIn 'both'), like the other crypt and lake pieces.
6. Every recipe has at most 4 kinds of input (BENCH_SLOTS 4), so the Bench tab can find it too.
7. Supporting inputs come from the SAME place as the star (bat parts with bat finds), so a recipe reads like a memory of the run.
8. No SAVE bump: new furniture type ids and recipe rows are additive data.
9. Phone budget per piece (same gate as the keepsakes test): at most 10 draw calls and 2,400 triangles; idle motions run in ONE shared updater, off on low quality; lights reuse the existing furniture light path (no new real-time lights).

## 3. THE 12 PIECES

Sizes are build cells (1 cell = 32 px); "height" is the data field in px. Appeal is compared with today's rows: rare 0-5 (median 4), ultra rare 2-8 (median 7), legendary 10-14.

### Crypt: bat

**1. Moonveil Screen** (id `moonveil_screen`) from moon_membrane
- Rank ultra rare. Floor, 2 x 1 cells, height about 70, blocks walking. Hotel + tavern. Rotates 4 ways.
- Look: a three-panel folding screen. Dark rounded wood frame with small silver studs; the panels are thin, see-through silver-blue membrane stretched like a drum skin, with a crescent moon cut-out in the middle panel. A pale light sits behind it, so the membranes glow and the veins show. Idle: the panels breathe very slightly (a 2% sway).
- Reaction (cheap): use 'toggle' = the glow behind it on / off.
- Recipe: moon_membrane 2, bat_wing 6, planks 4, crystal 1.
- Appeal 7. baseValue 130. Light radius 96, cool, flicker 0.2.

**2. Nightpearl Orrery** (id `nightpearl_orrery`) from night_pearl
- Rank legendary. Floor, 1 x 1 cell, height about 100. Hotel + tavern.
- Look: a short fluted column of pale mithril with three thin brass rings tilted around its top. The night pearl, big as a fist and deep night blue with a single white glint, FLOATS above the column and turns slowly; three tiny star dots ride the rings around it. A soft dark-blue glow pool with a few star specks lies on the floor around the base. It should read as "a piece of the night sky indoors".
- Reaction: tap = the rings spin fast for 2 s and a chime plays (use 'toggle' state not needed; a one-shot look). If a one-shot is not cheap, skip it: the idle is enough.
- Recipe: night_pearl 1, moon_membrane 1, mithril_bar 2, crystal 3.
- Appeal 12. baseValue 380. Light radius 112, night blue, flicker 0.1.

### Crypt: skeleton

**3. Ringbearer's Hand** (id `ringbearer_hand`) from grave_ring
- Rank ultra rare. Table-top (onSurface, freeOnSurface, placeFree), 1 x 1 cell, height about 40; also stands on the floor. Hotel + tavern.
- Look: a chunky stone hand rising from a small round plinth, fingers up, the gold grave ring on the ring finger (oversized, with a green stone). A short candle stands in the open palm; wax has run down the wrist. Friendly, not gruesome: mitten-fat fingers.
- Reaction: use 'fire' = candle lit / snuffed (the existing fire toggle).
- Recipe: grave_ring 1, bone_dust 6, stone 2, rusty_buckle 1.
- Appeal 6. baseValue 90. Light radius 72, warm, flicker 0.6.

**4. Ancestor's Shrine** (id `ancestor_shrine`) from ancient_skull
- Rank legendary. Floor, 2 x 1 cells, height about 96. Hotel + tavern. Faces down only (a back-wall piece).
- Look: three stepped slabs of mossy grey stone with an arched niche on top. In the niche sits the ancient skull: large, cream, smooth and round, with a small gold circlet and one gold tooth. Two steady cyan flames burn deep in the eye sockets; fat cream candles of three heights stand on the steps, a few carved runes on the lowest step glow the same cyan. Motes rise slowly from the niche.
- Reaction: use 'fire' = eye flames and candles on / off (off: runes stay faintly lit so it still reads as rare).
- Recipe: ancient_skull 1, grave_ring 1, stone 8, crystal 2.
- Appeal 12. baseValue 330. Light radius 112, cyan, flicker 0.4.

### Crypt: mimic

**5. Gilded Vault Door** (id `gilded_vault_door`) from gilded_lock
- Rank ultra rare. WALL item, 2 cells wide (64 px), height about 60, free along the back wall band. Hotel + tavern.
- Look: a round iron vault door set in a stone ring on the wall, like a small bank vault: fat rivets, three gold spokes, and the gilded lock in the middle as a big heart-shaped padlock with a keyhole that glints. A thin line of gold light leaks from the door seam at the bottom, as if treasure lies behind it. Idle: the glint crosses the lock every few seconds.
- Reaction: tap = the spoke wheel turns a quarter and clunks; the door never opens (there is nothing behind it, and it must not suggest loot).
- Recipe: gilded_lock 1, chest_hinge 4, iron_bar 2.
- Appeal 7. baseValue 140.

**6. Greedy Guts** (id `greedy_guts`) from greedy_heart
- Rank legendary. Floor, 2 x 1 cells, height about 64. Hotel + tavern. Rotates 4 ways.
- Look: a fat gilded piggy bank that is plainly a mimic: round barrel body on four stub legs, a curled tail, and a coin slot on its back that is a row of small blunt teeth. A round glass porthole in its side shows the crimson greedy heart inside, beating (a scale pulse about once a second, the porthole glow pulses with it). A few gold coins lie at its feet as part of the model. Funny first, rich second.
- Reaction: tap = the teeth slot snaps shut, a muffled gulp, one coin-shaped glint pops and fades. LOOK ONLY: it never gives or takes a coin (written into the test).
- Recipe: greedy_heart 1, gilded_lock 1, mimic_tongue 2, copper_bar 3.
- Appeal 12. baseValue 350. Light radius 80, crimson, pulse instead of flicker.

### Crypt: the Bone King

**7. Royal Bone Harp** (id `royal_bone_harp`) from royal_bone
- Rank rare (the find is common but only the Bone King drops it). Floor, 1 x 1 cell, height about 72. Hotel + tavern.
- Look: a small standing harp. The curved neck and pillar are two fat butter-gold royal bones joined by a crimson seal with the king's mark; five pale strings; a stone foot with a rare-colour trim. The gold is warm and polished, not skeletal grey.
- Reaction: use 'music' with an existing tune from shared/data/tunes.json (proposal: bard_ballad); the strings shimmer while it plays. If no placed piece uses 'music' in 3D today, fall back to a one-shot strum sound.
- Recipe: royal_bone 4, king_seal 1, wood 2.
- Appeal 4. baseValue 60.

**8. The King's Heart Bell Jar** (id `kings_heart_jar`) from kings_heart
- Rank legendary; the top piece of the 12. Floor, 1 x 1 cell, height about 110. Hotel + tavern.
- Look: a tall glass bell jar on a stand of gilded royal bones bound with a broken crown ring (the crown shards as jagged gold points around the base of the glass). Inside, the magenta King's heart hangs in the air and beats slowly; each beat sends a soft magenta ring of light up the inside of the glass. Plum mist curls at the bottom of the jar, magenta motes drift up outside it, and a magenta glow pool lies on the floor. The tallest, most lit thing in a room.
- Reaction: none needed; optional: tap = one strong beat and a deep drum sound.
- Recipe: kings_heart 1, crown_shard 2, royal_bone 4, glass 4.
- Appeal 14 (equal to the highest row today, the Grand jelly throne). baseValue 420. Light radius 120, magenta, pulse.

### Mine

**9. Jewel Rose Window** (id `jewel_window`) from gem
- Rank ultra rare. WALL item, 2 cells wide (64 px), height about 62. Hotel + tavern.
- Look: a round rose window in a chunky iron frame: five cut rose-and-orchid jewels as the petals around a clear glass heart, leaded lines between them. It is lit from behind, and it throws five soft coloured light spots on the floor in front of the wall (flat decals, no real light). Idle: the spots drift a few pixels like sun through leaves.
- Reaction: none.
- Recipe: gem 5, glass 4, iron_bar 1. (gem is the most frequent find, so it asks for 5.)
- Appeal 7. baseValue 150.

**10. Prospector's Lucky Pan** (id `prospector_pan`) from gold_nugget
- Rank rare. Table-top (onSurface, freeOnSurface, placeFree), 1 x 1 cell, height about 30; also on the floor. Hotel + tavern.
- Look: a tilted copper gold-pan on a small three-leg stone stand, a little wet gravel in it and three fat gold nuggets on top that catch the light (one glint crossing them now and then). A tiny pick leans on the rim. Rare-colour trim on the stand.
- Reaction: tap = the pan rocks once and the nuggets clink.
- Recipe: gold_nugget 3, copper_bar 1, stone 2.
- Appeal 4. baseValue 80.

**11. Diamond Prism** (id `diamond_prism`) from diamond
- Rank ultra rare. Floor, 1 x 1 cell, height about 80. Hotel + tavern.
- Look: a slim pale-stone pedestal with a mithril claw holding one large cut diamond, white with cyan faces, turning slowly. Light goes in white and comes out as a small fan of rainbow bars on the floor (flat decals in 5 palette colours) that turns with the stone. The only rainbow in the game's furniture, so it reads rare at once.
- Reaction: use 'toggle' = the stone stops / turns.
- Recipe: diamond 2, mithril_bar 1, crystal 2, stone 2.
- Appeal 8. baseValue 200. Light radius 96, white, flicker 0.

### Trees

**12. Golden Oak** (id `golden_oak`) from golden_acorn
- Rank legendary. Floor, 1 x 1 cell, height about 104. Hotel + tavern (owner question 4: also the farm / your land).
- Look: a young oak in a carved amber-and-clay pot, grown from the golden acorn: a fat warm-brown trunk and three rounded leaf clumps of GOLD leaves (gold, butter, orange tones), a few acorns hanging as small lanterns that glow. Now and then one gold leaf lets go, drifts down and fades on the floor. A warm gold glow pool under it.
- Reaction: tap = the crown shakes and six leaves flutter down (look only; it never drops an item).
- Recipe: golden_acorn 1, amber 2, resin 3, dirt 4.
- Appeal 12. baseValue 330. Light radius 104, gold, flicker 0.2.

### Table (all proposals)

| # | piece | star find | rank | cells | kind | appeal | baseValue | recipe |
|---|---|---|---|---|---|---|---|---|
| 1 | Moonveil Screen | moon_membrane | ultra rare | 2 x 1 | floor | 7 | 130 | moon_membrane 2, bat_wing 6, planks 4, crystal 1 |
| 2 | Nightpearl Orrery | night_pearl | legendary | 1 x 1 | floor | 12 | 380 | night_pearl 1, moon_membrane 1, mithril_bar 2, crystal 3 |
| 3 | Ringbearer's Hand | grave_ring | ultra rare | 1 x 1 | table-top | 6 | 90 | grave_ring 1, bone_dust 6, stone 2, rusty_buckle 1 |
| 4 | Ancestor's Shrine | ancient_skull | legendary | 2 x 1 | floor | 12 | 330 | ancient_skull 1, grave_ring 1, stone 8, crystal 2 |
| 5 | Gilded Vault Door | gilded_lock | ultra rare | 2 wide | wall | 7 | 140 | gilded_lock 1, chest_hinge 4, iron_bar 2 |
| 6 | Greedy Guts | greedy_heart | legendary | 2 x 1 | floor | 12 | 350 | greedy_heart 1, gilded_lock 1, mimic_tongue 2, copper_bar 3 |
| 7 | Royal Bone Harp | royal_bone | rare | 1 x 1 | floor | 4 | 60 | royal_bone 4, king_seal 1, wood 2 |
| 8 | King's Heart Bell Jar | kings_heart | legendary | 1 x 1 | floor | 14 | 420 | kings_heart 1, crown_shard 2, royal_bone 4, glass 4 |
| 9 | Jewel Rose Window | gem | ultra rare | 2 wide | wall | 7 | 150 | gem 5, glass 4, iron_bar 1 |
| 10 | Prospector's Lucky Pan | gold_nugget | rare | 1 x 1 | table-top | 4 | 80 | gold_nugget 3, copper_bar 1, stone 2 |
| 11 | Diamond Prism | diamond | ultra rare | 1 x 1 | floor | 8 | 200 | diamond 2, mithril_bar 1, crystal 2, stone 2 |
| 12 | Golden Oak | golden_acorn | legendary | 1 x 1 | floor | 12 | 330 | golden_acorn 1, amber 2, resin 3, dirt 4 |

All input ids exist today (materials.json or blocks.json: glass, planks, stone and dirt are blocks, which recipes already take). All 12 ids and names are free (checked against furniture.json and shared/data/furniture/*.json; near names that exist and were avoided: Merchant scales, Vault chest, Hoard of the crypt, Candelabra, Shard reliquary).

## 4. HOW THE PLAYER FINDS OUT

1. ITEM CARD (free): "Used in: Nightpearl Orrery (Craft)" appears by itself once the recipe row exists. Test it for all 12.
2. FIRST FIND TOAST: the first time one of the 12 enters the bag, one toast at reading pace: "A night pearl! The workshop can make something of this." Once per find id (Player.seen key, no SAVE bump). If the workshop is still locked by staged discovery (renown 300), the line is "Keep it safe: the workshop will know what to do." Never opens a panel.
3. WORKSHOP: the 12 recipes sit in the Crafting tab under one header "Rare finds", star ingredient icon first, the piece shown as its real baked icon (not a silhouette): seeing the prize is the reason to go back down. A row you hold the star for gets a small rank-colour dot on the Workshop button.
4. THE BOOK: the 12 pieces join the furniture tab (grey "???" until made, source text "Crafted from a rare find"). The find's own Book entry gets one more line: "Makes: <piece>". Book percent rewards: the furniture tab total grows by 12, so 100% gets harder: say so in the NEWS line and check bookRewards do not change in amount.
5. BENCH: recipes fit 4 slots, so the Bench tab finds them the normal way (no special case).
6. SHOWING OFF: the pieces are normal furniture, so room visits, the curio shelf and the profile card work without new code. Later (not this plan): a trophy for owning all four legendary pieces.

## 5. FILES TO TOUCH

Shared (coder):
- shared/data/furniture/rareFinds.json (NEW, 12 rows, the furniture/*.json pattern: light, use, wall, onSurface, facings, seats [], art boxes as the 2D fallback, icon) + its import in shared/src/furniture.ts.
- shared/data/recipes.json (+12 rows, no station = the Crafting tab).
- shared/src/types.ts only if furniture type ids are a closed union there (check first).
- shared/src/book.ts (source text for crafted rare-find pieces; "Makes" line) + book.test.ts.
- shared/src/rareFinds.ts (NEW, small): the list of the 12 find ids and their piece, the first-find toast rule (pure, reads Player.seen), used by tests and the client.
- shared/src/config: no new constants expected; if a number appears (toast once-flag aside), it goes in config, not in code.
- shared/src/balance.ts / balance.test.ts: only if the appeal check in section 8 needs a guard.
Client (coder): client/src/three/game (workshop panel header + dot), the toast call where finds enter the bag, client/src/ui/itemLinks.test.ts (+12 cases).
Client (artist): client/src/three/models/rareFinds.ts (NEW, 12 Build functions) + rareFinds.test.ts (budget), client/src/three/models.ts (HAND_MADE gets RARE_FIND_MODELS), client/src/three/fx/iconBakeList.ts (12 baked icons), the shared idle updater (one small file next to the models), sheets in docs/art-sheets/rare-finds/.
Docs: NOTES (new heading RARE FINDS), BRIEF 7 (one line), ROADMAP tick, NEWS line, a Quill letter line when it ships.

## 6. SLICES

Coder (opus), in order:
- RF-1 DATA + RULES (S): the open check on the mine `gem`; measure finds per hour (simulate:dungeon, mine sim, tree ranks) and put the table in NOTES; rareFinds.json with box art + modelOf-free placeholder, 12 recipes, book source, tests of section 7. Ships alone: the pieces are craftable with placeholder boxes behind nothing (no flag needed, but see owner question 1).
- RF-2 DISCOVERY (S): first-find toast, workshop "Rare finds" header and dot, Book "Makes" line, item card test.
- RF-3 REACTIONS (S, after the artist's RF-A2): wire use kinds (toggle / fire / music) and the one-shot taps; every one-shot is client only and changes no state.
Artist (opus), may start with RF-1 in parallel (files do not overlap):
- RF-A1 SHEET FIRST (S): one sheet with all 12 at room scale next to a common chair and a guest, by rank, to prove "the legendary ones are the first thing you see". Critic pass before modelling the details.
- RF-A2 MODELS (M): 12 models, 4 legendary first; budget test; baked bag icons; phone look at 412 x 915 and 360 x 780 in a real tavern.
- RF-A3 MOTION + GLOW (S): the shared idle updater, motes, floor glow pools, light rows; low quality = still, lights kept.

## 7. TESTS

Rules (shared, Vitest):
- every one of the 12 finds is an input of exactly one recipe in this set, and every recipe's inputs exist as a material or block id; at most 4 input kinds.
- CRAFT: with the inputs in the bag, craft gives exactly 1 piece, takes exactly the inputs, writes ONE ledger entry (reason 'craft'), changes no gems, gold, tokens or xp beyond what craft does today.
- PLACE: each piece places in a hotel room and in the tavern (placeIn both), the wall pieces only on the back wall band, the table-top pieces on a bar piece and a prep table and on the floor; refused on the door zone.
- NOT LOST: place, pick up, place again, upgrade the room (a piece in the new door zone goes back to the bag), save and load (a round trip through save.ts): the count of each piece is the same at every step. An old save (no rare-find pieces) loads unchanged.
- NO PAY: using or tapping a piece (toggle / fire / music) leaves wallet, bag and ledger untouched (one test loops all 12).
- APPEAL: the 12 rows respect the rank bands in section 3; tavernAppeal stays capped at 100 with all 12 placed.
- BOOK: all 12 show as "???" on a new save and as found after a craft; bookRewards amounts unchanged.
- TOAST RULE: first find returns the line once, never again; locked workshop gives the other line.
Client:
- itemLinks: each of the 12 finds has a usedIn line naming its piece.
- models: each of the 12 has its own HAND_MADE entry (no modelOf), at most 10 draw calls and 2,400 triangles, no pure-black material.
VISIBLE (one tester pass when the PC is free, not now): craft the King's Heart Bell Jar and the Jewel Rose Window from a debug bag, place both in the tavern at 412 x 915, zoom out: both are plainly seen and lit; pick up; reload; still in the bag.

## 8. ECONOMY CHECK

- NO NEW MONEY: no piece, recipe, tap or Book line gives gems, gold, tickets or tokens. The recipes are a new SINK for 12 finds and for bars, crystal, glass, amber.
- NO CLOSED LOOP: a piece cannot be turned back into its inputs (no uncraft, picking up returns the piece), cannot be sold (S1) and feeds no other recipe. The bench gives and takes nothing.
- THE ONE INDIRECT PATH is appeal: more appeal = guests come faster = more coins from serving. Bounds: tavernAppeal is capped at 100, copies of a type count full, half, quarter, and guests never exceed seats. All 12 together are 105 appeal on paper, but that needs four legendary finds; the seven non-legendary pieces are 43, which is the realistic reach in the first weeks and about what the existing crypt and jelly sets already give. Coder: run `npm run simulate` with +43 and with the cap reached and confirm BALANCE_TARGETS still hold (each source 15% to 85%); if a tavern already sits at 100 nothing changes. FALLBACK if the owner finds 43 too much: scale all 12 appeals by 0.7 (rare 3, ultra rare 5, legendary 8-10).
- GIFTS: only common things can be given; royal_bone is the only common find and is already giftable today, so nothing new. The pieces are rare or higher = not giftable.
- COMMISSIONS: check (RF-1) that the commission board never asks for one of the 12 finds or pieces (it pays ceil(value x qty x 1.2) gems); if it can, exclude them, so a find is never worth coins.
- TRADING LATER: finds and pieces are ordinary items, so both become tradeable when the server owns items; a crafted piece then holds the value of its star. Nothing here blocks that.
- baseValue of the pieces has no price use today (inCatalog false); it only ranks them. Kept near the sum of the inputs, like kings_banner.

## 9. OWNER QUESTIONS (recommendation first)

1. Ship RF-1 with placeholder boxes, or wait for the models? Recommend WAIT: a legendary find that turns into a grey box breaks "rare things must look rare". RF-1 and the artist run in parallel, one release.
2. Appeal numbers as in the table, or the 0.7 fallback? Recommend the table, after the simulate check.
3. Rename the mine item "Gem" on screen (proposal "Rough jewel"), since the wallet is "gems" in data and "coins" on screen? Recommend yes.
4. Golden Oak also placeable on the farm / your land? Recommend later, with the land plate.
5. A 13th piece for the Old One's scale when the big catch goes on? Recommend yes, same pattern.

## 10. NOT IN THIS PLAN

- old_one_scale: waits for the big catch (question 5).
- Spare clothes and second hats: a trade topic (AUDIT item 3, last line).
- A "four legendary pieces" trophy, a set bonus, pieces that react to each other: later, only if the 12 land well.
- New drop sources or changed odds: none. If RF-1's measurement shows a find takes more than about a month of normal play, the recipe count drops first (a proposal to the owner), never the drop table.
