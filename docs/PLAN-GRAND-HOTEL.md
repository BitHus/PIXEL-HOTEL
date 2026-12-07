# PLAN GRAND HOTEL: the lobby (H2) and its townsfolk (H3), coder-ready (planner, 2 Dec 2026)

Owner: the hotel lobby is the Habbo-style MAIN MEETING PLACE; characters are simple cute dolls (Cubic Castles), CLOTHES ARE THE STAR; the game must be fun.
Builds on: PLAN-OVERWORLD (H1-H6, section 2 THE LOBBY, OV1-OV9), PLAN-WORLD-BLEND, RESEARCH-HABBO (navigator, "dead hotel", never list empty rooms first), PLAN-WAVE-C (phrases, notables, postcard frames), STYLE-GUIDE-FIVE, team memory characters-simple-dolls + owner-feel-1dec, H1 as built (client/src/three/game/travelMap3d.ts: pin `grand` = Coming soon, Rooms tab with empty `others`), shared/src/innDoors.ts, roomThemes.ts, roomScore.ts, server/src/roomView.ts, CLAUDE.md 3, 9, 11, 13.
Status: PROPOSAL. Every number marked P is a starting point. No code here. Where this file differs from PLAN-OVERWORLD it says CHANGE.
CHANGES vs PLAN-OVERWORLD (all smaller, none bigger): (1) NO walkable lift cab: the lift is a doorway + a button plate; (2) 7 doors per landing, not 10 (rooms have only a back wall for doors); (3) the starter gift is a WEARABLE (a cap), not a pin, because clothes are the star (owner picks, G3); (4) no new RoomKind: hotel public rooms are data rooms with negative ids; (5) the Hot Seat waits for the live lobby (it needs an audience); a third skill activity replaces it offline.

## 0. THE FEELING IN ONE PARAGRAPH
You push the big oak door and the hall is warm: a fire bowl in the middle with eight little stools, someone already on one of them. A page in a plum cap holds the lift. Behind a long walnut desk the Keeper of Keys looks over her spectacles and slides you YOUR key. Four framed pictures on the wall show rooms you could go and see right now. Small doll people in big hats stroll, sit, wave back when you wave. Nothing here costs anything, nothing here is a gamble; you come for the people, the rooms and the hats.

## 1. H2 THE LOBBY ROOM
ONE rectangle, 18 x 14 cells (576 x 448 px), back wall band on top, main door bottom centre (door x = 9, door zone cols 8-9, rows 12-13). Floor style `hotel_parquet` (new style, never painted over, like KITCHEN_FLOOR_STYLE): honey-oak herringbone with a 1-cell dark walnut border. Wall style `hotel_panel` (new): walnut wainscot under cream plaster with a thin brass rail. Read-only: no build, no punch, no plant, no hotbar blocks, no drops.

### 1.1 Plan (one cell = two characters; row 0 is against the back wall)
```
 col     0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17
 WALL   wc wc [LIFT] nb nb bn kr kr kr kr ck p1 p2 p3 p4 wc wc
 r0     .. .. LL LL .. .. .. .. Kp Kp .. .. .. .. .. .. St St
 r1     pf .. .. .. .. .. Dk Dk Dk Dk Dk Dk .. .. .. bp St St
 r2     .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..
 r3     So So So .. .. .. .. .. hs hs .. .. .. ps Qt Qt ps pf
 r4     rg Lt rg .. .. .. .. hs Fi Fi hs .. .. .. ps ps .. ..
 r5     So So So .. .. .. .. hs Fi Fi hs .. .. .. .. .. .. ..
 r6     cr .. .. .. .. .. .. .. hs hs .. .. .. .. .. .. .. ..
 r7     .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..
 r8     lp .. .. .. .. .. Dr Dr Dr Dr Dr Dr .. .. .. .. Lc pf
 r9     Bn Bn Le .. .. .. Dr Dr Dr Dr Dr Dr .. .. .. .. rg rg
 r10    Ch .. .. .. .. .. Dr Dr Dr Dr Dr Dr .. cb cb cb .. ..
 r11    Bn Bn .. .. .. .. .. .. .. .. .. .. .. .. .. .. .. ..
 r12    pf .. .. .. .. .. .. Dw DZ DZ .. .. .. .. .. .. .. pf
 r13    .. .. .. .. .. .. .. .. DZ DZ .. .. .. .. .. .. .. ..
```
Legend. WALL: wc window_curtains, [LIFT] lift doorway (cols 2-3), nb notice board, bn banner, kr key pigeonholes, ck wall_clock, p1-p4 portrait frames. FLOOR: LL lift spot (walkable, like an inn door spot), Kp keeper's staff cells, Dk hotel_desk (6 pieces), St stair nook (decor), bp brass_post, pf potted_flowers, So sofa (the Settle, 3 cells, two of them facing each other across the table), Lt barrel_table, rg rug cells (walkable), hs hearth_stool, Fi fire bowl (2 x 2), ps plank_stool, Qt quiz table (`table`, 2 x 1), cr coat_rack, lp lantern_post, Bn bench, Le welcome lectern, Ch gift chest, Dr dance rug (6 x 3, walkable), Lc story chair (lord_chair on a rug), cb cushion_bench (3 cells), Dw the Doorwarden's post, DZ door zone.
Zones (named rects in data, used by NPCs, the guide and tests): `desk` r0-r2 c6-11, `lounge` r3-r6 c0-4, `hearth` r3-r6 c7-10, `quiz` r3-r4 c13-16, `newcomer` r8-r11 c0-3, `rug` r8-r10 c6-11, `story` r8-r10 c13-17, `door` r12-r13 c7-10.
Seats: 4 settle + 8 hearth + 4 quiz + 4 bench + 3 cushion bench + 1 story chair = 24. Free walk lanes: all of r2, r7, r11 and the columns c5, c12 (tests in 1.6).

### 1.2 The pieces, one by one
- RECEPTION DESK (c6-11, r1). Six `hotel_desk` pieces (NEW; a one-cell surface that reuses the modular bar autotile and model builder with a walnut top, a brass foot rail and a green leather inlay; inCatalog false for now). On it: `desk_bell` (NEW onSurface, a brass dome; tap = one bright ding, the keeper looks up), the open `guest_ledger` (NEW onSurface, a ribboned book). Behind it on the wall: `key_pigeonholes` (NEW wall, 4 cells wide: a honeycomb of 28 little boxes, 13 holding a brass key with a coloured tag, one tag per resident and one for you; your key is gone once collected). The Keeper stands on Kp. Tap the keeper, the bell or the ledger = walk to the front of the desk (r2), then the ROOMS panel opens (section 3).
- LIFT (wall c2-3, spot r0 c2-3). A doorway in the back wall like an inn door: brass folding gate, a half-moon floor dial above with a needle, a lamp that glows amber when called. Walking onto the spot or tapping the gate opens the LIFT PLATE (section 3). On arrival the gate folds open in 0.35 s with a soft clack, a "ding" at the end, the needle sweeps to the floor. The page stands beside it at r0 c1.
- LOUNGE (left). Two settles face each other over a barrel table on a `swirl_rug`; a coat_rack with one forgotten scarf. Quiet corner for sitting; NPCs nap here ('sleep' emote).
- HEARTH (centre, the meeting point). `fire_bowl` (NEW floor 2 x 2, light, blocks: a low round stone ring, brass rim, three logs, a flame of 3 stacked rounded tetrahedra that sway; reuse the brick look of stone_fireplace for the ring). Eight hearth_stools on the four sides. The fire is the room's one real light. Sitting here slowly tints your doll warm (rim light only).
- NOTICE BOARD (wall c4-5). `hotel_notice_board` (NEW wall, 2 cells: cork in an oak frame, 5 pinned cards). Tap = the NOTICE panel, four fixed tabs: House rules (the safety card text), Today (greeter, tip, the three activities and your results), This week (your tavern's cravings from cravings.ts), Rooms to see (the four portrait rooms). Never player-written text.
- PORTRAIT WALL (wall c12-15). Four `portrait_frame` (NEW wall, 1 cell each; frame art reuses the C7 postcard frames plain_oak, hearthside, harvest_garland, brass_and_foam). Each shows a small picture of a room + a brass plate with the name and stars. Offline: four resident rooms chosen by day (dayIndex rotates through the 12, highest stars first inside the day's four). Tap a frame = walk under it, a card: picture, name, role, stars, theme badge, "Townsfolk", [Visit]. Online later: listed player rooms take frames 1-3; frame 4 stays a resident so the wall is never empty.
- NEWCOMER CORNER (bottom left). A lantern_post, two benches, the `welcome_lectern` (NEW floor 1 cell: a slanted oak stand with an open book and a ribbon; tap = the three welcome tips again) and the `welcome_chest` (NEW floor 1 cell: a small round-lidded trunk with a brass key plate; closed with a soft glow until your gift is taken, then open and empty with a card "Yours is taken. Wear it well."). A floor decal "First visit? Sit here" in chalk white.
- QUIZ TABLE (top right). A table with four plank stools, a `dice_cup` and a candle on it; the Hearth Quiz starts here (section 6).
- DANCE RUG (centre bottom). `fiddle_rug` (NEW rug 6 x 3 cells, walkable: plum and gold with six round step marks that can light). Follow the Fiddle starts here.
- STORY CHAIR (right). The lord_chair on a small rug with a cushion_bench facing it. Offline an NPC sits and tells one line now and then; the Hot Seat proper is H-S1.
- STAIRS (top right, decor). `stair_runner` steps going up into shadow behind a brass_post and a rope: "Upper floors by lift". A resident sometimes "comes down" here (spawns at St, walks out).
- FRONT DOOR (DZ). Walking onto it = the Travel map opens with the hotel pin selected (0.3 s fade). The Doorwarden stands at Dw, just left of it.
- DOOR PLATES: see 2.3 (they live on the landings, with one sample plate rack at the desk: the pigeonholes).

### 1.3 Atmosphere and light
- Time: the lobby is always "early evening": warm, never dark (a meeting place must read at a glance on a phone). Ambient warm cream 0.55, ONE real point light at the fire bowl (orange, radius 7 cells, a 3-value flicker over 0.4 s), everything else is glow sprites (room/glowParts.ts): two window shafts (pale gold, dust motes: 12 slow particles each), desk lamp, lift lamp, lantern_post, quiz candle. No real light per lamp.
- Sound (one bed, low): fire crackle near the hearth, a slow clock tick near the desk, a muffled fiddle phrase from tunes.json every 40-70 s (P), the lift ding, the desk bell. No crowd loop offline (it would lie).
- Motion: flame sway, curtain breath (2 px), the lift needle, a ledger page that turns when you open Rooms, portrait plates that glint once when the day's four change.
- Colour script (palette names): walnut, oak, sand, cream for the room; crimson and deep green banners; brass = gold + butter; ONE accent the room keeps for itself: plum (the page's cap, the rug). Residents wear the saturated colours, so the DOLLS pop against the wood. No pure white, no blue except window glass.
- Camera: the room's overview zoom fits 18 cells across a 360 px screen; the usual intro (overview, then ease to the avatar). First view keeps hearth + desk in the free area (firstViewCamera).

### 1.4 Props list
REUSED ids (all exist in shared/data/furniture*.json): sofa x2, barrel_table, swirl_rug, coat_rack, hearth_stool x8, table, plank_stool x4, dice_cup, candle_stand, bench x2, lantern_post, cushion_bench, lord_chair, rug, potted_flowers x4, brass_post, stair_runner, banner, wall_clock, window_curtains x2, iron_chandelier (over the desk, decor only).
NEW types (file shared/data/furniture/hotel.json, all inCatalog false, placeIn 'hotel', appeal 0, rank common; models in client/src/three/hotel/lobbyModels.ts through room/itemModel.ts and kit.ts, code-built, rounded boxes, no PixelLab):
| id | name | kind | model in one line |
|---|---|---|---|
| hotel_desk | Reception Desk | floor 1 cell, surface, autotile bar | walnut box, brass rail, green inlay, same end / straight tiles as the bar |
| desk_bell | Desk Bell | onSurface | brass half-sphere on a disc, a 4-frame squash when rung |
| guest_ledger | Guest Ledger | onSurface | open book, cream pages, crimson ribbon |
| key_pigeonholes | Key Rack | wall 4 cells | oak grid 7 x 4, small brass keys with tags in resident colours |
| hotel_notice_board | Notice Board | wall 2 cells | oak frame, cork, 5 cards (cream, butter, lime), one red pin each |
| portrait_frame | Room Portrait | wall 1 cell | frame from the postcard set, a 64 x 48 picture, a brass plate |
| fire_bowl | Fire Bowl | floor 2 x 2, light | stone ring, brass rim, logs, 3-part flame |
| lift_gate | Lift Gate | door art | brass lattice in two halves that fold, dial and lamp above |
| welcome_lectern | Welcome Lectern | floor 1 cell | slanted stand, open book, ribbon |
| welcome_chest | Welcome Chest | floor 1 cell | round-lid trunk, key plate, open / closed |
| fiddle_rug | Fiddle Rug | rug 6 x 3 | plum field, gold border, 6 step discs (emissive when lit) |
| door_plate | Door Plate | wall, landings | see 2.3 |
Styles: hotel_parquet, hotel_panel in shared/data/styles.json with a flag `publicOnly` (never in the catalog, never unlockable; a test).

### 1.5 Data and rules (H2)
- shared/data/hotelRooms.json: `{ lobby: { w, h, door, floorStyle, wallStyle, items: [{ typeId, col, row, facing, on? }], wall: [{ typeId, x, y }], zones: { id: {col,row,w,h} }, liftSpot, posts: { doorwarden, keeper, page, porter, teller } }, landing: { w: 23, h: 4, doorCols: [1,4,7,10,13,16,19], ... } }`.
- shared/src/grandHotel.ts (pure): `lobbyRoom(): { room: Room; items: FurnitureItem[] }` (kind 'hotel', id HOTEL_LOBBY_ID = -1; uids negative and stable), `lobbyZone(id)`, `lobbySeats()`, `liftFloors(src, state)`, `landingOf(floor, rows, ownRow)`, `plateOf(row)`, `hotelDoorTarget(roomId, spot)`, `isPublicRoomId(id)` (id < 0).
- NO new RoomKind and nothing in GameState.rooms: public rooms are built from data each time. Guard: save.ts never writes a room or item with a negative id (test), `st.roomId` may be negative only in the session.
- GameAPI: one new read-only call `enterPublic(place: 'lobby' | { landing: number } | { visit: string }): PublicScene | null` and `leavePublic(to)`; the avatar's walk inside goes through the existing walk rule on the public room's nav grid. In a public scene every mutating call (place, punch, plant, drop, paint) returns null (one guard `inPublicRoom`, tests).
- Config (shared/src/config/hotel.ts): LOBBY_W 18, LOBBY_H 14, LANDING_DOORS 7, LOBBY_TOWNSFOLK_PRESENT 4, LOBBY_STAFF 5 (all P).

### 1.6 Tests for H2 (grandHotel.test.ts)
Every lobby item passes the normal placement rule on its cells; the door reaches every seat, the lift spot, every zone and every post (A*); the door zone and lift spot are free; no wall item overlaps the lift doorway (+ DOOR_SPRITE_CLEARANCE_PX); 24 seats; every typeId exists; zones lie on the floor and do not overlap; landingOf: your door always present and in the middle, 7 doors, a closed room never present, plate text within the plate; hotelDoorTarget round trips (lobby <-> landing <-> room); negative ids never reach a save; public styles never unlock.

## 2. H3 THE TOWNSFOLK
RULE ZERO: a resident is ALWAYS labelled "Townsfolk" (plate, Rooms row, name tag, visit header). They are never shown as players, never trade, never sell, never chat in the online chat. All names below are original and clash with no regular (regulars.json) or notable (PLAN-WAVE-C).

### 2.1 The five lobby staff (always present, fixed posts, the hotel uniform accent is plum)
Looks: hair / top / bottoms / hat / outer are clothing.json ids; colours are palette names.
| id | name, role | look | favourite thing |
|---|---|---|---|
| doorwarden | Barnaby Latch, the Doorwarden | buzz (silver) / jerkin (plum) / breeches (walnut) / tavern_keeper_hat / tabard (gold) | the sound of the big door closing softly |
| keeper | Odile Pennyroyal, Keeper of Keys | crown_braid (silver) / long_sleeve (cream) / skirt (plum) / no hat / belt (gold) | key number 7, "it has never been lost" |
| page | Pip Thimble, lift page | bob (rust) / vest (plum) / shorts (walnut) / wool_cap (plum, the Page Cap once it exists) | pressing the top button |
| porter | Dunstan Mopp, porter | curly (oak) / apron (sand) / baggy (slate) / straw_hat | a floor you can see your face in |
| teller | Marigold Stoke, hearth teller | long (cream) / ember_robe (crimson) / moonweave (night) / hood_coif / cloak (walnut) | a story that ends with supper |
Lines (bubbles over the head, at most 44 characters, reading pace; kinds: greet, idle, wave, tip):
- Barnaby Latch. greet: "Welcome to the Grand Hotel. Boots are fine." / "Ah, a new face. The fire's that way." idle: "Forty years, and the door still sticks." wave: "And a good evening to you!" tip: "Your key waits at the desk, traveller." / "Rooms worth seeing hang on that wall."
- Odile Pennyroyal. greet: "Name? ...Yes. Here is your key." idle: "Thirteen keys out. Thirteen back by dawn." wave: "Mm. Hello. Mind the ledger." tip: "Looking for a room? Ask me, not the lift." / "Stars on a plate mean someone tried."
- Pip Thimble. greet: "Going up? I press the buttons!" idle: "First landing, second landing, first..." wave: "Hi! Hi! Did you see me wave?" tip: "Your door's on Lantern Landing. Middle one!"
- Dunstan Mopp. greet: "Mind the wet bit. There's always a wet bit." idle: "Who walks in a hall with muddy turnips?" wave: "Can't wave. Mop. ...Oh, go on then." tip: "Lamps go dim at the bell. I could use a hand."
- Marigold Stoke. greet: "Sit, sit. The fire tells it better than I do." idle: "...and the barrel was EMPTY. Imagine." wave: "Come closer, I've a short one for you." tip: "Know your crops? Try the quiz table."

### 2.2 The twelve neighbours (rooms on the two landings; 4 of them are in the lobby at a time)
Stars are NOT authored: `stars` = roomScore(snapshot); the column is the TARGET the snapshot must hit (a test). Theme = a roomThemes.json id (bestTheme must agree) or `none`.
| # | id | name, role | look (hair / top / bottoms / hat / outer) | room: theme, target stars, shape | favourite thing |
|---|---|---|---|---|---|
| 1 | dulcie_marrowby | Dulcie Marrowby, jam maker | crown_braid (rust) / apron (cream) / skirt (crimson) / flower_crown | cosy_hearth complete, 5, square L2 | the pop of a jar lid |
| 2 | coralie_vane | Coralie Vane, hat collector | long (night) / ember_robe (plum) / moonweave / feather_cap / cloak | none: a showpiece (gilded_chair, glass_cabinet, pearl_chandelier, 6 hats on coat_racks), 5, wide_hall L2 | a hat nobody else has yet |
| 3 | wilmot_thrush | Wilmot Thrush, clockmender | short (silver) / vest (green) / breeches / wool_cap / belt | library complete (3 wall_clocks, all a little off), 4, long L1 | the tick just before the tock |
| 4 | posy_underhill | Posy Underhill, gardener | braids (oak) / tunic (lime) / overalls (green) / straw_hat | garden_nook complete, 4, plus L1 | a seed that surprises her |
| 5 | fenna_reedwhistle | Fenna Reedwhistle, pier angler | ponytail (sand) / long_sleeve (steel) / baggy / fisher_hat | hunters_lodge complete with mounted_fish + fishing_net + fish_tank, 4, l_shape L1 | the second before the bobber dips |
| 6 | hugo_brindle | Hugo Brindle, cellarman | spiky (walnut) / apron (oak) / breeches / tavern_keeper_hat | cellar_cool (see note), 3, square L1 | a barrel that rings true when tapped |
| 7 | agatha_flint | Agatha Flint, retired mine cook | curly (silver) / tunic (rust) / trousers / cook_cap / belt | cosy_hearth 4 of 6 (brick_oven, no plant yet), 3, square L1 | soup you can stand a spoon in |
| 8 | bram_ottershaw | Bram Ottershaw, toymaker | top_knot (rust) / t_shirt (butter) / shorts (crimson) / wool_cap | none: toys (claw_plush_*, claw_toy_blocks, claw_toy_castle, bonbon_shelf), 3, l_shape L1 | the plush frog (he made "the first one") |
| 9 | garrick_stump | Garrick Stump, woodcutter | buzz (walnut) / jerkin (crimson) / trousers / no hat / belt | hunters_lodge 3 of 5 (no trophy yet), 2, long L1 | the smell of a fresh-cut plank |
| 10 | nell_quickpenny | Nell Quickpenny, young scribe | bob (night) / tunic (dusk) / skirt (slate) / hood_coif | library 3 of 7, half unpacked (4 crates), 2, square L1 | a full inkwell and an empty page |
| 11 | tibb_candlewick | Tibb Candlewick, lamplighter | mohawk (gold) / hoodie (walnut) / kilt (rust) / skull_cap | none: nine lamps of five kinds, one bed, 2, plus L1 | the last lamp of the round |
| 12 | jory_nettle | Jory Nettle, apprentice miner | short (oak) / long_sleeve (clay) / baggy / miner_lamp_cap | none: just moved in (bed, crate, one lamp, one rug), 1, square L1 | his first copper bar, kept on the crate |
Notes: (a) every snapshot must pass the normal placement rules for kind 'hotel' (placeIn, cells, door reach); if keg_rack cannot stand in a hotel room, Hugo's room switches to hunters_lodge with barrels (coder checks canPlace first, never bends the rule). (b) Star spread on purpose: 5 5 4 4 4 3 3 3 2 2 2 1: the showpieces show what is possible, Jory's bare room tells a newcomer "everyone starts like this". (c) Coralie's room is the CLOTHES room: her coat racks carry hats the player can also earn (ids from clothing.json hats); the visit card links each to the Book.
Lines (kinds: lobby = said in the lobby, home = said in their room when you visit, fav = about the favourite thing, wave = answer to a wave; at most 44 characters):
1. Dulcie. lobby: "I left a pot on. I always leave a pot on." home: "Mind the sticky floor. It's the good kind." fav: "Hear that? Pop. That's a sealed summer." wave: "Hello, dear! You look hungry."
2. Coralie. lobby: "That cap suits you. I'd know." home: "Touch nothing. Admire everything." fav: "Somewhere there's a hat I haven't met." wave: "A wave AND a hat. Lovely."
3. Wilmot. lobby: "Is that clock right? No. None are." home: "Three clocks, three opinions." fav: "Shh. Tick... there. Did you hear it?" wave: "Good day! Or evening. Hard to say."
4. Posy. lobby: "Those flowers by the door want water." home: "Step on the path, not the sprouts!" fav: "I planted a turnip. It came up a lamp." wave: "Hello! Got dirt on your hands yet?"
5. Fenna. lobby: "The fish were laughing at me today." home: "That one on the wall? Twice that size." fav: "The float goes still. Then: now!" wave: "Tight lines!"
6. Hugo. lobby: "Nice hall. Bit warm for barrels." home: "Knock on that one. Go on. Hear it?" fav: "A good barrel hums. A bad one sulks." wave: "Evening. Cellar's that way. Down."
7. Agatha. lobby: "Thirty years feeding miners. I can rest." home: "Sit. You'll eat. It isn't a question." fav: "If the spoon falls over, it isn't soup." wave: "There you are. Eaten today?"
8. Bram. lobby: "Have you met the frog? Everyone should." home: "Careful, the castle's still drying." fav: "First frog I ever stitched. Lopsided." wave: "Wave to the frog too. He's shy."
9. Garrick. lobby: "Good beams, this hall. Oak. I checked." home: "Needs a trophy. I know. I'm working on it." fav: "Fresh plank. Best smell there is." wave: "Hm. Aye. Hello."
10. Nell. lobby: "I write the door plates! Well, two of them." home: "Sorry about the crates. I'm nearly in." fav: "A blank page is a promise, isn't it?" wave: "Oh! Hello! I was miles away."
11. Tibb. lobby: "Count the lamps. I did. Seven are mine." home: "Too many lamps? No such thing." fav: "Last lamp lit, and the street says thanks." wave: "Evening! Well, it's always evening."
12. Jory. lobby: "I only just got my key. You too?" home: "It's not much yet. But it's mine." fav: "My first copper bar. I keep looking at it." wave: "Hi! Are you new? I'm new."
Duets (two residents within 2 cells sometimes trade one pair; data `duets`, 8 pairs P), e.g. Jory: "Is your room big?" / Coralie: "It is full. That is different."; Dunstan: "Who tracked jam through my hall?" / Dulcie: "I couldn't possibly say."; Pip: "Going up?" / Wilmot: "Depends. What time is it up there?"

### 2.3 Landings and door plates
- A landing is a generated corridor room, 23 x 4 cells, 7 doorways in the back wall at cols 1, 4, 7, 10, 13, 16, 19 (each 2 cells, one cell of wall between), a window + potted_flowers at the right end, a stair_runner strip of carpet along row 2, its bottom door = the lift (walking onto it opens the lift plate with "Lobby" first).
- Offline floors: LANTERN LANDING (floor 1) = your door in the middle (col 10) + residents 1, 3, 5, 7, 9, 11; KETTLE LANDING (floor 2) = residents 2, 4, 6, 8, 10, 12 + one "To let" door (plate: "To let. Travellers expected."; tap: "Rooms of other players will open here."). Online later: more landings are generated from list pages (Popular, New), residents fill empty doors, labelled.
- DOOR PLATE (wall item above each doorway, 44 px tap box): a brass plate with the public name (max 16 characters, 2 lines), 1-5 small stars, a tiny hat icon of the owner's hat (clothes as the star, and it makes plates readable without reading), and a plum "Townsfolk" ribbon where it applies. Your plate has a gold rim and "Your room". Door mat colour = the owner's top colour.
- Tap a door or walk onto its spot: a KNOCK (two taps of sound, 0.3 s), then the visit card (name, role, stars, theme badge, [Visit] [Not now]); your own door opens at once.

### 2.4 The visit scene (read-only, the client half of O5)
RoomView -> pure `viewToRoom(view)` -> { room, items } drawn by RoomView3d with the owner doll at home (sits on their own best seat, or stands by the door), saying `home` and `fav` lines. HUD in a visit: only a header chip "Dulcie Marrowby's room . 5 stars . Townsfolk" and a [Leave] button (back to the landing in front of that door); no hotbar, no build, no punch, no Lantern Glass on money values. A wave gets a wave. One small extra: a "Nice room!" button = your doll claps; it stores nothing and pays nothing (online it becomes the like of H-S2).
MOVE NEEDED: the RoomView types live in server/src/roomView.ts; move the TYPES ONLY to shared/src/roomViewShape.ts (the server re-exports them, ROOM_VIEW_VERSION stays 1) so the client and residents.json share one shape.

### 2.5 Data shape: shared/data/residents.json
```
{ "version": 1,
  "staff":     [ { "id", "name", "role", "post": "doorwarden|keeper|page|porter|teller", "look": Look, "favourite": string,
                   "lines": { "greet": [..], "idle": [..], "wave": [..], "tip": [..] } } ],
  "residents": [ { "id", "name", "role", "look": Look, "favourite": string, "favouriteItem"?: furniture or item id,
                   "floor": 1 | 2, "door": 0..6, "ageDays": number, "theme": themeId | "none", "starsTarget": 1..5,
                   "haunts": ["hearth" | "lounge" | "quiz" | "rug" | "story" | "newcomer" | "desk"],
                   "lines": { "lobby": [..], "home": [..], "fav": [..], "wave": [..] },
                   "view": RoomView } ],
  "duets": [ { "a": id, "b": id, "lines": [textA, textB] } ] }
Look = { skin, hair, hairStyle, top, shirt, bottoms, legs, shoes, hat?, outer? }  with colours as PALETTE NAMES (resolved to indices by the module,
        so a palette reorder never repaints a resident); view.owner is filled from name + look at load, not written twice.
```
Room snapshots are authored with a small dev helper (tools/, not shipped): build the room in a debug save, export its RoomView with the server's builder. `ageDays` feeds the Rooms tab "New" sort (Jory 1, Nell 4, ... Dulcie 300).

### 2.6 Pure module shared/src/residents.ts and its tests
Functions: `allResidents()`, `staff()`, `residentById(id)`, `residentRows(): RoomRow[]` (the H1 shape: id, name, stars, townsfolk true, ageDays), `residentView(id): RoomView`, `viewToRoom(view)`, `presentToday(dayIndex, slot): id[]` (which 4 are in the lobby; slot = a 20-minute block, so the faces change while you play; no rng), `greeterOf(dayIndex)`, `portraitsOf(dayIndex)`, `lineFor(id, kind, n)`, `plateFor(id)`.
TESTS (residents.test.ts): 12 residents + 5 staff, unique ids and names; no name equals a regular, a notable or a clothing / furniture name; every look id exists in clothing.json and every colour in the palette; every line is at most 44 characters, passes chat.ts cleaning and has no digits-as-contact or links; each resident has at least one line of every kind; every view passes the server's whitelist shape, every item typeId exists and the snapshot passes placement for kind 'hotel'; roomScore(view) stars === starsTarget; bestTheme agrees with `theme`; floors hold 6 + 6, door slots unique per floor; presentToday returns 4 distinct ids, never the greeter twice, and over 3 days (216 slots) every resident appears; greeterOf cycles all 12 in 12 days; portraitsOf returns 4 distinct, sorted by stars; residentRows work with H1 roomsView (search "dul" finds Dulcie; Popular starts with a 5-star).

## 3. DIRECTORY AND LIFT UX AT 360 x 780
Principle: ONE directory. The reception desk, the lift's "Find a room" button, the notice board's "Rooms to see" and Travel > Rooms all open the SAME Rooms component (H1), so there is one thing to learn.
- LIFT PLATE: a bottom sheet (panelShell, Lantern Dark, brass trim), 320 px tall at most, above the hotbar line, closes on a tap outside or on walking away. A column of round brass buttons, 56 px rows, left-aligned icon + label + a small count:
  `L  Lobby` . `1  Lantern Landing   your room + 6` . `2  Kettle Landing   6 rooms` . `*  My room (straight there)` . `?  Find a room`.
  The current floor's button is lit and disabled. Press = the button sinks, gate folds shut 0.25 s, needle sweep 0.35 s, ding, fade in. Total under 1 s; no loading screen. Online later two buttons join above the landings: `Popular`, `New` (each a generated landing).
- ROOMS PANEL (from the desk): the H1 Rooms tab inside the same panel shell, opened on Popular. 360 px layout: header "Rooms" + close (44 px); a search field (44 px, placeholder "Search by name"); three chips My room / Popular / New (44 px, one row); the list: 64 px rows = hat icon (32) | name (one line, ellipsis) + sub line "role . Townsfolk" | stars right-aligned | the whole row is the button. Row tap = a compact card that slides up over the list: portrait picture 328 x 160, name, role, stars, theme badge, favourite thing in one line ("Loves: the pop of a jar lid"), [Visit] 48 px full width, [Show the door] (travels to the landing and puts a gold ring on that door). Empty search keeps H1's text.
- "SOMEWHERE LIVELY" (top of the list, one wide button): offline it takes you to the day's greeter's room; online to the busiest lobby copy or listed room. Never a dead end.
- PC: the same panels at 420 px wide on the right; number keys 1-2 on the lift plate, L = lobby, Escape closes.
- Landscape phone: the plate becomes a left side sheet 280 px wide; rows stay 56 px.

## 4. NEWCOMER CORNER AND THE SAFE STARTER GIFT
First visit (detected by "the gift is not owned yet"):
1. The Doorwarden turns, waves, and his bubble greets you; the guide pointer rests on the desk.
2. At the desk Odile slides the KEY: a 1.2 s moment (key icon rises, "Room key: Lantern Landing, the middle door"). The key is DERIVED (you always have a suite); nothing is stored.
3. Pointer to the newcomer corner: the chest glows; tap = it opens, the gift pops up, a card "A welcome from the Grand Hotel", [Wear it] [Keep it for later].
4. The lectern's three tips (one card each, swipe or tap): "Rooms worth seeing hang on the wall." / "Wave at people. They wave back." / "House rules are on the board. Be kind."
5. Pip calls from the lift: "Your door's on Lantern Landing!" The chapter ends when you stand in front of your own plate.
THE GIFT (recommended, G3): the PAGE CAP `grand_page_cap`, a hat: a small round pillbox cap in plum with one brass button and a thin gold band. Why a hat: on a doll the hat is the loudest piece, so every newcomer walks out looking like they belong; staff wear the same shape, so players read it as "the hotel's". Rules: cosmetic only; the SAME item for everyone; no roll, no rank lottery (rank common), no gems, no pack, no timer; baseValue 1; flags `noTrade` + `noDrop` (alts cannot farm it, it cannot be lost); given once per save (online: per account, the server checks). Claim = `Player.unlockedClothing` gains the id through ledger.ts applyChange (reason `gift`, note `hotel_welcome`, gems 0, gold 0); "claimed" is DERIVED from owning the id, so the chest needs no flag and the ledger fold (SAVE 34) cannot lose it. Alternative if the owner prefers the pin of OV6: `hotel_key_fob`, a small wall keepsake for the suite, same rules.
Dutch name for texts later: not needed, the game is English.

## 5. THE DAILY GREETER
`greeterOf(dayIndex)` (UTC day from the passed-in time; a clock moved back changes nothing that pays, because nothing pays): one of the 12 neighbours wears a plum `tabard` over their own clothes and stands by the notice board (r1 c4). They say, in order when tapped: a hello with their name, the TIP OF THE DAY (shared/data/lobbyLines.json `tips`, 14 lines P, by dayIndex; real game tips: "Root ale wants turnips. Plant a row tonight.", "A perfect pour is a full mug, not a fast one.", "Stars on your plate? Lights and rugs count."), and today's three activities with your result ("Quiz: not tried yet"). The Travel pin and the notice board's Today tab show the same greeter, so the map already tells you who is waiting.

## 6. THREE LOBBY ACTIVITIES (skill only: no chance, no entry fee, no stake, no leaderboard money)
Shared rules: free, any number of tries, the day's content is the SAME for everyone (derived from dayIndex by a fixed rotation, no rng), a result is decided only by what you do. Passing gives TODAY'S RIBBON for that activity (a small coloured ribbon next to your name tag until the UTC day ends; device prefs, not the save). The FIRST pass ever of each activity also gives one fixed keepsake, the same for all (wall rosettes, inCatalog false, noTrade, noDrop, appeal 1, baseValue 1): `rosette_quiz` (butter), `rosette_lamps` (plum), `rosette_fiddle` (crimson). "Had it before" is read from the Book (it records every item ever found), so no save field. Three rosettes on your wall say "I know this hotel".
A. HEARTH QUIZ (knowledge; at the quiz table). 5 questions, 4 answer buttons each (56 px, two columns), 12 s per question shown as a candle burning down, no penalty for slow. Questions are GENERATED from game data so they stay true when data changes: "Which crop goes into Root Ale?" (drinks.json), "Which of these is a fish?" (fish.json), "How many taps on one tap stand?" (config), "Which rank comes after rare?" (ranks). shared/data/lobbyQuiz.json holds templates + a fixed day rotation; `quizOf(dayIndex)` builds the 5. Pass = 4 of 5. Marigold reads the question aloud in a bubble; a wrong answer shows the right one (you learn the game).
B. LAMPLIGHTER'S ROUND (route skill; ring the desk bell, Dunstan asks first). Six lobby lamps go dim (fixed set per day from 9 lamp spots). Walk to each to relight it (arriving within 1 cell lights it, a warm pop). A sand timer of 45 s (P). Pass = all six in time; your best time is shown ("Best 31.4 s", prefs). Skill = picking the route and weaving through furniture; tap-walk and stick both work. No time bonus reward, the time is only for pride.
C. FOLLOW THE FIDDLE (rhythm and memory; on the rug). A fiddle phrase plays and the six step discs light in a sequence; each disc is one of four emotes (wave, cheer, laugh, dance). Repeat the sequence with four big emote buttons (64 px, a row above the hotbar). Rounds of 3, 4, 5, 6 steps; a miss replays the round (two replays per try). Pass = finish round 5. Neighbours on the rug join the last beat. `fiddleOf(dayIndex, round)` gives the sequence from a fixed table.
Pure module shared/src/lobbyGames.ts: `quizOf`, `quizScore(answers)`, `lampsOf(dayIndex)`, `lampRoundStep(state, pos, dtMs)`, `fiddleOf`, `fiddleStep(state, emote)`, `ribbonsToday(prefsDay, dayIndex)`, `firstPassGift(activity, book)`. TESTS: the same day gives the same content, two days in a row differ; every generated question has exactly one right answer and 4 distinct options, across 60 days; quiz pass at 4; lamps: six distinct reachable spots (A* from every other spot), a par route under 30 s exists at walking speed 128 px/s; fiddle: lengths 3-6, pass rule, replay cap; a gift is offered once and never when the Book already has it; NO function returns gems, gold or a ranked roll.
Parked for H-S1 (needs people): the Hot Seat; a shared quiz where the whole copy answers together.

## 7. LOBBY NPC BEHAVIOUR (H4, pure sim, session only, never saved)
shared/src/lobbyLife.ts: `lobbyStep(life, inputs, dtMs, rng, at): { life, events }` in 100 ms ticks, time and rng passed in (CLAUDE.md 3). It reuses the guest walker (72 px/s +-10%), the seat code and nav.ts on the lobby grid.
- STAFF hold their posts: Doorwarden at the door (turns to face whoever enters), Keeper behind the desk (never leaves the staff cells), Page beside the lift (steps aside when it opens), Porter walks a slow loop of 6 waypoints with a 3-8 s sweep stop at each, Teller sits at the hearth and stands for a story line every 60-90 s.
- NEIGHBOURS (4 present, from presentToday): states `enter` (from the lift spot or the stairs), `stroll` (to a haunt zone from their data), `stand` (4-9 s, turns to the nearest avatar within 3 cells), `sit` (a free seat in a haunt, 20-45 s), `chat` (a duet when the pair is within 2 cells and both idle; they face each other), `leave` (to the lift after 3-6 min; the next one enters, so there is always traffic at the lift).
- THE PLAYER: `wave` within 4 cells and roughly facing = the nearest NPC turns and waves back after 300-500 ms with a `wave` line (6 s cooldown per NPC, at most 2 answer at once); `cheer` near the hearth = seated ones cheer; `dance` on the rug = up to 2 neighbours walk over and join for one phrase; `sleep` on a settle = someone whispers "Shh". Tap an NPC = walk to within 1 cell, they face you and say the next line in order (greet first, then tip / lobby / fav; no line twice in a row). Sitting next to someone = one `fav` line once.
- BUBBLES: over the head only (owner 1 Dec: NPC talk never goes into the chat drawer), at most 2 on screen, readingMs from text.ts, a tail that points at the head, a small role tag under the name ("Townsfolk . jam maker").
- Never: blocking the door zone or lift spot (they path around and never stop there), following the player, asking for anything, mentioning gems, real money or other players.
TESTS (lobbyLife.test.ts): deterministic for a seed; nobody ever stands on the door zone, lift spot or a blocked cell; staff stay in their areas; seats are never double-booked (the player's seat included); wave-back cooldown and the cap of 2; a duet needs both idle; line order rule; 30 simulated minutes keep 4 neighbours present and every seat reachable; bubble cap; no event carries money.

## 8. HOW IT CONNECTS
- TRAVEL MAP PIN: travelMap3d.ts `grand` gets place 'grand' (a new Place in places3d.ts registered by three/hotel/lobby3d.ts). Status line: before the gift "Your room key is waiting"; after "Greeter today: Posy Underhill"; with ribbons "2 of 3 ribbons today". Lock: none (open from the first minute; the guide only POINTS at it after the land chapter, OV4). The Rooms tab's `others` = residentRows(); a row's Visit goes straight to the visit scene and Leave returns to that door's landing (so the directory teaches the building).
- LOBBY FRONT DOOR: walking onto the door zone opens the Travel map (not a place by itself), like leaving any trip.
- THE TAVERN SUITE DOOR (unchanged): tavern_to_suite / suite_to_tavern keep working exactly as today (innDoors.json untouched). NEW: the suite's MAIN door (the bottom door zone, which today leads nowhere in 3D: coder verifies in places3d.ts) becomes "to the landing": walking onto it puts you on Lantern Landing in front of your plate; your plate's door puts you back inside at the main door. So the building is physically one walk: tavern -> suite -> landing -> lift -> lobby -> front door -> map. These two links live in grandHotel.ts `hotelDoorTarget` (NOT in innDoors.json: InnDoorId stays the six ids; the hotel links are session travel between a saved room and a data room).
- "My room" in the lift and the Rooms tab = straight into the suite (arrive at the main door).
- Tavern side (looks only, later slice): the day's greeter may appear as an ordinary tavern guest with their name tag; no rate change, no extra coins.

## 9. OFFLINE NOW, ONLINE LATER: THE SEAM
One client interface, client/src/three/hotel/hotelSource.ts: `rows(sort, query)`, `view(id)`, `floors()`, `portraits(dayIndex)`, `presence()` (remote avatars; offline = none), `like(id)` (offline = no-op). `LocalHotelSource` wraps residents.ts. `RemoteHotelSource` (H-S1 / H-S2) is the ONLY thing the server swaps:
| Thing | Offline (H2-H5) | Server swaps in |
|---|---|---|
| Rooms rows, landings | residents.json + your room | listPublic / visitByName rows merged with residents (labelled), door states closed / open / listed |
| A room behind a door | residentView(id) | RoomView from the server (same shape, same viewToRoom) |
| Portrait wall | 4 residents by day | 3 listed rooms + 1 resident |
| People in the lobby | 5 staff + 4 neighbours (client sim) | + up to 25 real avatars per copy (O7 hub, full path once on this grid); neighbours thin to 2 when 12+ real avatars are in |
| Activities | solo, prefs | the same rules; the gift check and the day's ribbon move to the server |
| Starter gift | derived from the save | granted once per account by the server |
| Chat | none (no chat bar offline) | public room chat + phrase wheel under CLAUDE.md 13 rules (after O6 + Q97) |
Stays on the client forever: the lobby room data, models, the NPC sim (cosmetic, each client runs its own; staff posts are fixed so everyone sees the same desk and door), lines data. Names: residents never collide with player names because the server reserves the 17 names (one list from residents.ts; a server test).

## 10. SAVE IMPACT
NO SAVE BUMP for H2, H3, H4, H5 as specified: public rooms are data (negative ids, never saved); the key is derived; the gift is an entry in the existing `Player.unlockedClothing`; rosettes are ordinary furniture items; "first pass" is read from the Book; ribbons, best times and "tips seen" live in prefs. FLAGS for the manager: (a) new furniture, clothing and style ids enter the Book tabs: the 25 / 50 / 75 / 100% reward thresholds move by a hair; mark every hotel-only piece `bookHidden` or give them their own non-paying Book tab "Grand Hotel" (recommended: own tab, no reward rows), and assert it in a test; (b) if the owner wants the gift claim, activity passes or a "landing floor number" stored explicitly, that is ONE small bump (next free number after 53; W-P plans 54 / 55, renumber whichever lands second); (c) LedgerReason gains `gift` only if it does not exist yet (a type change, not a save change: old ledgers stay valid).

## 11. BALANCE GATE
The lobby is a zero-money place. One test file (shared/src/hotelBalance.test.ts): every Change built by grandHotel.ts, residents.ts, lobbyGames.ts and the gift has gems === 0 or undefined, gold === 0 or undefined, materials empty; the gift and rosettes have baseValue 1, noTrade, noDrop, inCatalog false, appeal at most 1 (three rosettes add at most 3 appeal only if hung in the TAVERN: placeIn 'hotel' keeps them out of tavernAppeal, so the guest rate is untouched); no hotel id appears in loot.json, packs.json, recipes.json or commissions; hotel Book entries give no xp (reason `gift` joins NO_XP_REASONS) so balanceXp.ts is unchanged; `npm run simulate` prints the same mixed-hour tables before and after (419 / 497 / 675 gems, ECON-1 units); the daily content functions take no rng. Fairness (CLAUDE.md 13): nothing in the lobby is bought, timed-limited or random; coming back tomorrow gives a new quiz, never a streak.

## 12. PERFORMANCE BUDGET (phone, 360 x 780, mid Android)
Reference today: tavern about 216 draw calls, farm 60-90, realm 14-22. Lobby targets (P; measured with the Step timings row and debugStats3d):
- Draw calls: at most 110 offline, at most 160 with 25 remote avatars. Static room (floor, walls, all non-animated furniture) merged with room/mergeStatic.ts into at most 24 calls. Dolls: 2 draw groups each: 10 figures offline = 20, online 25 + 5 staff + 2 neighbours = 64. Animated props (flame, lift gate, bell, chest, curtains, rug discs) at most 10. Glow sprites one batch. Portraits: ONE 256 x 256 atlas texture for the four pictures and plates (1 call); landing plates one atlas per landing.
- Triangles: at most 60k offline, 90k online (a doll at most 900 tris in the simple-doll proportions: assert in blocky.test.ts; the room at most 30k).
- Lights: 1 point light (the fire), 1 ambient, 0 shadow maps (blob shadows). Particles: fire sparks 24 + window dust 24, one Particles3d system.
- Textures: under 6 MB in total; portrait pictures are baked once per day change (offscreen render of the resident room at 64 x 48, done one per frame over 4 frames, never in the frame you enter).
- Frame: 60 fps target, never under 30 on the test phone with 25 avatars; lobbyStep at 10 Hz costs under 0.5 ms; bubbles are HTML (at most 2 + the player's).
- Landings: at most 45 calls (7 door frames instanced, plates atlas, one window glow). Visit scene: the hotel room's own cost, read-only.
- Memory: entering a landing or a visit disposes the lobby scene (core/disposeTree.ts); coming back rebuilds it in under 150 ms from data.

## 13. SLICES (S under a day, M a few days; each passes `npm run check`; shots at 360 x 780 and 1280 x 800)
| id | size | what | files (new unless marked) | tests |
|---|---|---|---|---|
| GH1 | S | Lobby data + rules | shared/data/hotelRooms.json, shared/data/furniture/hotel.json, styles.json (edit), shared/src/config/hotel.ts, shared/src/grandHotel.ts | grandHotel.test.ts (1.6) |
| GH2 | M | Lobby scene, walkable, read-only, pin live | client/src/three/hotel/lobby3d.ts, lobbyModels.ts, hotelSource.ts; places3d.ts + travelMap3d.ts (edit: `grand` place, status); GameAPI enterPublic / leavePublic in api.ts + localGameAPI | public-room guard tests, travelPins test (grand no longer Coming soon), headless run 0 errors, draw-call count logged |
| GH3 | S-M | Lift plate + landings + door plates + suite main door | three/hotel/lift3d.ts (+css), landing3d.ts, plates3d.ts; grandHotel.ts landingOf / hotelDoorTarget | landing tests, door round trips 20 times headless |
| GH4 | S | RoomView types to shared + viewToRoom | shared/src/roomViewShape.ts, server/src/roomView.ts (edit: re-export) | viewToRoom.test.ts, server tests unchanged |
| GH5 | M | Residents data: 5 staff, 12 neighbours, 12 room snapshots | shared/data/residents.json, shared/src/residents.ts, tools/export-room-view.ts | residents.test.ts (2.6) |
| GH6 | S-M | Visit scene + Rooms tab filled + portrait wall | three/hotel/visit3d.ts, portraitWall3d.ts; travelMap3d.ts (edit: `others`, card, Show the door) | visit read-only tests, roomsView with residents, portrait bake test |
| GH7 | S-M | Lobby life: staff, neighbours, bubbles, wave back | shared/data/lobbyLines.json, shared/src/lobbyLife.ts, three/hotel/lobbyNpcs3d.ts | lobbyLife.test.ts (7) |
| GH8 | S | Newcomer corner + key moment + Page Cap + greeter | clothing.json (edit), three/hotel/newcomer3d.ts, residents.ts greeterOf; ledger reason gift | gift once, derived claim, hotelBalance.test.ts (11) |
| GH9 | S each | Activities A, B, C + rosettes + notice board panel | shared/data/lobbyQuiz.json, shared/src/lobbyGames.ts, three/hotel/quiz3d.ts, lampRound3d.ts, fiddle3d.ts, noticeBoard3d.ts | lobbyGames.test.ts (6) |
| GH10 | S | Art and feel pass: light, sound bed, lift and bell motion, plate hat icons | three/hotel/lobbyFx3d.ts, audio (edit) | perf budget check (12), tester pass on a phone |
H2 = GH1-GH3. H3 = GH4-GH6. H4 = GH7-GH8. H5 = GH9. Order: GH1 -> GH2 -> GH4 -> GH5 -> GH3 -> GH6 -> GH7 -> GH8 -> GH10 -> GH9. GH1, GH4 and GH5 are shared-only and can run beside 3D work. One tester pass after GH6 (the first playable milestone of PLAN-OVERWORLD) and one after GH8.
DONE WHEN (milestone, no server): tap the Grand Hotel pin, the Doorwarden waves, take the key, open the chest and put the cap on, ride to Lantern Landing, find your plate, knock on Dulcie's door and see a 5-star room, leave, wave at Jory by the fire and get a wave back.

### 13b. DONE 7 DEC (artist, owner: "a random flying pole; the Grand Hotel is boring") + NEXT IDEAS (ordered)
DONE: the floating pole = the lone brass_post (rope swag hooked to nothing) left over when S-17 flattened the stair runners; the banner_stand seen edge-on read as a second bare pole. Now ONE solid GRAND STAIRCASE (grand_stair, 2 x 2, back-right corner, every step a block to the floor, crimson runner, rail, lantern newels, rope across: "upper floors by lift") + its UPPER ARCH wall piece (hides with the cut-away wall); tap either = walk to the lift. Lobby life GH7 slice a (hotelRooms.json lobby.life, three/hotel/lobbyLife3d.ts): 4 staff at their posts (turn to you, tap = wave + next line), the porter on his broom round (porterRound), 2 chatting pairs; the desk bell makes the keeper answer. 30 seats (+ gilded chair nook, 2 spectator benches by the dance rug), 2 lounge lamps, a candelabra on the desk, planters by the door.
GH-NEXT DONE 7 DEC (coder): items 1 and 2 below (door path; lite merge: 87-112 calls, 135-148k tris) and the fire sparks of item 5 (tap = sparks + the teller's line); NOTES GRAND HOTEL PERF + LITE MERGE.
NEXT (ordered): 1. world.ts: the front-door path stones read as a FLOATING STAIRCASE in the sky when the camera looks south (island ground too dark there) - core owner. 2. Budget: lobby ~+35 calls / +38k tris at whole-room zoom (dolls 9 x ~2 calls); the building walls are ~54k tris + their shadow pass: perf owner. 3. Seated townsfolk on the hearth stools that stand up when a player takes the seat (needs a seat-claim hook in the public guard). 4. GH8 newcomer corner (chest + Page Cap) and the greeter. 5. Lift motion (gate fold, needle, ding) + fire sparks on tap. 6. A real "hotel_parquet" floor style + window light shafts. 7. Portrait wall pictures (GH6) and the notice board panel. 8. GH9 activities (quiz, lamp round, fiddle rug). 9. Landings: a runner, wall lamps and a resident in the corridor now and then.

## 14. OWNER QUESTIONS (aanrader eerst / recommended answer first)
G1. NL: De lift is een deur met een knoppenplaat (geen aparte liftcabine om in te lopen); scheelt een scène en voelt sneller? EN: The lift is a doorway with a button plate, no walkable cab? JA / YES.
G2. NL: Per verdieping 7 deuren (jouw deur in het midden van de eerste), 2 verdiepingen offline, in plaats van 10 deuren? EN: 7 doors per landing, 2 landings offline, instead of 10? JA / YES.
G3. NL: Welkomstcadeau = een petje om te dragen (de "Page Cap", paars met een koperen knoop), voor iedereen gelijk, niet ruilbaar, in plaats van een speldje? EN: Starter gift = a wearable cap, same for all, not tradeable, instead of a pin? JA / YES (changes OV6's item, not its rule).
G4. NL: De lobby is altijd warm avondlicht, nooit donker? EN: The lobby is always warm early evening, never dark? JA / YES.
G5. NL: Drie activiteiten: quiz bij de haard, lampenronde en "volg de vedel" op het danskleed; beloning alleen een lintje voor vandaag en eenmalig een rozet voor aan de muur? EN: Three activities with a ribbon for the day and one wall rosette the first time? JA / YES (fits OV7).
G6. NL: Namen: Barnaby Latch (Doorwarden), Odile Pennyroyal (sleutels), Pip Thimble (lift), en de twaalf buren zoals in de lijst; jij mag elke naam wijzigen? EN: The names as listed; you may change any? JA, jij kiest / YES, owner picks (closes OV9).
G7. NL: De voordeur van je eigen kamer komt uit op de gang van het hotel; de deur naar de taverne blijft precies zoals nu? EN: Your suite's main door opens onto the landing; the tavern door stays as it is? JA / YES (builds OV2).
G8. NL: Hotelspullen (balie, vuurschaal, rozetten) krijgen een eigen tabblad in het Boek dat geen gems geeft? EN: Hotel pieces get their own Book tab that pays nothing? JA / YES.
G9. NL: De dag-begroeter mag ook als gewone gast in je taverne langskomen (alleen voor de sfeer, geen extra munten)? EN: The day's greeter may also visit your tavern as a normal guest, looks only? JA, later / YES, later.
G10. NL: Mogen spelers de balie, de vuurschaal en het danskleed later zelf verdienen voor hun eigen kamer (via faam of bouwen, nooit via kans)? EN: May players later earn the desk, fire bowl and rug for their own room (renown or crafting, never chance)? LATER BESLISSEN / DECIDE LATER (recommended: yes, as showing-off goals).
