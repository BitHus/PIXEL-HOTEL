# PLAN: EVERYTHING IS AN ITEM + CLOTHES WORTH WANTING (7 Dec 2026)

Owner, 7 Dec: "the clothing in the game is mediocre so far, and it would be more fun if literally everything in the game
is an item, including the clothing; that is more fun for the economy." Same day: "the clothes from the random packs are
not special; even the Rare Clothes pack gives nothing that feels rare."

Status: DESIGN + AUDIT. No production code was changed. All numbers are PROPOSALS until the owner answers section 7.
Mock sheets (throwaway shapes, not final art): docs/art-sheets/clothes-7dec/direction-a.png, direction-b.png, direction-c.png.
Checked in the code on 7 Dec (SAVE_VERSION 54), not in the docs. Where a doc disagrees with the code it is said.

## 0. THE SHORT VERSION

1. Clothes are NOT items today. A piece is a one-way unlock (Player.unlockedClothing, a list of ids, forever). Only the
   second and later copies ("spares", Player.clothingSpares) are counted, and only those can go into a trade. The copy
   you wear can never be traded, dropped or lost. 20 pieces are free for everyone and owned by nobody.
2. Almost half of every clothes pack roll is dead in 3D. The packs still hand out HAIR pieces, and 3D draws no hair
   (owner 3 Dec). Common pack: 40% of rolls are hair, 6% are the tunic everyone already has. Rare pack: 44% hair or tunic.
3. "Legendary" is not rare. The Rare Clothes pack rolls rare / ultra rare / legendary at 33% each. 70% of buyers hold a
   legendary after ONE pack, and there is exactly one visible legendary piece in the pool (the ember robe).
4. Rank does not show on the doll. At phone size (a doll is about 70 px tall) a common, a rare and an ultra rare top are
   the same box with a 1 to 2 px trim. Only pieces that change the OUTLINE or GLOW read (mock sheet B, phone strip).
5. Guests wear the player's rare clothes. guestDress3d.ts dresses townsfolk in jerkin, kilt, breeches (rare), the wayfarer
   cloak and the flower crown (ultra rare). What every NPC wears cannot feel rare.
6. Proposal: ONE wardrobe count per piece (SAVE 55, nobody loses anything), every piece a real counted item, four new
   slots (back, hand, face, shoes), one rarity language shared with blocks (none / sheen / twinkle / radiant), outfit sets
   from the game's own loops, and fixed pack pools and odds.

## 1. PART A: ITEM AUDIT (from the code)

"Item" below means: lives in the bag with a COUNT (or a uid), every gain and loss goes through ledger.ts applyChange,
and it could be put in a trade line (trade.ts) or lost.

| Thing | Today (file) | Real item? | Proposed | Why |
|---|---|---|---|---|
| Materials: crops, seeds, blocks, food, drinks, fish, ore, bars, wood, tickets, follower pets (ids) | Player.materials count, ledger, room drops, trade line 'material' | YES | keep | already right |
| Furniture, decor, gold display pieces, renown gifts | GameState.items (uid), ledger, trade line 'furniture' | YES | keep | already right |
| Trophies (25) and claw prizes (16) | furniture with noDrop true (trade.ts returns 'untradeable') | item, BOUND | trophies stay bound; claw prizes follow Q60 | a trophy is proof of a deed; a bought proof is worth nothing |
| Midwinter stamp + lantern string | material + furniture, tradeable | YES | keep | limited pieces are the Habbo-style rares |
| CLOTHING tops, bottoms, outer (38 ids incl. hair) | Player.unlockedClothing string[] (first copy absorbed) + clothingSpares counts; worn ids in GameState.look | NO (only spares) | ITEM: Player.wardrobe count per id, the worn copy included | section 2 |
| Free maker pieces (7 tops, 5 bottoms, 8 hair) + starter tunic | `free: true` in clothing.json, selectable by all, owned by nobody | NO | ITEM, cheap: the maker GIVES the picked starter pieces; the rest are a few gems at a tailor stall | so "everything is an item" is true and farming starter clothes with new accounts is pointless |
| The bare doll | body only | - | BOUND "linen underclothes" drawn on the body, not an item | nobody is ever naked, even after trading every piece away |
| Hats (13) | same unlock list; 5 bought (hats.ts buyHat, gems), 8 from deeds (hats.ts grantEarnedHats, book.ts) | NO | ITEM (wardrobe count) | same as clothes |
| Hair styles (15) | clothing.json slot 'hair'; 3D draws none | NO | stay LOOK DATA, not items; out of the packs; owned ids are kept | invisible things must not be pack prizes or trade goods |
| Colours ("dyes") | free fields in the look (shirt, legs, shoes, skin) from short lists (config LOOK_COLORS) | no dye item exists | commons keep the free colour list; rare and up have FIXED designer colours; later a DYE POT item (crafted, used up) opens extra colours for commons | colour as part of an item would split stacks (one stack per colour) and break simple trading |
| Floor and wall styles (16) | Player.unlockedStyles, forever, painted per cell for free (economy.ts unlockStyle, crafting.ts) | NO | stay unlocked forever ONCE USED; the unlock itself becomes an item: a PATTERN SCROLL you can trade or use (Habbo's "tradeable until bound") | floors are painted per cell without a count; counting tiles could make a floor vanish. Blocks are already the tradeable building item |
| Gear: swords, armor, pickaxe, axe, shovel, rod, bucket, watering can (20 ids) | Player.gear GearId[], one per slot, an upgrade REPLACES the piece before (forge.ts), never in the bag, never lost | NO | ITEM with an EQUIP slot (count in the bag, one equipped per slot); tradeable when trading opens, "needs level N" to equip; bare hands always work | section 3 |
| Potions | Player.potions number (not in the bag) | counter | later: a plain bag item | small, low value |
| Dungeon key | paid at the door (10), no item | no | keep | a fee, not a thing |
| Tavern tokens (claw) | TavernState claw.tokens, earned only, cap 20 | counter, BOUND | keep bound | the rule says earned only, never bought |
| The cat | Player.pet { name } from the pet basket | BOUND | keep bound (the basket is the item) | a named companion is not a trade good |
| Follower pets (3 ids) | bag materials (carnival), art not made | YES | keep; later a 'follower' equip slot | owner L14d: tradeable |
| Emotes (10) | emotes.ts EMOTE_IDS, all free, no ownership | NO | the 10 stay free forever; NEW emotes arrive as an EMOTE SCROLL (tradeable until learned) | nobody loses one; new ones become finds |
| Skins (tools, weapons) | do not exist (only named in ROADMAP EC10) | - | when built: items | - |
| Recipes | Player.benchFound, splicesFound (knowledge lists) | BOUND | stay knowledge | you cannot un-know a recipe; a traded recipe is a wiki line |
| Skills, level, xp, renown, Book, fish records | Player fields | BOUND | stay bound | progress, not goods |

Three code facts that matter for the slices:
- THREE CLOTHING GAINS SKIP THE LEDGER today: hats.ts grantEarnedHats (deed hats), farm.ts line 295 (a clothing splice
  harvest), and the free pieces (no entry at all). A conservation audit (ROADMAP EC2 / GT7) cannot count clothes yet.
- trade.ts already has a line `{ kind: 'clothing', id, qty }`; it moves SPARES only (Change.sellSpares). There is no
  selling of spares anywhere else (config SPARE_SELL is only named in comments).
- CLAUDE.md 9 says the clothes packs cost 75 / 225 gems. The code says 600 / 1800 for 3 rolls (shared/src/config/packs.ts).
  The doc line is stale; the code number is used below.

## 2. CLOTHING AS A REAL ITEM

### 2.1 Data shape (SAVE 55)
- NEW `Player.wardrobe: Record<clothingId, number>` = how many copies the player holds, the worn one included.
- GONE: `Player.unlockedClothing`, `Player.clothingSpares` (both are derived: owned = count >= 1, spares = count - 1).
- `GameState.look` keeps the worn ids as now. RULE: a slot may only hold an id with count >= 1, or be empty.
  Empty top or bottoms = the bound linen underclothes (drawn on the body). So the doll is never naked.
- New optional look fields for the new slots (section 5): `back`, `hand`, `face`, `shoesStyle`. Optional = old saves fit.
- Clothing stays its own map, NOT a MaterialId. Reason: MaterialId is a typed union built from data files and ids such
  as `apron` or `belt` would have to be renamed; the trade line kind 'clothing' already exists.

### 2.2 Migration 54 -> 55 (nobody loses anything)
For every save:
1. wardrobe[id] = 1 + clothingSpares[id] for every id in unlockedClothing.
2. +1 of every FREE top and bottoms and the starter tunic (13 pieces). Today the player may wear any of them at any time,
   so they keep that. (Hair: the look keeps its hair id; owned hair ids go into the wardrobe count too, they draw nothing.)
3. Whatever the look wears now gets at least count 1 (belt and braces for odd saves).
4. Tests (written first): for a set of old saves, every piece that was selectable before is selectable after; copies before
   (1 + spares) == count after; the look is unchanged and passes lookAllowed; the migration is idempotent on a 55 save.
New players: the maker shows the starter set; "Next" grants the picked top, bottoms (and a hat if none) through the ledger
(reason 'start'). The other starter pieces are sold at a TAILOR stall on the square for a few gems each (PROPOSAL 5 gems).

### 2.3 Ledger
- `Change.addClothing` stays (ids may repeat). `Change.sellSpares` becomes `removeClothing: Record<id, n>`; null if the
  count would go below 0.
- Taking the LAST copy of a worn piece: refused in a trade offer with the hint "Take it off first" (trade.ts problem code
  `worn`). The wardrobe panel's "take off" always works because of the underclothes.
- grantEarnedHats, the splice harvest and the starter kit go through applyChange (reasons 'deed', 'harvest', 'start').
  LedgerEntry.clothing already records the delta, so no new ledger field is needed.
- The Book: a first copy is a find (as now). A TRADE is no find (as now, NO_FIND_REASONS).

### 2.4 Sources and sinks (economy)
Sources (all exist except the tailor and the bench): packs (gems), deed hats (once per account each), splice seeds,
carnival prizes, Book rewards; NEW: tailor stall (starter commons, a gem sink), TAILOR BENCH recipes (cloth + crop dyes ->
common and some rare pieces; "items are for use": cloth finally has a job).
Sinks: pack price; tailor stall price; NEW SALVAGE: 3 spare copies of a rank -> 1 THREAD of that rank (a material) used in
set recipes; dye pots are used up. No clothing ever pays gems or gold back (keeps the NO SELLING rule; no new faucet, so
balance.ts gates do not move; one new gate test: salvage + bench is never a loop that gains items).
Trading later (server-owned, EC7): every wardrobe copy is tradeable, the first one too. That is the whole point: a
duplicate legendary is the thing you trade for the one you miss.

## 3. GEAR, STYLES, EMOTES (smaller, later slices)

- GEAR (slice R4): `Player.gearBag: Record<GearId, number>` + `Player.equipped: Partial<Record<ToolSlot, GearId>>`.
  Migration: every id in Player.gear gets count 1 and is equipped. The forge still eats the piece before (a sink stays).
  Bare hands keep working for digging, chopping and fighting (they do today: the dig route is "bare hands can dig"), so
  nobody is ever tool-less. Run death never takes equipped gear (CLAUDE.md 10: only the run bag). Trading a sword is
  trading power, so: tradeable only with EC7, and a piece shows "needs level N" (PROPOSAL copper 1, iron 5, mithril 10).
- STYLES (slice R5): buying, crafting or growing a style gives a PATTERN SCROLL (a material). Use it = unlocked forever
  (unlockedStyles stays). A scroll for a style you own stays in the bag as a trade good. Migration: none (owned stays owned).
- EMOTES (slice R6): the 10 stay free. `Player.emotes?: string[]` only for learned scroll emotes. No migration.

## 4. PART B: WHY THE CLOTHES READ MEDIOCRE (looked at clothing-r1.png, dolls-r3.png, clothes.ts, the mock sheets)

1. ONE TORSO BOX. Every top is the same rounded box (clothes.ts `torso`), told apart by plates 0.024 units thick standing
   0.008 units proud. A unit is about 57 px on a phone, so the difference between two tops is 1 to 2 px.
2. THE HEAD HIDES THE CLOTHES. The doll head is 0.74 wide, the torso 0.47. From the game camera the head covers the
   shoulders and the upper chest (the code says so itself: "the doll head hides any collar from the camera"). The visible
   clothing is a strip about 20 px high.
3. THE OUTLINE NEVER CHANGES. As black shapes, 16 of 18 tops and all bottoms but the skirt and kilt are the same doll.
   Only hats change the outline, and hats are not in the packs (`pack: false`).
4. RANK IS INVISIBLE. Common t-shirt, rare tunic, ultra rare cloak differ by trim and one star. On the phone-size rows
   of clothing-r1.png the ranks cannot be told apart. Mock sheet B proves the same thing for chest patterns.
5. NOTHING MOVES OR GLOWS. Only the hem bone sways. No piece has its own motion, light or particles.
6. TOO FEW SLOTS. top, bottoms, hat, outer (3 outer pieces, all from splicing only). No back, hand, face or shoes
   (shoes are a colour). With hair gone (owner 3 Dec) a hatless doll is a bare block.
7. COLOUR MEANS NOTHING. Every player may give every piece any of 9 colours, so a rare piece has no look of its own.
8. NPCS WEAR IT ALL. Guests wear rare and ultra rare pieces (guestDress3d.ts GUEST_WARDROBE).
9. PACKS: see 4.1.

### 4.1 What the packs really give (packs.json + packs.ts packPool, 3 rolls a pack)

| Pack (gems) | Rank odds per roll | Pool |
|---|---|---|
| Common Clothes (600) | common 66.7%, rare 33.3% | common 7: hoodie, apron, baggy, overalls + HAIR braids, bob, curly. rare 6: jerkin, kilt, breeches + TUNIC (everyone has it) + HAIR mohawk, spiky |
| Rare Clothes (1800) | rare 33.3%, ultra rare 33.3%, legendary 33.3% | rare 6 (as above). ultra rare 3: wayfarer cloak, moonweave + HAIR top knot. legendary 2: ember robe + HAIR crown braid |

- Dead rolls (hair that draws nothing, or the tunic duplicate): Common pack 45% of rolls, Rare pack 44%.
- Visible pieces in both packs together: 10, all tops and bottoms. No hat, no outer, nothing for the back or the hand.
- Legendary at 33% a roll: 70% of buyers have a legendary after one pack; half of those rolls are the invisible braid.

## 5. ART SPEC: CLOTHES ARE THE STAR

### 5.1 How the five games make clothes wanted (existing docs/RESEARCH-* + public pages, 7 Dec)
- GROWTOPIA: clothes are plain inventory items, so everything is tradeable; the wanted ones sit on the BACK (capes, wings)
  and change the outline, and many carry a visible effect or a move (the Dark Assassin's Cape and the Wings of Daidalos
  give a double jump). Prices in the store: clothes pack 50, rare clothes pack 500 (RESEARCH-DEEP-GROWTOPIA).
- PIXEL WORLDS: the monthly grand prize is a cosmetic such as wings or a hat; old ones exist only by trade = scarcity
  (RESEARCH-DEEP-PIXEL-WORLDS). Wearables include weapons and accessories as look pieces.
- HABBO: clothing is a tradeable FURNI until you "use" it; then it is bound to your looks editor. Rare clothing has a
  red hanger and is never sold again (help.habbo.com "Habbo Couture / Sellable clothing").
- CUBIC CASTLES: hats are the status piece on a cube-headed doll very like ours; rare hats and seasonal packs; players
  hate PAYWALLED clothes (RESEARCH-DEEP-CUBIC-CASTLES). Ours are earned in play only.
- TRAVELLERS REST: plain work clothes that fit the tavern world. Our commons should look like that; the show-off comes on top.
Honest limit: the wikis of Growtopia, Pixel Worlds and Cubic Castles gave search snippets only this session; no slot
lists could be confirmed. Nothing below copies a named item; all pieces are original.
Patterns we take: (1) clothes are inventory items; (2) the BACK and HEAD slots carry the status; (3) rare = an effect you
see from far; (4) limited pieces never return to a shop; (5) no paid clothes, ever.

### 5.2 ONE RARITY LANGUAGE (blocks and clothes; the block artist uses the same four words)
The rank set and the rank colours stay what the code has: ranks common / rare / ultra_rare / legendary; RANK_COLORS
palette 5 (brown) / 16 (blue) / 27 (purple) / 10 (amber) on slot frames, names, drop rings. The EFFECT ladder is the one
already in client/src/three/blocks/blockLooks.ts (RARITY): none / sheen / twinkle / radiant. Same words, same meaning:

| Rank | Effect word | On a BLOCK (exists) | On a CLOTHING piece (new) | Outline rule (the black-shape test) |
|---|---|---|---|---|
| common | none | flat pattern | one colour block + one trim; takes the player's colour | none needed |
| rare | sheen | +shine | a slow highlight sweeps ONE accent material every 4 s; fixed two-tone design colours | at least ONE part leaves the base doll outline by 6 px at phone size (0.1 unit) |
| ultra rare | twinkle | star glints | 2 to 4 star glints + ONE part with its own motion (cape swing, feather bob, lantern sway) + a metal or glow material | TWO parts leave the outline, or one by 12 px |
| legendary | radiant | glow +0.25 | steady glow + its own small particle (at most 12 points: embers, moths, snow, stars) + a shape no other piece has + a short sound when put on | the doll's black shape is not recognisable as the base doll |

Rules that make it obvious:
- A rank must be readable with the colours taken away (mock sheet A, row 2). Chest patterns are decoration, never the rank.
- Rare and up have FIXED colours chosen by the artist, so a piece is known at a glance ("that is the ember robe").
- Effects follow Settings 'Effects' and the reduced-motion preference; off = the glow stays, motion and particles stop.
- Guests never wear ultra rare or legendary pieces, and rare only on named NPCs (GUEST_WARDROBE is cut back, slice A4).
- The rank frame colour is the only place the four RANK_COLORS are used on UI; the piece itself is never tinted by rank.

### 5.3 Slots (today: hair [not drawn], top, bottoms, hat, outer)
| Slot | New? | What goes there | Reads from the front? |
|---|---|---|---|
| hat | no | brims, points, horns, crowns, helms: the biggest status slot now that hair is gone | always |
| face | NEW | spectacles, kerchief mask, eye patch, painted cheeks | only big shapes; keep to 4 pieces at first |
| top | no | must change the torso SHAPE: robe to the floor, poncho, puff shoulders, pauldrons | sides and hem only (the head hides the chest) |
| outer | no | scarf with a hanging tail, ruff, fur mantle, apron, tabard, belt | must stick out past the head (ruff, mantle) or hang low |
| back | NEW | cape, keg pack, bedroll pack, basket, shield, wings | ONLY what rises above the shoulders or spreads past the arms (mock C: a keg behind the body is invisible from the front; wings and capes are not). Each back piece needs a part over the shoulder line |
| hand | NEW | lantern, tankard, staff, broom, bouquet. LEFT hand; hidden while a tool or mug is held (held3d.ts owns the right hand) | yes |
| bottoms | no | bell skirt, wide trousers, striped hose | hem width only |
| shoes | NEW (was a colour) | tall cuffed boots, pointed shoes, clogs | cuffs and points only |
Hair stays out (owner rule). A hat therefore sits on the bare head and should be big.

### 5.4 Materials (mock sheet B, row 2)
Six materials, each with ONE read at 70 px: WOOL matte with chunky bands; LEATHER dark, straps and buckles; METAL bright
plates on dark cloth (the only strong highlight); SILK saturated with a gold edge and a soft sheen; FUR a bumpy mantle
edge; GLOW night blue with light points. One piece = at most two materials. Endesga 32 only, light from the top-left.

### 5.5 Outfit sets (mock sheet C)
A set = 4 to 5 pieces across slots, named after a loop of the game, each piece earned or found on its own:
Brewmaster (tavern renown), Crypt Knight (Bone King + forge), Lake Angler (fish records), Deep Miner (mine depth),
Harvest Hand (farm + splicing), Hedge Witch (festival, legendary). Later: Midwinter Royal, Carnival Jester.
SET BONUS = LOOKS ONLY: wearing every piece of a set adds one extra (foot sparkle in the set's colour, a small set mark
on the name ribbon, one own idle move). Never a stat, never gems. Data: shared/data/clothingSets.json, pure `setWorn(look)`.

### 5.6 The first 24 pieces, ranked (build order = show-off per triangle; R = redo of a piece that exists)
| # | Piece (id) | Slot | Rank | Comes from | What makes it special |
|---|---|---|---|---|---|
| 1 | Ember robe (ember_robe) R | top | legendary | Rare pack | floor-length robe, glowing hem, rising embers, flame collar past the head |
| 2 | Wayfarer cloak (wayfarer_cloak) R | top | ultra rare | Rare pack | real cloak with a swinging hem and a hood lump behind the head; star clasp twinkles |
| 3 | Moonweave (moonweave) R | bottoms | ultra rare | Rare pack | wide bell hem that glows, star glints |
| 4 | Short cape (short_cape) | back | rare | Rare pack | swings with the walk; sheen on the clasp |
| 5 | Pointed hat (pointed_hat) | hat | rare | Rare pack | tall bent point, wide brim |
| 6 | Lantern-moth wings (moth_wings) | back | legendary | Rare pack (2nd legendary) | four soft glowing wings that fold and open, moth motes |
| 7 | Jerkin (jerkin) R | top | rare | both packs | puff shoulders + a broad belt (outline at the shoulders) |
| 8 | Kilt (kilt) R | bottoms | rare | both packs | flared pleats that swing, pouch |
| 9 | Breeches + cuffed boots (breeches) R | bottoms | rare | both packs | wide boot cuffs |
| 10 | Bedroll pack (bedroll_pack) | back | common | Common pack | bedroll over the shoulder line |
| 11 | Long scarf (long_scarf) | outer | common | Common pack | tail hangs and swings |
| 12 | Wide straw hat (straw_hat) R | hat | common | tailor stall | brim wider than the head |
| 13 | Poncho (poncho) | top | common | Common pack | a square cone over the arms |
| 14 | Bell skirt (bell_skirt) | bottoms | common | Common pack | wide hem |
| 15 | Hoodie -> Hooded smock (hoodie) R | top | common | Common pack | a hood lump behind the head |
| 16 | Tankard (tankard) | hand | common | tailor stall | foam top |
| 17 | Hand lantern (hand_lantern) | hand | rare | Common pack | real warm glow at night |
| 18 | Ruff (ruff) | outer | rare | Common pack | a white disc wider than the head |
| 19 | Keg pack (keg_pack) | back | rare | renown rank gift (Brewmaster) | barrel head rises over the shoulders |
| 20 | Knight pauldrons (pauldrons) | top | ultra rare | Bone King (with the knight helm) | metal shoulders past the arms |
| 21 | Orb staff (orb_staff) | hand | ultra rare | Rare pack | glowing orb above the head, slow pulse |
| 22 | Fur mantle (fur_mantle) | outer | ultra rare | Midwinter (limited) | bumpy white ring, snow motes |
| 23 | Round spectacles (spectacles) | face | common | tailor stall | two brass rings |
| 24 | Jester cap (jester_cap) | hat | ultra rare | carnival prize | two horns with bells that bob |
Existing ids never change (CLAUDE.md 8); a redo keeps its id. Apron, baggy, overalls stay as plain commons.

### 5.7 Packs after the redo (PROPOSAL; odds are shown on the card as now)
| Pack | Odds per roll | Pool |
|---|---|---|
| Common Clothes | common 80%, rare 20% | common: hoodie R, apron, baggy, overalls, poncho, bell skirt, bedroll pack, long scarf. rare: jerkin R, kilt R, breeches R, hand lantern, ruff |
| Rare Clothes | rare 70%, ultra rare 25%, legendary 5% | rare: jerkin R, kilt R, breeches R, short cape, pointed hat. ultra rare: wayfarer cloak R, moonweave R, orb staff. legendary: ember robe R, moth wings |
- Out of both pools: all hair (`pack: false`), the tunic (everyone has it).
- Legendary: 33% -> 5% a roll (14% a pack). With real duplicates as trade goods a legendary stays worth having.
- Must be redone before the packs are worth their price: ember robe, wayfarer cloak, moonweave (pieces 1 to 3).
- The Rare pack needs at least 5 rare, 3 ultra rare, 2 legendary VISIBLE pieces: new are pieces 4, 5, 6, 21.
- Players who own hair pieces keep them (the count stays in the wardrobe). No refund is planned (private test).

### 5.8 Triangle budget (phone)
Measured today (art-src/blocky/pieceTris.ts): plain doll with t-shirt and trousers 1,134 triangles; heaviest mix (ember
robe, moonweave, gold crown, cloak) 1,651; the test cap BLOCKY_MAX_TRIS is 2,000.
| Part | Budget |
|---|---|
| body + face + underclothes | 620 |
| hat 260, top 320, bottoms 180, outer 160, back 280, hand 140, face 60, shoes 80 | 1,480 |
| a fully dressed PLAYER doll | cap 2,400 (raise the test cap for players only) |
| a guest | cap stays 2,000, and guests wear at most hat + one of back / hand |
| effects | sheen and twinkle = shader on the existing material (0 triangles); particles = ONE shared Points object per doll, at most 12 points, only for dolls within 8 units, at most 4 dolls at once |
Far figures (farFigure3d.ts) keep hat and back shapes only. All pieces of one doll stay ONE merged mesh as now, so the
draw calls do not grow; glow pieces share the existing 'glow' material kind.

### 5.9 The three direction sheets
- A SILHOUETTE FIRST (direction-a.png): each piece changes the outline; row 2 shows the black shapes. Strong at phone size.
- B MATERIAL AND RARITY (direction-b.png): one outfit climbs the four ranks. Finding: common / rare / ultra rare are
  nearly the same at 70 px until the outline changes; so the ladder needs A's outline rule.
- C OUTFIT SETS (direction-c.png): six sets from the game's loops, front and back. Finding: back pieces must rise over
  the shoulders to be seen from the front.
RECOMMENDED: C as the content plan, built with A's outline rule and B's effect ladder.

## 6. BUILD SLICES (a rules coder and an artist side by side; no shared files inside a pair)

| Slice | Size | Who | Files (owned) | What |
|---|---|---|---|---|
| R1 WARDROBE COUNTS (SAVE 55) | M | rules coder | shared/src/wardrobe.ts (+test), types.ts, save.ts (+test), ledger.ts, clothing.ts, packs.ts, trade.ts, hats.ts, farm.ts, newPlayer.ts, carnivalGames.ts, square.ts, trophies.ts; shared/data/clothing.json (`pack: false` on hair + tunic), packs.json (new odds); client/src/api/** compile fixes only | section 2.1 to 2.3; pack pools lose hair and the tunic; all three no-ledger gains go through applyChange. No look change. Gates: migration tests, balance.test packs, `npm run simulate` |
| A1 RARITY LADDER + REDO OF THE PACK PIECES | M | artist | client/src/three/people/blocky/clothes.ts, new blocky/rarityFx.ts (+test), blocky.test.ts, people/guestDress3d.ts (guests lose ultra rare pieces); docs/art-sheets/clothes-7dec/r1-*.png | pieces 1, 2, 3, 7, 8, 9, 15 redone under 5.2; sheen / twinkle / radiant on the doll (same names as blockLooks RARITY); before-after sheet with a phone-size row and a black-shape row |
| R2 NEW SLOTS + SETS (data and rules) | M | rules coder | shared/src/avatar.ts, clothing.ts (ClothingSlot + back, hand, face, shoes), new clothingSets.ts (+test), shared/data/clothing.json (new ids of 5.6), clothingSets.json, stalls.json (tailor rows), recipes.json (tailor bench), guide.json (maker step) | optional look fields, lookAllowed, starter grant in the maker, set detection, tailor stall. After R1 |
| A2 NEW SLOT ART: 12 PIECES | L | artist | new blocky/back.ts, hand.ts, face.ts, shoes.ts; hats.ts; figure.ts (slot order, player cap 2,400); look3d.ts; farFigure3d.ts | pieces 4, 5, 6, 10 to 14, 16 to 19 of 5.6. After A1; needs R2's ids |
| U1 WARDROBE PANEL | M | ui | client/src/three/charMaker/**, game/inventory3d.ts (Clothes tab with counts), ui/packsView.ts (reveal shows the rank effect) | wear / take off, counts, set progress, rank frame; pack reveal plays the piece's own effect |
| R3 SALVAGE + DYE POTS | S | rules coder | shared/src/tailor.ts (+test), materials.json | 3 spares -> 1 thread; dye pots; gate: no item loop |
| A3 PIECES 20 to 24 + SET EXTRAS | M | artist | blocky/** | the rest of 5.6, set foot sparkle and idle |
| R4 GEAR AS ITEMS | M | rules coder | shared/src/gear.ts, forge.ts, save.ts, types.ts; client/src/api/** | section 3 (needs the owner's yes, Q3) |
| R5 PATTERN SCROLLS, R6 EMOTE SCROLLS | S each | rules coder | shared/src/economy.ts, crafting.ts, styles.ts; emotes.ts | section 3 (Q4) |
Order: R1 and A1 start together and do not touch the same file. Then R2 with A2, then U1. R3 to R6 any time after R1.
Every slice: tests first for the rules, full test suite + type check, NEWS line, NOTES entry.

## 7. OWNER QUESTIONS (recommendation first)

1. EVERY piece of clothing is an item, the starter clothes too? RECOMMENDED YES: the maker gives you the pieces you pick,
   the other starter pieces cost a few gems at a tailor stall, and the bare doll wears bound linen underclothes so nobody
   is ever naked.
2. Deed hats (knight helm from the Bone King, gold crown from a full Book tab) tradeable? RECOMMENDED YES, each earned
   once per account; only trophies and claw prizes stay bound.
3. Gear (swords, armor, tools) as bag items you equip, tradeable once trading is live, with "needs level N"? RECOMMENDED
   YES; bare hands always work and the forge still eats the piece before.
4. Floor and wall styles: a PATTERN SCROLL you can trade or use; once used the style is yours forever? RECOMMENDED YES
   (floors are never counted per cell, so a floor can never vanish).
5. Art direction: C (sets from the game's loops) built with A's outline rule and B's rank ladder, with new slots back,
   hand, face and shoes; rare and up have fixed colours? RECOMMENDED YES.
6. Pack odds: hair and the tunic leave the packs; Common pack 80 / 20; Rare pack 70 / 25 / 5 (legendary was 33%)?
   RECOMMENDED YES. Players keep the hair pieces they own.

## 8. WHAT THIS CHANGES IN CLAUDE.md (only after the owner's yes; nothing was edited)

- 8 AVATARS: layers gain back, hand, face, shoes; "Character creation: look pickers" becomes "pick starter pieces, they
  are given as items". The id rule ("an id never changes") is KEPT.
- 9 ECONOMY: "New player ... no furniture in the inventory" gains the starter clothes; "duplicates = SPARES in the bag"
  becomes "every copy is an equal item" (13 FAIRNESS "duplicates are spares" stays true); pack odds change; the stale
  pack prices in that line (75 / 225; code 600 / 1800) should be corrected at the same time.
- 5 ROOMS: "unlockable styles ... unlocked forever" gains "the unlock is a pattern scroll until used" (Q4 only).
- 10c MINE / FORGE: "each piece replaces the one before" stays, but gear becomes a bag item with an equip slot (Q3 only).
- CURRENT STATE: SAVE_VERSION 55 (WARDROBE).
- 14 TUTORIAL rule: the maker changes, so its guide step is updated in slice R2.
Not changed: no real money, gems earned in play only, odds shown before buying, all rules pure in shared/, one ledger.
