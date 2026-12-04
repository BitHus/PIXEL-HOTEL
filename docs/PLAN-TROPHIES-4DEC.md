# PLAN: TROPHIES (TP), a trophy for every full collection (designer, 4 Dec 2026)

OWNER (4 Dec): when the player has collected EVERYTHING in a category (all fish, all crops, all ores, all drinks / dishes, the critters and finds of the land, all enemies, the clothes, a tab of the Book) they earn a TROPHY they can place in their hotel. Decor furniture: a showcase.

Spec only, no code. Counts below were read from the real data on 4 Dec (bookEntries per tab, MATERIAL_TYPES groups, CATCH_TYPES, clothing.json, bookLand entries); every count is ALSO a test, so the doc can never drift silently.

## 0. THE IDEA IN FIVE LINES
1. The Book tabs are too big for "everything" (Food and crops 190, Furniture 151, Splice 94). A trophy belongs to a SET: a small, named slice of the Book a player can really finish (12 fish, 13 crops, 8 ores ...). 21 sets in v1.
2. A full set makes its trophy READY. The player takes it in the Book ("Trophies" row, one tap); it lands in the bag as a normal furniture item through ledger applyChange. No gems, no gold, ever.
3. Each trophy is its own small original 3D piece on ONE shared plinth, in bronze, silver or gold by how hard the set is. It stands on any surface (table, bar, mantel, shelf, the new Trophy Shelf) in hotel or tavern.
4. NO SAVE BUMP. "Taken" = Player.seen[<trophy furniture id>] exists (applyChange writes it in the same step). The engraved date on the trophy is that entry's firstSeenAt.
5. Three BARREL trophies (bronze / silver / golden Pocket Barrel) count the trophies themselves: 5, 10, all.

## 1. WHY SETS AND NOT TABS (checked against the data)
| Book tab | entries | problem as "collect everything" |
|---|---|---|
| materials | 54 | holds 3 Midwinter items, 5 carnival items (flag off), 8 dyes, 21 enemy drops: a limited event would block the trophy for ever |
| blocks | 35 | fine as one set |
| furniture | 151 | 60 catalog, 44 crafted, 19 splice-grown, 16 claw, 6 Midwinter, 4 renown, 2 start, 1 notable: far too wide; Midwinter again |
| food | 190 | 88 seeds + 13 crops + 45 dishes + 44 drinks: four different hobbies in one number |
| fish | 18 | 12 fish + 6 "things" (old boot ... sunken crown) |
| enemies | 5 | fine, but 4 of 5 need DUNGEON_ROUND 2 |
| splice | 94 | 45 special recipes + 49 pool seeds |
| Land (own list) | 15 counted + 12 sightings | sightings (8 critters, 4 weather) live on the DEVICE, not in the save |

RULE S1 (fairness): a set NEVER contains an item whose only source is a limited event (MIDWINTER_IDS), the carnival (flag off), a retired piece, a gold piece, or another trophy. Tested.
RULE S2 (membership by rule, not by hand list): each set is a FILTER over existing data (group, source, slot), so new content joins its set by itself. A trophy once taken is never taken back when the set grows later; the Book row then shows "12 / 13" again with the trophy still marked earned.
RULE S3 (reachable): a set whose members cannot all be obtained in the shipped game has `open: false` in the data: it shows in the Book as a grey "Later" row, is never ready, and does not count for the Barrel trophies.

## 2. THE 21 SETS (v1) AND WHAT "COMPLETE" MEANS
"Found" uses the Book's own facts: Player.seen[id] exists (written only by applyChange for real finds: trades, shelf moves and drops are NO_FIND_REASONS, so a trophy can not be reached by borrowing items), Player.splicesFound, RealmState.landmarks / lanternHunt, clothing owned (free or in Player.unlockedClothing).

| # | set id | members (rule) | count 4 Dec | metal | open now |
|---|---|---|---|---|---|
| 1 | fish | CATCH_TYPES kind 'fish' | 12 | gold | yes |
| 2 | flotsam | CATCH_TYPES kind 'thing' (old_boot, driftwood, shell, glass_bottle, pearl, sunken_crown) | 6 | silver | yes |
| 3 | crops | MATERIAL_TYPES group 'crop' | 13 | silver | yes |
| 4 | ores | the Mine source list (book.ts ORES: copper, iron, mithril ore, gem, coal, gold nugget, diamond, crystal) | 8 | silver | yes |
| 5 | brews | group 'drink' without an _aged / _vintage / _reserve suffix | 11 | bronze | yes |
| 6 | cellar | group 'drink' WITH one of those suffixes (reserve needs cellar level 2) | 33 | gold | yes |
| 7 | dishes | group 'food' | 45 | gold | check (S3: every recipe cookable?) |
| 8 | blocks | group 'block' (the Blocks tab) | 35 | silver | yes |
| 9 | forester | tree drops (book.ts TREE_DROPS: wood, resin, amber, golden_acorn) | 4 | bronze | yes |
| 10 | dyes | materials made at the dye tub | 8 | bronze | yes |
| 11 | enemies | ENEMY_TABLES, each DEFEATED at least once (seen['enemy:x'].count >= 1; "met" is not enough, stricter than the Book tab on purpose) | 5 | gold | NO (DUNGEON_ROUND 1 = slimes only) |
| 12 | spoils | materials an enemy table drops ("Drops from: ...", incl. throne_piece) | 21 | gold | NO (same) |
| 13 | carpenter | furniture with a crafting recipe, minus S1 | 44 | gold | check |
| 14 | market | furniture with inCatalog true | 60 | silver | yes (a pure gem SINK: nothing comes back) |
| 15 | claw | claw prizes (isClawPrize) | 16 | silver | when CLAW_ENABLED |
| 16 | splice_recipes | SPLICE_RECIPES pairs in Player.splicesFound | 45 | gold | yes |
| 17 | splice_seeds | pool result seeds ever owned (the 'spliceSeed' Book cards) | 49 | silver | yes |
| 18 | hats | clothing slot 'hat' | 13 | silver | check (2 hats are Book rewards; gold_crown needs enemies 100%) |
| 19 | wardrobe | clothing slots top + bottoms + outer (13 + 10 + 3). HAIR is left out: the 15 hair ids draw nothing in 3D (owner 3 Dec) | 26 | gold | check |
| 20 | landmarks | LANDMARKS found (RealmState.landmarks), gen 2 land only | 7 | bronze | with ?life=1 |
| 21 | lanterns | lantern glimmers found (lanternsFound) | 5 | bronze | with ?life=1 |

LATER SETS (not in v1, each needs something first; rows stay out of the data until then):
- critters (8, 4 of them rare): today device-only sightings. Needs slice TP6: a sighting is written to Player.seen under 'sight:critter:<id>' through one GameAPI call (same no-bump pattern as 'find:<kind>' and 'served:<item>'). Weather (4) stays a sighting, no trophy (it is not collecting).
- daily finds (3 kinds) + secret spots (5, LW12): one "Finder" set when LW12 exists.
- regulars (6) and notable guests (12): a "Full House" set once their met-facts are checked to be in the save.
- weather fish (WA4), record sizes: not a set (a record is the Best-Catch Plaque's job, C5).
This also settles WA-Q3 / the LW13 fold-in line ("a trophy decor piece per full set"): the land sets are rows 20, 21 and the later critters / finder rows of THIS plan; LW13 itself keeps milestones only.

THE BARREL TROPHIES (the one tiered piece): Bronze Pocket Barrel at 5 trophies taken, Silver at 10, Golden at ALL open sets (rule S3: closed sets do not count, so it is reachable today and gets harder as sets open; once taken it stays).

## 3. TROPHY DESIGN (original; brief for the artists)
SHARED KIT (one look, like the icon charm family): every trophy = PLINTH + TOPPER.
- Plinth: a low rounded square foot (dark walnut, bevelled) with a small metal name plate on the front. Same mesh for all 24 pieces.
- Topper: the set's own shape, cast in the set's METAL with ONE accent colour from the Endesga ramp. Blocky with rounded edges (softBake kit of CREATURES R1: per-triangle colour bands, baked height occlusion, one matte material; metal = a lighter top band + one glint triangle top-left, no real reflections).
- Metals: BRONZE (warm brown-orange, verdigris in the creases) = rank rare; SILVER (cool grey, blue shadow) = rank ultra_rare; GOLD (butter-gold, orange shadow) = rank legendary. Ultra rare and legendary already sparkle (existing rank rule), so silver and gold trophies glint with no new code.
- Size: small decor, footprint 1 cell (32 x 32), height 36 to 44 px (about 0.6 block tall + topper), never above 48. Budget: <= 260 triangles, 1 draw call each (plinth and topper merged), no light, no animation in v1.
- Reads at phone size: one clear silhouette, no thin sticks (lesson of the cat whiskers), nothing under 3 px.

| set | trophy name (id `trophy_<set>`) | topper |
|---|---|---|
| fish | The Old King's Catch | a fat barbel leaping in an arc over a curl of water, tiny crown on its head |
| flotsam | The Bronzed Boot (cast in silver, the joke stays in the name plate: "It was a boot.") | an old boot with a small fish peeking out of the top |
| crops | Harvest Sheaf | a tied wheat-like sheaf with a turnip and a pumpkin at its foot |
| ores | The Mother Lode | a chunky rock split open, one faceted crystal (accent teal) inside |
| brews | First Round | a foaming tankard, foam as three soft balls |
| cellar | Cellar Master's Cask | a small keg on a cradle with a tap and one drop |
| dishes | The Golden Ladle | a round pot with a ladle standing in it and a curl of steam (a solid soft S shape) |
| blocks | Builder's Cornerstone | three stacked blocks, stair-stepped (the stack max of 3), a trowel leaning on them |
| forester | The Last Acorn | an acorn on two crossed leaves |
| dyes | Dyer's Drop | one big drop over a small tub, accent = rainbow band of 4 flat stripes on the tub rim |
| enemies | Bone King's Bane | a blocky crown resting on a round shield with a slime-shaped dent |
| spoils | Hoard of the Crypt | a small open chest (not a mimic: no teeth) with a skull-shaped coin on top |
| carpenter | Master's Mallet | a mallet standing on its head beside a tiny stool |
| market | Patron of the Square | a market stall awning (two stripes) over a little price tag |
| claw | The Lucky Claw | the three-finger claw holding a round plush ball |
| splice_recipes | The Great Graft | two different sprouts twisted into one stem with one star-shaped flower |
| splice_seeds | Seed Keeper's Pod | an open pod with five round seeds in a row |
| hats | Hatter's Stand | a short hat stand wearing a pointed wide-brim hat |
| wardrobe | The Golden Shears | open tailor's shears standing on a thread spool |
| landmarks | Wayfarer's Cairn | four flat stones stacked, a pennant on top |
| lanterns | Glimmer Keeper | a small lantern with a round soft flame (accent butter; no real light in v1) |
| barrel (x3) | Bronze / Silver / Golden Pocket Barrel | the game's own small barrel, upright, with a laurel wreath round it; gold tier adds a tiny star on top |

Icons: baked charms from the SAME models (e2e/tools/icon-bake.mjs, new --set=trophy), so bag icon = piece. Sheet + critic >= 7/10 before the tick (art quality rule). 0 PixelLab generations planned. Never copy a cup or trophy from Habbo, Growtopia or any game: none of these is a plain two-handled cup on purpose.

## 4. DATA
- NEW shared/data/furniture/trophies.json (beside claw.json): 24 furniture rows. Common fields: category 'trophy' (new) or the existing decor category if a new one costs UI work; placeIn 'both'; w 32, d 32; onSurface true + freeOnSurface true + placeFree true (the SAME placement fields as claw_gold_tankard: it stands at any point of a surface top; coder confirms in placeFreeRule.ts whether this combo may also stand on the floor like 'lamp'; if not, v1 is surface-only and the Trophy Shelf ships in the same slice); blocks false; inCatalog FALSE; noDrop TRUE (bound, see 7); appeal 0 (see 7); baseValue 0 (never priced, never in a commission, never a carnival prize: carnivalPrizes already skips noDrop / non-catalog).
- NEW shared/data/trophies.json: `{ sets: [{ id, name, hint, metal: 'bronze'|'silver'|'gold', trophy: '<furniture id>', open: boolean, rule: { kind: 'catch'|'group'|'ids'|'source'|'catalog'|'craft'|'claw'|'splice'|'clothing'|'landmark'|'lantern'|'enemy', ... } }], barrels: [{ trophy, need: 5 | 10 | 'all' }] }`. `hint` = one line how to work on it, never where ("Catch every fish in the pond.").
- config: TROPHIES_ENABLED (kill switch, default false until the owner has seen it; URL ?trophies=1), TROPHY_BARREL_STEPS [5, 10]. LedgerReason gets 'trophy'; it joins NO_XP_REASONS (a trophy is not a find: no Book xp loop).

## 5. RULES (shared/src/trophies.ts, pure, no time or rng inside)
```
trophySets(): readonly TrophySet[]                      // data rows with members resolved once
trophyMembers(set): readonly string[]                    // S1 filter applied; never empty for an open set
trophyProgress(state, set): { found, total }             // from seen / splicesFound / realm / clothing
trophyState(state, set): 'later' | 'locked' | 'ready' | 'taken'
   later  = set.open false (or its flag is off)
   taken  = state.player.seen[set.trophy] !== undefined          // derived, no new field
   ready  = !taken && total > 0 && found === total
trophiesTaken(state): number                             // open-or-not, counts taken set trophies (not barrels)
barrelState(state, barrel): 'locked' | 'ready' | 'taken' // need 'all' = every OPEN set taken
trophyList(state): rows for the Book (sets then barrels, ready first, then locked by percent, then taken, then later)
claimTrophy(state, id, at): GameState | null
   null unless ready; else applyChange(state, { reason: 'trophy', addFurniture: [trophy], note: `trophy ${id}` }, at)
trophyReadyCount(state): number                          // the Book button's dot
isTrophy(typeId): boolean
```
- IDEMPOTENT: applyChange adds the furniture AND writes Player.seen[trophy] in one step, so a second claim finds 'taken' and returns null. There is no moment where the item exists without the mark or the mark without the item. A double tap, a reload between tap and save, a replayed request on the server later: all refused.
- RETROACTIVE: an old save that already has a full set shows it READY on first load (derived). Nothing is granted silently on load (no state write in a loader, no migration).
- WHY CLAIM AND NOT AUTO-GRANT: same pattern as claimBookReward and renown claimRank (one GameAPI request, server-checkable); a full bag is handled at the tap (refused with the usual 'Bag is full' toast, the trophy stays ready); the tap is the small ceremony.
- BOOK HYGIENE: bookEntries('furniture') filters isTrophy (like gold pieces), so the Furniture tab stays 151, the whole-Book percent, skill points and tryNext do not move, and set 13 / 14 can never need a trophy. newEntries is untouched (it walks bookEntries only).
- GameAPI (shared/api.ts): getTrophies(): TrophyRow[]; claimTrophy(id): { ok: true; typeId } | null. LocalGameAPI: progressApi.ts. Nothing else changes; the client only draws.
- Inspect text (C1 / item card): "<name>. <Metal> trophy: all 12 fish found. 4 Dec 2026." Date = seen[trophy].firstSeenAt; the count line is live.

## 6. WHERE IT IS SHOWN
A. THE BOOK: a "Trophies" entry in the Book's tab row (ui/bookPanel.ts, icon = the baked barrel charm; last tab before Regulars). Content = ONE list, one row per set:
   - 44 px row: trophy icon (grey silhouette until taken), set name, a thin progress bar with "9 / 12", the metal as a small coloured dot + word (never colour alone).
   - READY: the row moves to the top, gold rim, button "Take" (min 44 x 44). TAKEN: icon in colour, "Earned 4 Dec 2026", no button. LATER: grey, line "Opens later".
   - Tap a row = it unfolds to the missing entries as small icons ("???" ones stay grey, same rule as the Book: never tells where).
   - Header line: "7 of 19 trophies" + the three barrel steps as three small barrels (filled when taken).
   - Book tabs keep their own 25 / 50 / 75 / 100% gem rewards unchanged. Under a Book tab's reward strip ONE quiet line links the sets of that tab: "Trophies here: Fish 9 / 12, Flotsam 2 / 6".
B. TOAST (short, reading pace via text.ts readingMs): when a set flips to ready during play: "Trophy ready: The Old King's Catch. Take it in the Book." once per set per session (client memory only; the Book dot is the lasting sign). On Take: the existing item-gain toast + the RJ gem-beat is NOT used (no money); a soft chime + 6 metal flecks in the set's metal; haptic 18 ms (HF1). Reduced motion: no flecks.
C. IN THE ROOM: the piece on any surface top (table, bar, shelf, display_case, mantel, writing desk ...). Tap in play mode = the item card with name, set line and date. Guests: npcLines.json new key `trophy` (6 lines, e.g. "Is that a boot? In silver?"), used like table talk by a seated guest within 4 cells (same chance, no effect).
D. TROPHY SHELF (new piece `trophy_shelf`, the showcase the owner asked for): a low two-step walnut display stand, floor 2 x 1 cells, height 40, placeIn both, rank common, IN the catalog (so anyone can prepare the place; price by the usual baseValue x 3), `top` rect like 'shelf' so 3 trophies stand side by side on the upper step; the lower step is dressed with a folded cloth runner. v1 = an ordinary surface piece: NO new item-holding code (trophies are placed on it like a candle on a table). Later (TP7): a second tier that also takes pieces, and the wall "Collector's Board".
E. LATER, online: trophies taken feed C12 badges ("derived badges: Book") and the nameplate title; visitors see the pieces in the room. No new data needed: C12 reads trophyState.

## 7. BALANCE AND GUARDS
- NO MONEY: claimTrophy changes no gems and no gold; the ledger entry holds addFurniture only (test). A trophy has baseValue 0, is never in the catalog, a pack, a commission request, a claw pile, a carnival prize or a loot table (test over all those tables).
- APPEAL 0 AT SHIP. tavernAppeal sets the guest rate, so 24 pieces with appeal would be income. Proposed for the owner later: appeal 1 per trophy counted ONCE for the whole family (max +1), not per piece. Until then the simulate numbers and BALANCE_TARGETS do not move (test: tavernAppeal equal with and without every trophy placed).
- NO LOOP: 'trophy' is in NO_XP_REASONS; trophies are not Book entries; set 14 (market) only spends gems.
- NO FOMO: rule S1 keeps event items out; no timers, no seasons, no "limited" trophy. An event may have its own keepsake (EV3 rows), never a set here.
- TRADE (recommend: BOUND). noDrop true, so trade.ts answers 'untradeable' and the piece is never a room drop. Reasons: a trophy is PROOF that you did it (same as C12 badges "never buyable"); the taken-mark lives in Player.seen, so a traded-away trophy could never be earned again; the claw prizes are bound already (precedent). This is an EXCEPTION to "all items tradeable" (owner 30 Nov), so it is OWNER QUESTION TP-Q1. If the owner says tradeable: keep the mark rule (earned once), show "Earned by you" only on your own, and accept that a bought trophy proves nothing.
- CHEAT SURFACE (online later): every fact is server state (seen, splicesFound, realm, clothing). The later critters set is the only one fed by a client report: it stays cosmetic and bound, so a faked sighting buys nothing.
- PERFORMANCE: <= 260 tris and 1 call per placed trophy; a full collection in one room = 24 calls. If the room budget complains: one instanced "trophy family" mesh per room (TP7). Icons add 24 charms to the bake (64 px).

## 8. SAVE IMPACT
NONE. No new field, no SAVE_VERSION bump (stays as is), no migration. Taken = Player.seen[trophy id]; the items are ordinary GameState.items. New data files and one LedgerReason string only. An old client reading a save with a trophy: unknown furniture type ids are the one risk; trophies ship in the same build as their types, and the kill switch only hides the Book tab and refuses claims (already-owned pieces keep drawing).

## 9. PHONE UI (360 to 412 px wide)
- The Trophies list is one column; row = icon 40 px | name (one line, 16 chars fit; longer names wrap to two) + bar | count or Take. No sideways scroll, no second panel style: the Book's own frame (L3 one visual language applies when it lands).
- Take button right-aligned, 44 x 44 minimum, 8 px from the row edge; the unfolded missing-entries strip wraps at 6 icons per line.
- The ready toast sits where toasts sit today; it never covers the orders strip or the pour gauge (existing toast lane).
- Placing: a trophy uses the normal build flow (bag drawer slides up, tap a surface). Nothing new to learn.
- No new HUD button (HUD owner rules): the only new signs are the Book's dot and the toast.

## 10. TESTS TO WRITE
shared/src/trophies.test.ts
1. COUNTS: fish 12, flotsam 6, crops 13, ores 8, brews 11, cellar 33, dishes 45, blocks 35, forester 4, dyes 8, enemies 5, spoils 21, carpenter 44, market 60, claw 16, splice_recipes 45, splice_seeds 49, hats 13, wardrobe 26, landmarks 7, lanterns 5 (a content change must touch this test on purpose).
2. S1: no member is in MIDWINTER_IDS, a carnival id, retired, a gold piece or a trophy; no id is in two sets except by design (none in v1).
3. Every set row has a furniture type with inCatalog false, noDrop true, appeal 0, baseValue 0, placeIn both; every trophy furniture row belongs to exactly one set or barrel.
4. State: empty save = all locked; all-but-one = locked; full = ready; after claim = taken; the set growing by one member after the claim = still taken.
5. claimTrophy: null when locked / taken / later / unknown id; the ledger entry has reason 'trophy', gems 0, gold 0, one furniture; wallet unchanged; calling it twice gives ONE item.
6. Borrowing: items that arrive by reason 'trade', 'drop', 'shelf' never advance a set (seen is not written).
7. Enemies set needs count >= 1 (a met-only entry with count 0 is not enough).
8. Wardrobe / hats: free pieces count from a new save; hair ids are in no set.
9. Barrels: 4 taken = locked, 5 = bronze ready, 10 = silver ready, all OPEN sets = golden ready; a closed set never blocks the golden one; barrels do not count themselves.
10. Book hygiene: bookEntries('furniture').length and bookTotal are equal before and after the trophy data (151 on 4 Dec); newEntries never lists a trophy.
11. Old save (fixture with every fish seen): fish is READY on load, nothing in the bag changed, the ledger has no new entry.
12. S3 reachability (per open set): every member has a real source: sourceOf(id) !== 'Unknown', and for dishes / carpenter a recipe whose inputs are obtainable; a set that fails must be `open: false` (the test names it).
Other files: balance.test.ts (tavernAppeal and the simulate hour unchanged with all trophies placed); commissions.test.ts + carnivalPrizes + packs + claw (never offer a trophy); trade.test.ts ('untradeable'); client bookTrophiesText.test.ts (row text, date format, "Opens later"); a typecheck-only test that TROPHIES_ENABLED false hides the tab and refuses claims.

## 11. BUILD ORDER (slices; one worker each; model per slice)
| id | slice | size | lane | model | done when |
|---|---|---|---|---|---|
| TP1 | RULES + DATA: trophies.json (21 sets + 3 barrels), furniture/trophies.json with PLACEHOLDER box art (plinth + one coloured box) and shape icons, trophies.ts, LedgerReason 'trophy', GameAPI getTrophies / claimTrophy, Book furniture filter, flag TROPHIES_ENABLED false; all tests of 10 (1 to 12) | M | shared + api | opus (rules, ledger, guards) | tests green, `npm run simulate` numbers identical, S3 verdict per set written into the data (`open`) |
| TP2 | BOOK "TROPHIES" TAB + TOAST: list rows, Take, unfold, header with barrels, the per-tab link line, ready toast + Book dot, phone layout 360 / 412; behind ?trophies=1 | S-M | ui | sonnet (well specified) with opus review of the look | seen in headless Chromium at 412 x 915 and 1000 x 700; screenshots in docs/art-sheets/trophies/ |
| TP3 | ART ROUND 1 (the 8 most reachable): plinth kit + fish, flotsam, crops, ores, brews, blocks, forester, Bronze Barrel; metals bronze / silver / gold as 3 colour ramps; baked icons --set=trophy | M | art + three | opus (fable for the sheet direction + critic) | sheet docs/art-sheets/trophies-r1.png, critic >= 7/10, <= 260 tris each |
| TP4 | TROPHY SHELF + ROOM LIFE: trophy_shelf piece (catalog), item card text with the date, guest `trophy` lines, claim chime + flecks + haptic | S | shared data + three | sonnet | a trophy stands on the shelf in the running game (tester shot) |
| TP5 | ART ROUND 2: the other 13 set trophies + Silver / Golden Barrel | M | art | opus | sheet r2, critic >= 7/10 |
| TP6 | LAND SETS: critter sightings into Player.seen ('sight:critter:<id>', one GameAPI call, key checked against bookLand.json), set `critters` (8, silver), finder set when LW12 exists | S | shared + three | sonnet | no SAVE bump; a faked key is refused (test) |
| TP7 | LATER: Collector's Board (wall piece that draws a medallion per taken trophy, derived, C5 `show` pattern), second shelf tier, instanced family mesh, C12 badges read trophyState, owner's appeal answer | S-M | three + shared | opus | after C5 / C12 |
Order: TP1 -> TP2 and TP3 in parallel -> TP4 -> switch on after tester + owner look -> TP5 -> TP6 -> TP7. TP1 touches shared/src/book.ts, ledger.ts, types.ts (LedgerReason), api.ts: do not run it next to another worker in those four files.

## 12. OWNER QUESTIONS (recommended answer first)
- TP-Q1 Trophies are BOUND (not tradeable), like claw prizes and badges? RECOMMENDED: YES (proof of your own collecting; the only exception to "all items tradeable").
- TP-Q2 One trophy per set at 100%, metal by difficulty, and only the Pocket Barrel has bronze / silver / gold steps (5 / 10 / all)? RECOMMENDED: YES (25 / 50 / 75% already pay gems in the Book; 4 tiers x 21 sets = 84 models).
- TP-Q3 Trophies give NO tavern appeal at ship (later at most +1 for the whole family)? RECOMMENDED: YES.
- TP-Q4 Enemies trophy needs each enemy DEFEATED once (not only met)? RECOMMENDED: YES. It and Hoard of the Crypt stay "Opens later" until round 2 / mob variety is on.
- TP-Q5 "Patron of the Square" (own all 60 catalog pieces once) is OK as a gem sink trophy? RECOMMENDED: YES (gems are earned in play only; nothing comes back).
