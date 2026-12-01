# PLAN: WAVE C, CODER-READY SPECS C1-C12 (lead designer, 1 Dec 2026)

Source: docs/PLAN-BUILD-ORDER.md WAVE C, docs/COMBO-COVERAGE.md section 2 (ranks 1-12), docs/PLAN-NEXT-SLICES.md 3 (toy blocks), docs/OWNER-DECISIONS.md (Q28, Q46, Q49-63).
Patterns only. Every name, line and number in this file is ORIGINAL to PocketBarrel. No gambling, no streaks, no expiry, no paid chance (CLAUDE.md 13).
This file is a SPEC, not a decision: every number is marked PROPOSAL and lives in config; the five owner questions at the end are asked before the slices they block.

## 0. RULES FOR EVERY SLICE
- Rules are pure functions in shared/src (time and rng passed in), tests next to the code, constants in a NEW file shared/src/config/waveC.ts (re-exported by config.ts). Rendering under client/src/three never holds a rule.
- Money: only C4, C6, C8 and C10 touch gems. Each names its balance gate; the coder writes the gate test FIRST and may lower a number to pass it (as was done for the commission caps), then reports it as OWNER OPEN.
- SAVE: SAVE_VERSION is 50 today. Every new field below is OPTIONAL (missing = empty), so NO slice in this file needs a bump or a migration. Each slice still adds one "an old save loads and plays" test. If a coder finds a bump is needed, take the next free number at merge time (the claw, the realm and the mine lift also want numbers).
- New ledger reasons (types.ts LedgerReason): 'press', 'mill' (C4), 'display' (C5), 'wages' (C10), 'hearth' (C11), 'milestone' (C8). 'display' joins NO_FIND_REASONS (it only moves things the player has). None of them is counted by a quest.
- Text: every player line is at most 32 characters where it is a speech bubble (the npcLines.json habit), plain words, says "tavern", never "inn".
- Lanes as in PLAN-BUILD-ORDER: L-S (one coder: shared/, client/src/api), L-3D (client/src/three), L-ART. three/main.ts and three/contract.ts wiring goes through the integrator.
- WHAT IT FEEDS is filled in per slice (owner Q46). A slice with an empty line is not built.

## C1. INSPECT: "LANTERN GLASS"
EXPERIENCE. A small round glass button sits at the hotbar's left end, next to the pickaxe toggle (2.5). While it is on, a tap on anything shows a small card next to it: a block says its rank and hits, a plant says when it is ripe, a seat says "Cosy: 9. Lovely at 16", a guest says what they want and how patient they still are. In this mode a tap never walks, punches, places or serves. Tapping the button again, Escape, or walking with the stick turns it off.
RULES (shared/src/inspect.ts, pure, read-only).
- `type InspectTarget = { kind: 'block'; roomId; cx; cy } | { kind: 'plant'; roomId; cx; cy } | { kind: 'piece'; uid } | { kind: 'seat'; uid; index } | { kind: 'guest'; id } | { kind: 'drop'; roomId; id }`.
- `interface InspectCard { title: string; rank?: Rank; iconId?: string; lines: { label: string; text: string; tone?: 'good' | 'warn' }[]; itemId?: string }` (itemId = "More" opens the full item card of 3.15).
- `inspectCard(state, target, at): InspectCard | null`. Lines (at most INSPECT_MAX_LINES = 6, PROPOSAL):
  - block: rank; "Hits: N" (hardness); stack "2 of 3"; seed name; "Grows food crops" when soilHost; toy use (C3) in one line.
  - plant: what it grows; stage; "Ripe in 1 min 20 s" (the farm.ts time, never a second clock); yield by rank; "Spliced: A + B" when it is.
  - piece: rank; appeal "counts 3 (2nd copy: half)" from appeal.ts halvedAppeal; "Working piece: no seat comfort" from seatComfort.isWorkingPiece; machine state for barrel, stove, cask rack, tap stand, hatch (contents, time left); showcase content (C5).
  - seat: comfort score, tier and the next tier (seatComfort.comfortLine); the three decor pieces that count most; "By the fire +4" (C11).
  - guest: what they ordered and its price; patience in WORDS ("Happy to wait" above 60%, "Getting restless" 25-60%, "About to leave" under 25%; cuts INSPECT_PATIENCE_CUTS PROPOSAL); seat tier; craving star; a notable guest's name and wish (C6). Never shows `tolerance` or any hidden number.
  - drop: item, count, "Flies back to you in N s".
- Move the pure index of client/src/ui/itemLinks.ts to shared/src/itemLinks.ts (same exports; the client file re-exports) so inspect.ts can name "made from".
- No balance gate (nothing changes).
3D / UI. three/game/inspect3d.ts (mode on `st.inspect`, session only; picks with tapForgivePick, exact hit first); three/game/inspectCard3d.ts + inspectCard3d.css (a small .ui-panel anchored beside the target inside freeArea, never over the hotbar; a tap outside closes it); highlight via three/game/highlight3d.ts; icon 'glass' in three/core/hudIcons.ts; the button is added in three/game/inventory3d.ts. PC: hold Alt = inspect while held, hover shows the same pick.
TESTS. shared/src/inspect.test.ts: every kind gives 1 to 6 lines; state is deep-equal before and after; plant time equals the farm rule; seat line equals comfortLine; a guest card contains no tolerance; unknown uid = null. Client: inspectCard placement test (stays in freeArea at 360 x 780).
SIZE S, two slices: (a) block, plant, piece, seat; (b) guest, machines, drop. SAVE none.
FEEDS: the player learns WHY a seat pays +1, what a guest waits for and what a crop becomes, so they tune the tavern.
DEPENDS: 2.5 punch toggle (same hotbar end). Nothing else. C5, C6, C11 each add one line later.

## C2. EMOTES + PHRASE WHEEL IN 3D
EXPERIENCE. Hold your own avatar (or press T on PC) and a ring opens around it: eight short lines, and a centre button that flips the ring to the five emotes. Pick "Cheers!" and your avatar raises a hand, a bubble shows the line, and up to three seated guests nearby answer with a cheer and a line of their own. After a tavern night closes, a small "Raise a toast" chip offers the same thing once. Nothing is typed; nothing pays.
RULES.
- shared/src/emotes.ts stays as it is (wave, dance, laugh, cheer, sleep).
- shared/data/phrases.json: `[{ id, text, emote?: EmoteKind, answer: string }]` (answer = a key of npcLines.json, section C2 content below).
- shared/src/phrases.ts: `sayPhrase(state, id, at, rng): { text; emote: EmoteKind | null; answers: { guestId: number; text: string; cheer: boolean }[]; state }`. Answers come only from guests who are seated (phase order, eat, settle), within PHRASE_HEAR_CELLS = 5 of the avatar, nearest first, at most PHRASE_ANSWER_MAX = 3; guests answer at most once per PHRASE_COOLDOWN_MS = 6000 (TavernState.lastLines is reused for line picking; the cooldown time is passed-in session state, not saved). All three numbers PROPOSAL. A phrase never changes patience, coins, renown or the ledger.
- Online later: a phrase travels as its id, so the wheel is the safe chat of v1 (CLAUDE.md 13).
3D / UI. three/game/emoteWheel3d.ts + emoteWheel3d.css (ring of 8 at 48 px targets, radius chosen so it fits 360 px wide; centre button flips to the 5 emotes; closes on pick, outside tap or walk); three/people/pose3d.ts: Gesture gains 'dance' and 'laugh' (sleep = the sleep Mood plus a head nod); three/people/ownAvatar.ts playEmote(kind, untilMs) reads emotes.emoteAt and emoteAfterState; the bubble uses the guest talk bubble of three/tavern/guests3d.ts; a Menu tile "Say" opens the same ring for players who never find the hold. Long press on the avatar is free today (INPUT: a long press never walks or punches).
TESTS. phrases.test.ts: only seated guests in range answer, never more than 3, cooldown holds, state deep-equal except lastLines, every phrase text passes chat.ts cleaning and is at most 24 characters. pose3d test: every EmoteKind maps to a pose; walking ends an emote.
SIZE S: (a) emotes on the 3D avatar, client only; (b) phrases rule + ring. SAVE none.
FEEDS: the room answers you; a toast after a night or a perfect pour makes the tavern feel full.
DEPENDS: none. C6 uses the cheer pose for "Join the song".

## C3. TOY BLOCKS
EXPERIENCE. Four blocks do something. Walk over Hum Blocks and each plays a note; a row of them plays your tune and guests at nearby tables hum along. A Bounce Cushion pops you one cell onward. Tap the Call Bell and the guest who has waited longest looks up, relieved. The Lantern Block glows and counts as decor. No dice, no chance, nothing moves items or money (Q28).
RULES (shared/src/blockUse.ts; the base is PLAN-NEXT-SLICES 3, this is the full text).
- shared/data/blocks.json rows get optional `use: 'song' | 'spring' | 'bell' | 'lantern'` and `appeal?: number`. New rows hum_block, bounce_cushion, call_bell; lantern_block (exists, rare) gets `use: 'lantern'`, `appeal: 3`. All inCatalog false, obtained by splicing (two special recipes in splice.json per block, section content) and later as claw prizes; placeIn hotel, shop, farm.
- `Room.blockNotes?: Record<string, number>` ("cx,cy" to 0..7), set by tapping a hum block (cycles the note).
- `blockUseAt(room, cx, cy)`: the use of the TOP block of the stack or null.
- `songChain(room, cx, cy)`: the connected hum blocks (4 neighbours) in walking order from the stepped one, at most SONG_CHAIN_MAX = 8 notes; `humGuests(state, roomId, cx, cy)`: seated guests within SONG_HUM_CELLS = 3 (they show a note bubble; no state change).
- `springHop(room, items, cx, cy, dir)`: the next cell in the walking direction; it must be free floor or a stack the avatar may stand on (nav.ts canStep); else null (the cushion only squashes). Hop = one cell, SPRING_HOP_MS = 280.
- `bellCall(state, at)`: the seated guest with an open order and the lowest patienceMs gets `Guest.belled = true` and +BELL_CALM_MS = 8000 patience, ONCE per guest; bell cooldown BELL_COOLDOWN_MS = 5000 (session state). No guests waiting = nothing, a soft ring only.
- appeal.ts counts blocks that have `appeal` like decor of one type per block id (same halving of copies; APPEAL cap 100 stays). Hum block appeal 1, lantern 3, cushion 1, bell 1 (PROPOSAL).
- Gates: appeal.test.ts (cap 100, copies halve); balanceTavernDeep: the bell cannot raise guest income past the wallet gate because balance.ts already assumes no unhappy guests (add one test line that says so).
3D / UI. three/game/blockUse3d.ts (step-on trigger from the avatar's cell change, tap trigger through blockPlay3d; punch mode off = tap uses, punch mode on = tap punches, hold still breaks); three/audio/audio3d.ts gets 8 notes of one scale (C major pentatonic over two octaves, sine + soft click); squash and pop on the cushion; a light for the lantern block through the existing block light list (blocks3d.ts); models and textures in three/blocks/blockLooks.json (4 looks, L-ART). C1 shows the use line.
TESTS. chain order and the cap of 8; a note index outside 0..7 is clamped; spring refuses a blocked or off-floor target; the bell with no guests changes nothing; a guest is calmed once; appeal counted with halving; no ledger entry for any use; an old save loads.
SIZE M, four slices in this order: (a) lantern + appeal, (b) bell, (c) hum + chain, (d) cushion. SAVE none (optional Room.blockNotes, Guest.belled is runtime).
FEEDS: appeal (guest rate), calmer waiting guests, a tavern worth walking through.
DEPENDS: stairs slice (done) for standing on blocks. C9 links these blocks. Realm B6 reuses blockUse.ts unchanged.

## C4. PRESS AND MILL
EXPERIENCE. Two new kitchen stations stand in the catalog: the Lever Press and the Quern Mill. You put crops in, wait a few minutes of real time, and tap to collect flour, oil, syrup or cordial. Those go into new dishes and brews that count as new things on the menu, so guests pay the variety bonus and spliced crops get one more use. Nothing is collected by itself and nothing spoils.
RULES (shared/src/workshop.ts; the same shape as cooking.ts).
- shared/data/workshop.json: `{ stations: [{ id, furniture, ledger: 'press' | 'mill' }], recipes: [{ id, station, makes, qty, inputs, slot?: { family, qty }, ms }] }`. `slot` uses the families of slotRecipes.json ("any root").
- FurnitureType gets optional `works?: string` (station id). seatComfort.isWorkingPiece returns true for it. Furniture rows lever_press and quern_mill: 1 x 1 cell, placeIn 'shop', kitchen true, common, baseValue 30 (catalog 90 gems, PROPOSAL), appeal 2.
- `TavernState.works?: WorkBatch[]`, `WorkBatch { uid; recipe; qty; inputs; startedAt; readyAt }`. One batch per station, 1 to WORK_BATCH_MAX = 4 units; `startWork(state, uid, recipe, qty, at)`, `collectWork(state, uid, at)`, `workView(state, uid, at)`; refusals 'busy' | 'short' | 'unknown' | 'not_ready'. Time runs while the game is closed (readyAt is a clock time, as cooks).
- Times (PROPOSAL): press WORK_MS.press = 240 000 per batch, mill WORK_MS.mill = 180 000, not scaled by skills in this slice.
- VALUE RULE (the balance gate): a product's baseValue = the summed baseValue of its inputs divided by qty, rounded DOWN (a station never adds value). A dish or brew that uses a product is priced by the same value-per-input ratio as the existing recipe of its rank (food.json, drinks.json), so a workshop dish is worth it for VARIETY, not for margin.
- Gates to write first, in shared/src/balanceWorkshop.test.ts: (1) no workshop dish or brew earns more gems per input value, or per stove or barrel minute, than the best existing recipe of its rank x 1.1; (2) with the best workshop menu the guests stay under BALANCE_TARGETS.maxWalletSourceShare (0.5) and maxGoldShareBestKitchen (0.88) at all three stages; (3) products are worth no more than their inputs; (4) no loop: a product is never an input of its own chain. Commissions and cravings keep their pools (cravings.ts only takes things made from plain crops; assert it).
- xp: 1 per batch collected (xp.json `work: 1`, PROPOSAL; balanceXp.ts gate).
3D / UI. Models in three/models/kitchen.ts (leverPress, quernMill; the press arm dips and the mill stone turns while a batch runs); the panel reuses the Cooking panel code in three/tavern/tavernPanels.ts with the recipe grid cards (have / need); a "ready" service tag from three/tavern/serviceTags3d.ts; tap in play mode = walk next to it, then collect or open the panel (as the stove). Icons for 6 products by the family painter (L-ART).
TESTS. workshop.test.ts: inputs leave with the right ledger reason, one batch per station, ready only after ms, offline time counts, a picked-up station returns its inputs, slot families accept every member; balanceWorkshop.test.ts above; `npm run simulate` prints a workshop row.
SIZE M: (a) rules + data + gates, (b) panel + models, (c) the dishes and brews of the content list. SAVE none (optional TavernState.works).
FEEDS: more menu families (variety bonus), a use for spare and spliced crops, kitchen pieces that look busy.
DEPENDS: none. C8 adds four more stations on the same workshop.ts. OWNER QUESTION 1.

## C5. SHOWCASE PIECES
EXPERIENCE. Six pieces show what you found. The Tailor's Dummy wears an outfit you own. The Curio Shelf holds three things from your bag. A Finder's Plinth shows one Book entry as a small statue with a name plate. The Best-Catch Plaque shows your record fish with its length and weight and updates itself when you beat it. Guests look at them and say so.
RULES (shared/src/showcase.ts).
- FurnitureType gets optional `show?: 'look' | 'items' | 'book' | 'fish' | 'drinks' | 'seeds'` and `showSlots?: number`; FurnitureItem gets optional `shown?: { look?: Partial<AvatarLook>; ids?: (string | null)[] }`.
- 'look' (dummy): any clothing ids the player has unlocked; nothing leaves the wardrobe.
- 'items' (curio shelf, 3 slots): `setShown(state, uid, slot, id, at)` moves ONE of the item from the bag into the piece (ledger 'display'), `clearShown` moves it back; picking the piece up returns everything to the bag first (as a tap stand returns its mugs). Bag full on return = the pick-up is refused with a toast.
- 'book' (plinth, 1 slot): any id in Player.seen, also 'enemy:<kind>'; nothing is consumed. 'fish' (plaque): one species from Player.fishRecords; the card text is read live. 'drinks' (tankard rail, 4 slots): drinks you have brewed (seen), no item used. 'seeds' (seed sampler, 6 slots): results in Player.splicesFound, no item used.
- Appeal: the row's own appeal, plus SHOWCASE_FILLED_APPEAL = 1 while it shows at least one thing (PROPOSAL; appeal cap 100 and the halving of copies stay; gate = appeal.test.ts). No renown number, no gems.
- npcLines.json gets a `showcase` key (content below); a seated guest within 4 cells of a filled piece may use it in table talk (npcTalk.ts TALK_CHANCE, same chance as table_talk).
3D / UI. three/room/showcase3d.ts (items as the family icon on a small stand tinted by three/core/itemColor.ts; the dummy is a blocky figure without a head from three/people/blocky; the plinth statue is the mob or item model at 40% scale in one stone colour; the plaque draws the fish silhouette and "45 cm, 1.5 kg"); three/game/showcasePanel3d.ts (tap in play mode: pick what to show; one tap each way); models in three/models/home.ts and wall.ts (6 models, L-ART). C1 lists what a piece shows.
TESTS. showcase.test.ts: an item moves bag to piece and back with 'display' entries and no Book find; pick-up returns everything; a full bag refuses; book and fish kinds consume nothing; an id never seen is refused; appeal +1 only while filled; an old save loads.
SIZE S-M: (a) curio shelf + plaque, (b) dummy + plinth, (c) tankard rail + seed sampler. SAVE none (optional fields).
FEEDS: appeal, guest lines, and the reason to bring a record fish or a crypt trophy home to the tavern.
DEPENDS: none. Pairs with 3.3 keepsakes (same shelf look). OWNER QUESTION 5 (the shelf holds items outside the bag).

## C6. LOUD SINGER + NOTABLE GUEST
EXPERIENCE. Now and then a guest who is eating starts to sing, notes floating over the table. Tap the singer: Join, and your avatar cheers and the whole table claps; or Hush, and the room goes quiet and the waiting guests relax. Either is fine; a song left alone ends by itself. From renown rank 4 the chalkboard names this week's visitor, a traveller with a name, a look and one wish; serve the wish and they sign your Visitors' Book.
RULES A, the singer (shared/src/song.ts).
- `Guest.song?: { untilMs: number; state: 'singing' | 'joined' | 'hushed' }` (runtime, guests are not migrated).
- `maybeStartSong(state, at, rng)`: checked every SONG_CHECK_MS = 60 000 while the player is in the tavern; needs at least SONG_MIN_SEATED = 3 seated guests and no song running; chance SONG_CHANCE = 0.2 (during a tavern night 0.5); the singer is a guest in phase 'eat'; the song lasts SONG_MS = 20 000. All PROPOSAL. The rng picks WHO and WHEN, never a reward.
- `joinSong(state, guestId, at)`: state 'joined'; every guest at that table (same seat uid group, at most 4) gives SONG_RENOWN = 3 renown; the singer's own order gets a tip of SONG_TIP = 1 gem in its coins (tavern ledger entry as usual, note 'song').
- `hushSong(state, guestId)`: state 'hushed'; every guest with an open order gets +SONG_HUSH_CALM_MS = 6000 patience. No renown, no tip.
- A song never blocks serving, pouring or seating. Ignored = it ends, nothing happens.
- Gate: balanceTavernDeep.test.ts gets one case: SONG_TIP x the most songs per hour (60) is under 1% of guest gems at every stage and the wallet gate holds. OWNER QUESTION 2.
RULES B, the notable guest (shared/src/notables.ts, shared/data/notables.json).
- Data row: `{ id, name, title, look: AvatarLook, fromRank: 4 | 5 | 6, wish: Wish, lines: { arrive: string[]; wish: string[]; met: string[]; plain: string[] } }`.
- `type Wish = { kind: 'family'; family: string } | { kind: 'item'; ids: string[] } | { kind: 'tier'; tier: 'vintage' | 'reserve' } | { kind: 'perfect' } | { kind: 'seat'; tier: 1 | 2 } | { kind: 'pair' } | { kind: 'song' } | { kind: 'craved' }`.
- `TavernState.notable?: { id: string; week: number; met: boolean }`, `Player.notablesMet?: string[]`.
- `notableOpen(renown)`: rank 4 (the renown.json rank 4 "later" line becomes real). `nextNotable(state, at)`: when there is none, or the current one was served and a new UTC week began (cravings.ts weekIndexOf), pick the next id in a fixed order among rows with fromRank <= rank, not-yet-met rows first. No rng. A visitor NEVER expires: they stay "this week's visitor" until served, however long that takes.
- Arrival: the visitor comes alone as the next single guest once the tavern is open, has a free seat and the player is inside (hooks the normal arrival in tavern.ts; counts toward GUEST_MAX). `Guest.notable?: string`. They order like any guest; the wish steers the order when the menu has a match (they order it), else they say a `wish` line and order normally.
- `wishMet(state, guest, served)` is checked at hand-over: family or item = the dish or drink served; tier = the cask tier of the mug; perfect = TrayMug.perfect; seat = seat tier at least N; pair = they ordered twice and both were served (they always order a second time, as a last-round guest does); song = a song was joined while they sat; craved = the item is this week's craving.
- Met: +NOTABLE_RENOWN = 60 (PROPOSAL), the id joins Player.notablesMet, the first one ever gives the furniture `visitors_book` (ledger 'renown', inCatalog false); a toast "Marrow Finch signed your Visitors' Book". Not met: they pay as normal, say a `plain` line and come round again later in the order. Nothing is lost.
- They pay normal prices: no new money, no gate beyond renown.test.ts (renown is never spent).
3D / UI. three/tavern/song3d.ts (notes over the singer, the tune from shared/data/tunes.json at low volume, the two-button chip Join / Hush at 48 px); guests3d.ts: a name tag and a small star over a notable, the look from the data row; three/tavern/cravings3d.ts: one chalk line "This week's visitor: Marrow Finch, wants any root pot"; three/tavern/renown3d.ts: a "Visitors" page (12 rows, grey "???" until met, the wish and the signature line once met); the night card gets a line when a song was joined. C1 shows name and wish.
TESTS. song.test.ts: no song under 3 seated guests, one song at a time, join pays exactly 1 gem and 3 renown per table guest once, hush calms once, an ignored song changes nothing. notables.test.ts: closed under rank 4; the order is fixed and prefers unmet rows; a visitor stays until served across weeks; each of the 8 wish kinds met and not met; the book is given once; an old save loads.
SIZE S-M: (a) singer, (b) notable rules + chalk line, (c) Visitors page + 12 looks. SAVE none (optional fields).
FEEDS: a guest moment in every session, a reason to keep a wide menu, casks, comfy seats; renown.
DEPENDS: C2 (cheer pose). Riddle Orders 2.13 and The Whole Round share tavern.ts: one L-S coder, one at a time.

## C7. TAVERN POSTCARD
EXPERIENCE. Menu > Postcard hides the HUD, frames the tavern from the overview angle and shows a preview with a border, "<Name>'s Tavern", the renown rank name and today's date. Pick a frame, tap Save, and a PNG lands in your downloads. The night card has the same button with one extra line, "Served 23 guests tonight". Nothing is uploaded anywhere.
RULES. No game rule. Pure helper client/src/three/game/postcardLayout.ts: `postcardLayout(size: 'wide' | 'tall')` (wide 1200 x 900, tall 1080 x 1350; picture rect, frame thickness, text rects), `fitTitle(name)` (shrinks the font in steps, never cuts the name), `postcardDate(at)` ("1 Dec 2026"), `postcardFile(name, at)` ("pocketbarrel-<safe name>-2026-12-01.png", only a-z 0-9 and dashes), `framesFor(renownRank)`.
Frames (derived from renown, no save): see content. A frame is code-drawn from palette colours (shared/src/palette.ts), no PixelLab.
SAFETY (COMBO-COVERAGE 3): speech bubbles, toasts, order chips and the guide card are hidden in the shot; later online, other players are not drawn and no name but your own appears. No Web Share call and no network request in this slice.
3D / UI. three/game/postcard3d.ts (render one frame to an offscreen target at the overview camera of isoCamera.ts, read it in the same tick, compose on a 2D canvas, `canvas.toBlob` to an `<a download>`); postcard3d.css (preview panel, frame picker, wide / tall switch); a Menu tile in three/core/gameMenu3d.ts; a button on the night card (three/tavern/night3d.ts).
TESTS. postcardLayout.test.ts: both sizes have no overlapping rects, a 16-letter name fits, the file name is safe for odd names, frames by rank. One headless run saves a file at 360 x 780 and 1280 x 800.
SIZE S. SAVE none. Device pref `postcardFrame` in prefs.
FEEDS: the first thing the owner and players can show of their tavern; renown rank is on the card.
DEPENDS: none (client only).

## C8. LEVEL-UP STATIONS: "PICK 1 OF 3"
EXPERIENCE. At six set levels a card slides in with three offers: a kitchen STATION, a RECIPE PAGE, or a piece of CLOTHING. You take one. The two you leave are not gone: they come back on later cards, and after the last card anything left is sold in the catalog. A player who is already past a level gets its card the next time they open the game, one card at a time.
RULES (shared/src/milestones.ts, shared/data/milestones.json).
- Data: `{ levels: [4, 8, 12, 16, 20, 24], pool: [{ id, kind: 'station' | 'page' | 'cosmetic', gives, name, text, price }] }` (levels PROPOSAL; 6 stations, 6 pages, 6 cosmetics in the content section).
- `Player.milestones?: { taken: string[] }`. `pendingPicks(player)`: levels reached minus picks made. `offerFor(player)`: the first untaken row of each kind in data order = always one station, one page, one cosmetic, no rng. `takePick(state, id, at)`: station = the furniture goes to the bag; page = the id joins `Player.pages?: string[]`; cosmetic = Player.unlockedClothing; ledger 'milestone'.
- After the sixth pick `milestoneShop(player)` lists the untaken rows for gems (price PROPOSAL: station baseValue x 3, page 150, cosmetic as its clothing price), bought through the catalog confirm.
- Pages: food.json and drinks.json rows get optional `page?: string`; cooking.ts, brewing.ts and workshop.ts refuse 'locked' without the page; the panels show a locked card with the page name. Existing recipes have no page and do not change.
- SKILL TREE: untouched. No points, no node, no stat; the 38-point cap, respec and ring gates stay exactly as they are. This is why picks are things, not points (COMBO-COVERAGE 3).
- Gates: the C4 workshop gates cover the new stations and every paged recipe; balance.test.ts closed-loop gates (a station bought and its goods played never returns its price inside an hour).
3D / UI. three/game/levelPick3d.ts + levelPick3d.css (three tall cards with model thumb or icon, name, one line, "Take"; a confirm; never during a pour or a run; a small dot on the player chip while a pick waits); the catalog lists the milestone shop under a "Workshop" filter (three/game/catalog3d.ts).
TESTS. milestones.test.ts: picks owed by level; a level 12 old save owes 3; the offer is one of each kind; a taken row never returns; leftovers appear only after pick six; a paged recipe is refused without the page and allowed with it; old save loads.
SIZE M: (a) rules + card with cosmetics and stations, (b) pages + locked recipe cards, (c) the leftover shop. SAVE none (optional fields; the build order guessed a bump, it is not needed).
FEEDS: stations and pages are kitchen and bar depth; the cosmetic shows the host's progress to guests and visitors.
DEPENDS: C4 (workshop.ts, stations are data rows on it). OWNER QUESTION 1.

## C9. COGWORKS LITE
EXPERIENCE. Five small parts: a Step Plate, a Lever, a Tick Timer, a Cord Bell and a Cog Lantern. In build mode tap a source, tap "Link", tap a target, and a sagging cord appears between them. Step on the plate at the door and the lantern over the bar lights; pull the lever by the hearth and the music box plays. A plate at the door also fires when a guest walks in, so the bell greets them. Nothing here moves an item, pays, or blocks a path.
RULES (shared/src/cogworks.ts).
- Sources: step_plate (fires `pulse` when an avatar or a guest ENTERS its cell), cog_lever (tap: `on` / `off`, saved in FurnitureItem.on), tick_timer (`pulse` every COG_TIMER_STEPS = 5, 10, 30 or 60 s, picked on the piece; runs only while the player is in the room, never catches up).
- Targets: cord_bell (rings), cog_lantern and every piece with use 'toggle' or 'fire' (on, off, or flip on a pulse), every piece with use 'music' (plays its tune on a pulse or `on`), the C3 hum block and lantern block. A lever (only a lever, never a plate or timer) may also target the register's night bell: it calls tavernNight.startNight with the same refusals, so nothing is automated.
- `Room.cogs?: { from: string; to: string }[]` (keys "p:<uid>" for pieces, "b:<cx>,<cy>" for blocks). Caps: COG_LINKS_PER_ROOM = 12, COG_LINKS_PER_SOURCE = 3 (PROPOSAL). A target is never a source, so there are no chains and no loops by construction.
- `linkCogs(state, roomId, from, to)` (refusals 'not_source' | 'not_target' | 'full' | 'same' | 'dup'), `unlinkCogs`, `cogFire(state, roomId, from, signal, at): { state; cues: { kind: 'ring' | 'tune' | 'light' | 'hum'; key: string }[] }`, `plateEntered(prevCell, cell, plates)`. Picking a piece up removes its links.
- Step plate: floor decor that does not block (like a rug), so it can never trap an avatar or shut a door; lever and bell are wall or surface pieces; the timer sits on a surface. Normal placing rules.
- No gate (no money, no items). The rule file has NO import of ledger.ts (a test asserts it).
3D / UI. three/build/cogLink3d.ts (the Link action in the build menu, cord preview, red cord for a refused link); three/room/cogCords3d.ts (cords as one merged line mesh, drawn only in build mode and for 2 s after a fire); three/game/cogPlay3d.ts (plate and lever triggers, cue playback through audio3d and usableFx); 5 models in three/models/home.ts (L-ART); furniture rows in shared/data/furniture/suite.json (catalog, common, 8-14 base value).
TESTS. cogworks.test.ts: caps; a target cannot be a source; duplicate and self links refused; a plate fires once per entry and not while standing; a guest entering fires it; the timer is deterministic from passed time and silent while away; a lever to the night bell respects 'rest' and 'running'; pick-up unlinks; no ledger entry ever; an old save loads.
SIZE M: (a) lever + lantern + bell and linking, (b) plate (avatar, then guests), (c) timer + music + toy blocks + night bell lever. SAVE none (optional Room.cogs).
FEEDS: showpiece tricks for the tavern (a greeting bell, lights for the night, a lever for last round); builds worth a postcard.
DEPENDS: C3 (block targets). Later: the parkour start and finish blocks and the realm reuse cogFire. OWNER QUESTION 5 (guests trigger plates).

## C10. HIRED HANDS THAT FETCH
EXPERIENCE. From renown rank 2 a Help Wanted board lists six named helpers, each with two traits you can read before you choose. Hire one and they walk the floor in an apron: when a tap or a hatch slot runs low and your bag holds the same drink or dish, they fetch it and top it up, and a small "-2" floats up. They never pour, never serve, never cook. No work, no pay; you can send them home at any moment for free.
RULES (shared/src/hands.ts, shared/data/hands.json).
- Data: `[{ id, name, look: AvatarLook, traits: [TraitId, TraitId], line: string }]`, `type TraitId = 'quick' | 'careful' | 'thrifty' | 'cheerful' | 'early' | 'tidy'`.
- `TavernState.hand?: { id: string; task?: { kind: 'tap' | 'stash'; key: string; item: string; doneAt: number } }`.
- `handsOpen(renown)`: rank 2 (PROPOSAL). `hireHand(state, id)`, `dismissHand(state)` (both free, any time; an open task is dropped, nothing lost).
- `stepHand(state, at, playerHere)`: with no task, pick the lowest slot among refill.ts lowStockMarks whose remembered drink or dish (TavernState.lastLoaded) is in the bag; set doneAt = at + HAND_TASK_MS (12 000; 'quick' 9000). At doneAt, if the wallet holds the fee: move up to HAND_CARRY (6 mugs or plates; 'careful' 8) by the same code path as refill.ts (ledger 'tap', as a manual load), then charge HAND_FEE = 2 gems ('thrifty' 1) with ledger 'wages'. Wallet under the fee: the hand waits and says so; nothing moves.
- 'early': starts at REFILL_LOW_AT + 2 instead of REFILL_LOW_AT. 'tidy': also clears a mess whose coins were already taken (no money). 'cheerful': guests within 3 cells may say a `staff` line (cosmetic).
- Works only while the player is in the tavern and it is open; never during offline catch-up. Does not take a seat or count toward GUEST_MAX.
- GATE (write first, shared/src/balanceHands.test.ts): (1) wages per mixed hour are at most HAND_WAGE_SHARE_MAX = 10% of guest gems at every stage (numbers today: about 8 tasks x 2 = 16 of about 197 guest gems for a new player); (2) HAND_FEE is at least 1 with every trait; (3) the wallet gate is unchanged, because balance.ts already assumes stocked taps (assert guestGoldPerHour is not read with a hand bonus); (4) a new player's first hour (BALANCE_TARGETS.firstHourGold) is untouched: hands open at rank 2.
3D / UI. three/tavern/hand3d.ts (one figure from three/people with an apron look; walks pantry or cellar door to the tap stand or hatch on npcNav with the staff zone open; the walk is cosmetic and timed to HAND_TASK_MS, the rule decides the moment); three/tavern/handBoard3d.ts (the board panel: 6 cards, traits, Hire / Send home); furniture row help_board (wall, tavern, catalog, base 20, appeal 2); pay popup through three/tavern/payNote3d.ts in a muted colour.
TESTS. hands.test.ts: closed under rank 2; a task only when the bag holds the remembered item; never more than the slot cap; fee charged once per finished task; no fee and no move when broke; each trait's one number; nothing while away or closed; dismiss mid-task loses nothing; a hand never appears in serveQueue, tray or pour code (grep-style import test); old save loads. balanceHands.test.ts above.
SIZE M-L: (a) rules + gate + instant "task done" toast, no figure; (b) the walking figure; (c) board, six hands, traits. SAVE none (optional TavernState.hand).
FEEDS: big nights stay about pouring and serving; a gem sink that scales with a busy tavern.
DEPENDS: 3e refill loop (done), renown (done). After C4 so the hatch has more dishes to carry. OWNER QUESTION 3.

## C11. WEATHER VANE + HEARTH NIGHT
EXPERIENCE. A brass Weathercock on a post lets you choose the sky: clear, rain, snow or mist. It is mood only: streaks on the tavern windows, flakes outdoors, guests remarking on it. The tavern's hearth now takes logs: tap it, add wood, and for ten minutes per log the fire burns high and the seats near it are cosier. Ring the night bell with the fire lit and the night card says "By the fire".
RULES A, weather (no game rule). `GameState.weather?: 'clear' | 'rain' | 'snow' | 'mist'` set by GameAPI.setWeather from the weathercock piece (furniture row weathercock, placeIn farm and hotel, catalog, common, base 16, appeal 2). shared/src/weather.ts only holds the type, `weatherMoment(w): NpcMoment | null` ('rain' exists in npcLines.json; 'snow' and 'mist' are new keys) and a test that no rule file imports it.
RULES B, hearth (shared/src/hearth.ts).
- `TavernState.hearthMs?: number` = burn time left. `addLog(state, at)`: takes 1 wood (ledger 'hearth'), adds HEARTH_LOG_MS = 600 000, refused 'full' above HEARTH_MAX_MS = 3 600 000 (six logs) or 'no_wood'. `stepHearth(state, dtMs, playerHere)`: counts down only while the player is in the tavern (like the night clock), so wood is never burnt behind your back. `hearthLit(t)`.
- The hearth's cell per tavern shape and level goes into shared/data/roomShapes.json as `hearth: { cx, cy }` (it mirrors where three/world.ts draws it on the west wall).
- Comfort: seatComfort.seatComfort gets the lit hearth as one more source: a seat within HEARTH_RADIUS_CELLS = 4 of the hearth cell scores +HEARTH_COMFORT = 4 (PROPOSAL; Cosy is 8, Lovely 16, so the fire alone is never a tier, it tops up a decorated corner).
- THE CAP: the fire pays only THROUGH seat comfort, so it sits inside the existing limits: seat gems at most +2, house bonus at most max(1, floor(price / 5)). Gate: balanceTavernDeep.test.ts already tests HOUSE_BONUS_BEST (full variety + a Lovely seat); add one case "all seats Lovely by the fire" = the same number, the wallet gate holds. Wood: balance.test.ts closed-loop check that 6 logs an hour is under what the lakeside gives in a mixed hour.
- "Hearth night": `nightCard` gains `byTheFire: boolean` (the hearth was lit for at least half the night). No reward, a line only. Guests use the new `hearth` lines while it burns.
- Placed fireplaces (use 'fire') stay free on / off decor and give no comfort beyond their decor score.
3D / UI. three/outdoors/weather3d.ts (one instanced particle field for rain, snow, mist outdoors; a Settings "Weather effects" off switch; phone = half the count); three/room/windowWeather3d.ts (streak or flake sprites on the tavern windows, a cool tint step on the window light); three/tavern/hearth3d.ts (flame height and glow from hearthMs through the existing flameFactor, a log pile that shrinks, the "Add a log" chip with the time left); world.ts hearth made tappable through itemUse3d. C1: a seat near the fire shows "By the fire +4".
TESTS. hearth.test.ts: a log adds 10 min and takes 1 wood; full and no-wood refusals; no countdown while away; comfort +4 only inside the radius and only while lit; seat gems never above 2; old save loads. weather.test.ts: the type guard, the moment map. Client: particle count halves on the phone tier.
SIZE S-M: (a) weather (client + one field), (b) hearth rules + chip, (c) window looks + night card line. SAVE none (optional fields).
FEEDS: seat comfort (already capped), a use for lakeside wood, the cosy look the game is named for.
DEPENDS: none. Realm wood later feeds the same hearth. OWNER QUESTION 4.

## C12. TRADE BADGES
EXPERIENCE. The seven skill branches show as seven TRADES, each with a level from 1 to 10 and a title: put points into the tavern branch and you become a "Tap Hand", then a "Barkeep". The Avatar panel gets a Trades tab with seven rows and their next title. You pick one badge to wear; it shows as a small pin with pips on your player chip. At trade levels 3, 6 and 10 you unlock a piece of clothing for that trade.
RULES (shared/src/trades.ts, shared/data/trades.json).
- Data: `[{ branch: SkillBranch, trade: string, icon: string, titles: string[10], gifts: { 3: clothingId, 6: clothingId, 10: clothingId } }]`.
- `tradeLevel(player, branch)`: from skills.ts branchSpent against TRADE_LEVEL_AT = [1, 2, 3, 5, 7, 9, 12, 15, 18, 22] points (PROPOSAL; a branch costs 33 to 39 points in full and a player has 38 at most, so level 10 in one trade is reachable and two trades at 10 are not: that is the point of a trade).
- `tradeView(player)`: 7 rows { trade, level, title, nextAt, gifts }. `claimTradeGifts(state, at)`: unlocks owed clothing (Player.unlockedClothing, ledger 'milestone'); a gift once unlocked STAYS after a respec; the level and title follow the points and drop with them.
- `Player.badge?: SkillBranch` (the one worn; missing = the highest trade, ties by branch order).
- No stat, no money, no gate. Titles and trade names are fixed data, so nothing here needs moderation; visitors may see them later (5.1).
3D / UI. three/core/hud.ts: the pin (trade icon 16 px + up to 10 pips as a ring segment) on the player chip, hidden at level 0; three/charMaker/avatarPanel3d.ts: the Trades tab (7 rows, a "Wear" button, gifts as thumbs, grey until earned); 7 trade icons in three/core/hudIcons.ts by the family painter; 21 clothing pieces are L-ART (slice b; slice a ships titles and pins only).
TESTS. trades.test.ts: level 0 with no points, each threshold, level 10 at 22; ten titles per trade, all different; a respec lowers the level and keeps unlocked gifts; gifts are claimed once; every gift id exists in clothing.json; old save loads.
SIZE S-M: (a) rules + titles + chip pin + tab, (b) the 21 gift pieces. SAVE none (optional Player.badge).
FEEDS: the host's apron and chip show a Tapkeeper or a Hearthcook; a reason to finish a branch that the tavern is seen through.
DEPENDS: skill tree v2 (done). Shares the Avatar panel with C8's cosmetics.

## CONTENT (original; coders copy from here and invent nothing)

### C2 phrase wheel (phrases.json) and the answers (new npcLines.json keys)
| id | text | emote | answer key |
|---|---|---|---|
| cheers | Cheers! | cheer | ans_cheers |
| round | One more round! | cheer | ans_round |
| welcome | Welcome in! | wave | ans_welcome |
| fresh | Fresh from the barrel! | none | ans_fresh |
| kitchen | Kitchen's open! | wave | ans_kitchen |
| last | Last round, friends! | wave | ans_last |
| cat | Mind the cat. | laugh | ans_cat |
| thanks | Thank you, come again! | wave | ans_thanks |
- ans_cheers: "Cheers, barkeep!", "To you and the barrel!", "Mugs up, everyone!", "Hear, hear!"
- ans_round: "Twist my arm, then.", "Go on, one more.", "My purse says maybe.", "You read my mind."
- ans_welcome: "Glad to be in!", "Warmest door in the valley.", "Thank you kindly!", "I wiped my boots. Mostly."
- ans_fresh: "I can smell it from here.", "Save me the foamy one.", "Fresh is my favourite kind.", "The barrel's been busy."
- ans_kitchen: "My stomach heard that.", "What's in the pot?", "I'll take whatever's hot.", "At last, a proper supper."
- ans_last: "Already? One for the road!", "Quick, order something.", "The night was too short.", "Last round, best round."
- ans_cat: "She was here first.", "I'd never dare.", "The cat minds us, really.", "Too late. She has my seat."
- ans_thanks: "We'll be back!", "Keep the fire going.", "Best stop on the road.", "Same stool tomorrow."

### C3 toy blocks (blocks.json)
First set (built in C3):
| id | name | rank | one line |
|---|---|---|---|
| hum_block | Hum Block | rare | Plays one note when you step on it; a row plays a tune. Tap to change the note. |
| bounce_cushion | Bounce Cushion | rare | A fat stitched cushion that pops you one cell onward. |
| call_bell | Call Bell | common | A brass bell on a block. Tap: the guest who waited longest feels seen. |
| lantern_block | Lantern Block | rare | (exists) A caged candle in a block; glows and counts as decor. |
Second set (data only now; built with C9 or the realm B6):
| id | name | rank | one line |
|---|---|---|---|
| puff_vent | Puff Vent | common | A grate that huffs a little cloud of steam when stepped on. |
| glow_tile | Glow Tile | common | Lights up while someone stands on it, then fades. |
| spin_top | Spin-Top Block | rare | A painted top that whirls when tapped; nearby guests clap. |
| echo_block | Echo Block | ultra_rare | Repeats the last note it heard, one beat late. |
Special splice recipes (splice.json; order free): hum_block_seed = wicker_seed + copper_plate_seed; bounce_cushion_seed = hay_bale_seed + thatch_seed; call_bell_seed = copper_plate_seed + planks_seed; the second set's seeds come from the general rule only.
Tunes for a chain: the note index 0..7 maps to C4 D4 E4 G4 A4 C5 D5 E5.

### C4 press and mill: products (materials.json), dishes (food.json), brews (drinks.json)
Products:
| id | name | station | made from | one line |
|---|---|---|---|---|
| root_flour | Root flour | mill | any root x2 (slot) | Pale, soft flour for breads and dumplings. |
| cap_dust | Cap dust | mill | brown_cap x2 | Dried cap ground fine; an earthy seasoning. |
| pepper_flakes | Pepper flakes | mill | pepper x1 | A pinch wakes a whole pot. |
| seed_oil | Pumpkinseed oil | press | pumpkin x2 | Green-gold frying oil. |
| dark_syrup | Dark syrup | press | beet x2 or honey_root x1 | Thick and slow, sweet as a held note. |
| berry_cordial | Berry cordial | press | berry x2 | Sharp red cordial for cakes and cups. |
Each batch makes 2 units from the inputs above (so value per unit = half the inputs, rounded down).
Dishes (rank; the value comes from the VALUE RULE, the coder computes it):
| id | name | rank | inputs | one line for the Book |
|---|---|---|---|---|
| hearth_flatbread | Hearth flatbread | common | root_flour 2 | Blistered on the stove top, torn by hand. |
| turnip_dumplings | Turnip dumplings | common | root_flour 1, turnip 2 | Soft, plain and gone in a minute. |
| golden_fry_up | Golden fry-up | common | potato 2, seed_oil 1 | Crisp edges, quiet table. |
| sticky_beet_buns | Sticky beet buns | rare | root_flour 1, dark_syrup 1 | Purple fingers are part of the dish. |
| peppered_cap_toast | Peppered cap toast | rare | brown_cap 2, root_flour 1, pepper_flakes 1 | A forager's supper with a kick. |
| crumbed_fillet | Crumbed {x} fillet | rare | any fish 1 (slot), root_flour 1, seed_oil 1 | A slotRecipes.json template, id crumb_fillet. |
| dusted_broth | Cap-dust broth | rare | leek 1, onion 1, cap_dust 1 | Smells like the woods after rain. |
| berry_drizzle_cake | Berry drizzle cake | ultra_rare | root_flour 2, berry_cordial 1, dark_syrup 1 | The cake regulars ask about by name. |
Brews:
| id | name | rank | inputs | minutes / mugs (PROPOSAL) | one line |
|---|---|---|---|---|---|
| cordial_fizz | Cordial fizz | common | berry_cordial 2 | 6 / 6 | No ale in it at all. The water crowd cheers. |
| millers_small_beer | Miller's small beer | common | root_flour 2, turnip 1 | 12 / 7 | Light, bready, an all-evening mug. |
| dark_syrup_porter | Syrup porter | rare | dark_syrup 2, potato 1 | 30 / 6 | Black as the cellar stairs, sweet at the end. |

### C5 showcase pieces (furniture; all placeIn both unless noted)
| id | name | show | where | rank / source | one line |
|---|---|---|---|---|---|
| tailors_dummy | Tailor's Dummy | look | floor 1 x 1 | common, catalog | Wears any outfit you own. |
| curio_shelf | Curio Shelf | items x3 | wall | common, catalog | Three little ledges for three things from your bag. |
| finders_plinth | Finder's Plinth | book x1 | floor 1 x 1 | rare, crafted (stone 4, copper_bar 1) | A stone stand with a name plate for one Book find. |
| best_catch_plaque | Best-Catch Plaque | fish x1 | wall | rare, crafted (wood 3, resin 1) | Your record fish with its length and weight. |
| tankard_rail | Tankard Rail | drinks x4 | wall, tavern | common, catalog | Four pegs, four mugs: the drinks this house has brewed. |
| seed_sampler | Seed Sampler | seeds x6 | wall | rare, crafted (wood 2, cloth 1, glass 1) | A framed card of the splices you found. |
`showcase` guest lines (npcLines.json): "Is that fish real? It's huge.", "Nice shelf. Nicer things on it.", "I've seen that statue move. Maybe.", "Someone here has good taste.", "Who caught that one? You?", "A proper collection, this.", "That outfit's wasted on a dummy.", "I count four mugs. I'll try four."

### C6 notable guests (notables.json)
Wish text is what the chalkboard shows. Looks use existing clothing ids where one fits; "new" = one small piece for L-ART, optional.
| # | id | name and title | fromRank | look notes | wish (kind) |
|---|---|---|---|---|---|
| 1 | marrow_finch | Marrow Finch, road mapmaker | 4 | tall, grey cloak, rolled maps on the back (new), ink-stained hands, short dark hair | "any root pot" (family: root_pot) |
| 2 | hesper_vole | Granny Hesper Vole, pie judge | 4 | small, round, white bun, plum shawl, a wooden spoon in the belt | "a pie, any pie" (item: pumpkin_pie, eel_pie, onion_tart, sunmelon_tart) |
| 3 | tobias_quill | Tobias Quill, travelling clerk | 4 | thin, neat, green cap, ledger under the arm, never smiles until served | "anything, poured perfectly" (perfect) |
| 4 | ines_thorne | Captain Ines Thorne, ferry skipper | 4 | broad, blue coat with brass buttons, weathered face, rope belt | "a fish dish" (family: fish) |
| 5 | pepper_liddy | Pepper Liddy, juggler | 4 | bright patched tunic (crimson and butter), freckles, three balls in a net bag | "a Lovely seat to perform from" (seat: 2) |
| 6 | wren_tallow | Wren Tallow, candle seller | 4 | apron hung with candle stubs, soot on one cheek, warm brown hood | "a Cosy corner" (seat: 1) |
| 7 | guddle | Old Mother Guddle, forager | 5 | moss-green cloak, basket of caps, muddy boots, very long scarf | "something with caps" (item: cap_skewers, glowcap_broth, peppered_cap_toast, dusted_broth) |
| 8 | alban_moss | Brother Alban Moss, cellar monk | 5 | brown habit, rope belt with a tasting cup, bald, kind eyes | "a vintage mug" (tier: vintage) |
| 9 | cuthbert_ploom | Sir Cuthbert Ploom, knight at leisure | 5 | dented breastplate over a soft tunic, big moustache, no sword, a napkin | "a dish AND a drink" (pair) |
| 10 | fenwick_drabble | Fenwick Drabble, bard between jobs | 5 | feathered cap, lute case with no lute, threadbare velvet | "someone to sing with" (song) |
| 11 | ottoline_brack | Dame Ottoline Brack, retired crypt warden | 6 | steel-grey braid, lantern at the hip, dark cloak with a bone clasp | "a reserve mug" (tier: reserve) |
| 12 | quiet_duchess | The Quiet Duchess (she gives no name) | 6 | plain travelling hood over a far too fine dress hem, gloves, a signet turned inward | "whatever the valley craves this week" (craved) |
Lines (arrive / wish / met / plain; one of each kind is picked like any npc line):
1. Marrow Finch. arrive: "Is this the tavern on my map?", "Forty miles since my last stool." wish: "A pot of roots would set me right.", "Roots. In a pot. That's the dream." met: "I'm drawing a star on this spot.", "This goes on the map in ink." plain: "Good. Not map-worthy. Yet.", "A fair stop. I'll pencil it in."
2. Granny Hesper Vole. arrive: "I judge pies. Don't be nervous.", "My spoon and I have arrived." wish: "Is there pie? There should be pie.", "I came a long way for a crust." met: "Now THAT is a crust.", "First prize. I've decided." plain: "Nice. But it isn't pie.", "Next time, dear: pie."
3. Tobias Quill. arrive: "Evening. I shall be brief.", "One seat. One mug. One hope." wish: "Pour it exactly. I'll know.", "Not a drop over, if you please." met: "Exact. I may smile later.", "Correct to the bubble. Noted." plain: "Close. I round down.", "Adequate. I'll file it."
4. Captain Ines Thorne. arrive: "Tie her up, lads. I'm ashore.", "Solid floor. How strange." wish: "Got anything that swam today?", "Fish, cooked by someone else." met: "Better than my own galley!", "The ferry stops here from now on." plain: "Not fish, but it floats.", "Fine. The lake's still hungry."
5. Pepper Liddy. arrive: "Mind your heads, I juggle!", "Which seat has the best light?" wish: "I need a seat worth seeing.", "A pretty corner for a pretty trick." met: "What a stage! Watch this!", "Three balls, one lovely seat." plain: "I'll juggle quietly, then.", "No stage today. Small tricks."
6. Wren Tallow. arrive: "Candles! No? Just supper, then.", "I know a good flame when I see one." wish: "A snug corner, if you have one.", "Somewhere a candle would be happy." met: "Snug as a wick in wax.", "I'd light this corner for free." plain: "A bit bare, this corner.", "Needs a candle. I know a seller."
7. Old Mother Guddle. arrive: "I smelled this place from the woods.", "My basket's full. My belly isn't." wish: "Anything with caps in it?", "Caps, dear. Cooked this time." met: "You cook caps like a forager!", "I'll tell the woods about you." plain: "Tasty. Not a cap in sight.", "I'll bring you a basket next time."
8. Brother Alban Moss. arrive: "Peace on this house and its casks.", "I only taste. Thoroughly." wish: "Have you something well aged?", "A mug that has had time to think." met: "Patience, in a mug. Bless it.", "The cask and I are friends now." plain: "Young, but honest.", "Let it rest. Then call me."
9. Sir Cuthbert Ploom. arrive: "Fear not! I'm only hungry.", "A knight never dines by halves." wish: "A plate AND a mug, good host.", "Both. A proper supper has two parts." met: "A full supper! Huzzah!", "Plate, mug, knight: all content." plain: "Half a supper. Half a huzzah.", "Next time: both, I beg you."
10. Fenwick Drabble. arrive: "I sing for supper. Or near it.", "Does this room have an echo?" wish: "Will no one sing with me?", "A song is lonely with one voice." met: "A duet! I'm employed again!", "You've a fine voice, barkeep." plain: "Sang alone. As usual.", "The stool listened, at least."
11. Dame Ottoline Brack. arrive: "Thirty years below. I've a thirst.", "Warm. Bright. No bones. Good." wish: "Your oldest and your best.", "Pour me something that waited." met: "Worth every year in the dark.", "I'd guard this cask myself." plain: "Decent. I've had older rations.", "I'll come back when it's ripe."
12. The Quiet Duchess. arrive: "Just a traveller. Truly.", "Pay me no mind at all." wish: "What does everyone want this week?", "I'll have what the valley has." met: "So that is what they crave.", "I shall remember this house." plain: "Pleasant. Rather ordinary.", "I'd hoped for the week's favourite."
Gift piece: `visitors_book` "Visitors' Book" (onSurface, freeOnSurface, rare, inCatalog false, appeal 3): an open ledger with a ribbon; its page count grows with Player.notablesMet.

### C7 postcard frames
| id | name | unlocked | look in one line |
|---|---|---|---|
| plain_oak | Plain Oak | from the start | Oak border, a walnut corner peg in each corner. |
| chalk_slate | Chalk Slate | from the start | Dark slate, the title in chalk white. |
| hearthside | Hearthside | rank 1 Known door | Warm brick, a small flame at the bottom centre. |
| harvest_garland | Harvest Garland | rank 2 Warm stop | Turnip tops and berries twined round the border. |
| lakeside_reeds | Lakeside Reeds | rank 3 Busy house | Reeds up both sides, a bobber in a corner. |
| lantern_crypt | Lantern in the Dark | rank 4 Talked about | Cool stone, one warm lantern top-left. |
| brass_and_foam | Brass and Foam | rank 5 Famed table | Tap brass with a line of foam along the top. |
| landmark_gilt | Landmark Gilt | rank 6 Landmark | Gold leaf border with the barrel mark. |

### C8 milestone pool (milestones.json, data order = offer order)
Stations (all on workshop.ts):
| id | name | makes | one line |
|---|---|---|---|
| smoke_cupboard | Smoke Cupboard | smoked fish, smoked caps | A tall box with a little chimney; slow and worth it. |
| spice_rack | Spice Rack | hearth spice (pepper, onion, leek) | Pegs, pots and a tiny mortar. |
| pickling_crock | Pickling Crock | crock pickle (any root) | A fat jar with a stone on the lid. |
| malt_tray | Malt Tray | root malt (potato, turnip) | Shallow trays by the fire for stronger brews. |
| dough_trough | Dough Trough | risen dough (root flour) | A wooden trough under a cloth. Do not peek. |
| cold_shelf | Cold Shelf | set cream, chilled cordial | A stone shelf that keeps its cool. |
Recipe pages (each unlocks three recipes; the coder prices them by the C4 value rule):
| id | name | recipes |
|---|---|---|
| bakers_page | Baker's Page | Plaited hearth loaf, Seeded morning roll, Onion crown bread |
| smokehouse_page | Smokehouse Page | Smoked pike board, Smoky cap stew, Ember-smoked carp |
| sweet_tooth_page | Sweet Tooth Page | Sunmelon set cream, Syrup snap biscuits, Pumpkin spice slice |
| dark_brewers_page | Dark Brewer's Page | Malt-heavy stout, Old cellar brown, Spiced winter ale |
| anglers_page | Angler's Supper Page | Reed-wrapped perch, Skipper's chowder, Pickled dace plate |
| foragers_page | Forager's Page | Woodland pot, Glowcap dumplings, Beet and cap hash |
Cosmetics (clothing.json, slot in brackets): Copper-button apron (outer), Baker's cap (hat), Smoker's leather apron (outer), Harvest garland (hat), Night-bell sash (outer), Lantern-keeper's hood (hat).

### C10 hired hands (hands.json)
| id | name | traits | hire line |
|---|---|---|---|
| dob_hartle | Dob Hartle | quick, cheerful | "I run. It's what I do." |
| minna_sedge | Minna Sedge | careful, thrifty | "Never dropped a mug. Never will." |
| ossian_pell | Ossian Pell | quick, careful | "Fast AND steady. Ask anyone." |
| tansy_roke | Tansy Roke | early, tidy | "I see it's low before it's low." |
| bartle_wick | Bartle Wick | thrifty, cheerful | "Cheap, and I whistle." |
| orla_fenn | Orla Fenn | early, quick | "Already on my way, boss." |
Waiting-for-pay line: "I work for gems, boss."; idle lines: "All full. I'll polish something.", "Taps are topped. Hatch is happy."

### C11 lines
`hearth` (while the fire burns; hearth-night lines): "Pull your stool closer.", "Now that's a proper fire.", "My toes forgive the road.", "Who fed the fire? Bless them.", "The logs are telling stories.", "Best seat's the warm one.", "I'd stay till the embers.", "Fire, ale, nothing to do. Bliss.", "The whole room glows tonight.", "Smells of woodsmoke and supper.", "Another log and I'll never leave.", "Even the cat picked this side."
`snow`: "Snow on my hat, soup in my hands.", "White out there, gold in here.", "My nose has just thawed.", "Leave the door shut, I beg you.", "The road's gone. I'll stay."
`mist`: "Couldn't see my own boots.", "Followed your lantern through the mist.", "It's all grey out. Lovely in.", "The lake's wearing a blanket.", "I walked past twice. Twice!"
Night card line: "By the fire: the hearth burned through the night."

### C12 trades (trades.json): trade name per branch and ten titles each
| branch | trade | titles 1 to 10 |
|---|---|---|
| tavern | Tapkeeper | Mug Rinser, Foam Watcher, Tap Hand, Steady Pourer, Barkeep, Round Caller, Friend of the Cask, Host of the House, Master of Taps, Keeper of the Last Round |
| kitchen | Hearthcook | Pot Stirrer, Onion Peeler, Ladle Hand, Stove Minder, Cook, Sauce Whisperer, Pantry Chief, Head of the Hatch, Master of the Stove, Keeper of the Long Table |
| farm | Seedhand | Soil Poker, Sprout Sitter, Row Hand, Seed Saver, Grower, Splice Tinkerer, Bed Planner, Harvest Lead, Master of Rows, Keeper of the Green Hour |
| fishing | Reelhand | Bait Fumbler, Bobber Watcher, Pier Hand, Patient Caster, Angler, Reed Reader, Deep Line, Pond Sage, Master of the Reel, Keeper of the Still Water |
| mining | Deepdigger | Pebble Kicker, Lamp Carrier, Pick Hand, Vein Finder, Miner, Seam Reader, Shaft Boss, Ore Sage, Master of the Pick, Keeper of the Low Road |
| dungeon | Cryptwalker | Door Listener, Slime Poker, Torch Hand, Careful Stepper, Delver, Bone Reader, Vault Finder, Warden's Rival, Master of the Dark, Keeper of the Quiet Stairs |
| home | Homewright | Rug Straightener, Nail Holder, Bench Hand, Corner Fixer, Builder, Room Dreamer, Beam Setter, Hall Planner, Master of Rooms, Keeper of the Open Door |
Gift ideas at levels 3 / 6 / 10 (clothing, L-ART): Tapkeeper: foam-white apron trim / brass tap pin sash / gold-edged host's apron. Hearthcook: flour-dusted cuffs / ladle belt / tall cook's cap. Seedhand: straw brim / seed-pouch belt / garland cloak. Reelhand: bobber hat pin / reed cape / silver-scale tabard. Deepdigger: lamp cap / ore-dust apron / mithril-stitch hood. Cryptwalker: bone clasp / lantern sash / warden's dark cloak. Homewright: carpenter's pencil cap / tool belt / master's tabard.

## RECOMMENDED ORDER FOR TWO PARALLEL LANES
Both lanes start after wave 2 core (2.1-2.8), as PLAN-BUILD-ORDER says. A client slice never starts before the shared slice it reads (named in brackets). Art (L-ART) runs one step ahead of the client lane.
| Step | SHARED LANE (L-S, one coder) | CLIENT LANE (L-3D, one worker) |
|---|---|---|
| 1 | C1 inspect.ts (a, b) + itemLinks move | C7 postcard (no shared work) |
| 2 | C2 phrases.ts + phrases.json | C2a emotes on the 3D avatar (emotes.ts exists) |
| 3 | C3 blockUse.ts (a-d) | C1 card and mode [C1 shared]; then C2b the ring [C2 shared] |
| 4 | C6 song.ts, then notables.ts | C3 blockUse3d, notes, cushion, lantern light [C3 shared] |
| 5 | C5 showcase.ts | C6 song chip, name tags, chalk line, Visitors page [C6 shared] |
| 6 | C4 workshop.ts + balanceWorkshop gates (owner Q1 first) | C5 showcase3d + panel [C5 shared]; C11a weather (one field, mood only) |
| 7 | C11 hearth.ts (owner Q4 first) | C4 press and mill models + panel [C4 shared] |
| 8 | C12 trades.ts | C11b hearth chip, flame, window looks [C11 shared] |
| 9 | C8 milestones.ts (owner Q1) | C12 chip pin + Trades tab [C12 shared] |
| 10 | C9 cogworks.ts (owner Q5) | C8 pick card + locked recipe cards [C8 shared] |
| 11 | C10 hands.ts + balanceHands gate (owner Q3) | C9 linking, cords, triggers [C9 shared] |
| 12 | (free: wave 3 items) | C10 walking hand + board [C10 shared] |
Why this order: steps 1-5 are small, need no owner answer and make the tavern readable and alive (COMBO ranks 1-7); the money slices (C4, C11, C8, C10) come after their owner questions and each starts with its gate test; C9 waits for C3; C10 is last because it is the largest and gains from C4's extra dishes. Tavern.ts is touched by C3 (bell), C6, C11 and by 2.13 Riddle Orders: the one L-S coder keeps those strictly one at a time.

## OWNER QUESTIONS (five; only where a fixed rule or money is touched)
1. KITCHEN CHAINS AND LEVEL PICKS (C4, C8; money and the level rules). Press and mill in the catalog for 90 gems each; a station never adds value by itself, the new dishes and brews pay like existing ones of their rank (worth it for menu variety). Level picks at levels 4, 8, 12, 16, 20, 24 give a station, a recipe page or clothing, never skill points; what you do not pick comes back later and is sold for gems after the last card. RECOMMENDED: yes to both.
2. THE SONG (C6; money). Joining a guest's song pays a 1 gem tip on the singer's order and 3 renown per guest at that table; hushing calms the waiting guests instead. RECOMMENDED: yes; the alternative is renown only, no gem.
3. HIRED HANDS (C10; money). One helper from renown rank 2, 2 gems per finished refill (1 with the Thrifty trait), no wage while idle or away, at most about 10% of what guests bring in; they never pour or serve. RECOMMENDED: yes, the fee set by the balance test.
4. THE HEARTH (C11; money through an existing cap). One wood burns 10 minutes; seats within 4 cells get +4 comfort while it burns; it pays only through seat comfort, so the existing limits (+2 gems per sale, a fifth of the price) stay the cap and no new one is added. Weather is looks only. RECOMMENDED: yes.
5. THREE SMALL CHANGES TO FIXED RULES (C3, C9, C5). (a) The Call Bell gives the longest-waiting guest 8 more seconds of patience, once per guest. (b) Guests walking in may trigger a Cogworks step plate (sound and light only). (c) The Curio Shelf holds three bag items outside the bag (they return when you pick it up). RECOMMENDED: yes to all three.
