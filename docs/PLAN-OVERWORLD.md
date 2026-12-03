# PLAN OVERWORLD: a small hub (the Grand Hotel lobby) + a travel map, not a big walkable world (planner, 2 Dec 2026)

Owner, 2 Dec (NL): "misschien is het leuker om een grotere map te hebben waar je spawnt, waar je kan vissen, je taverne, hout hakken, en de tunnel in naar de mine. En dan een groot hotel in de map, met alle hotelkamers van de spelers. Je kan ze natuurlijk ook opzoeken in de spelers-tab van Worlds, een kamer genaamd Rooms of zo. Hoeft niet precies zoals ik zeg."
Follow-ups, same day: "the hotel LOBBY works like the Habbo lobby: where newcomers gather first, hang out, chat, find rooms, meet people." And: "Cubic Castles has no big map either, right? Check whether a big walkable map is needed, and if not, don't."
Sources: PLAN-WORLD-BLEND (W1-W14, P), PLAN-ONLINE-3D (O1-O9), PLAN-REALM-B1, PLAN-ONE-WORLD, ROADMAP waves W + 5, OWNER-DECISIONS (Q48, Q85, Q86, Q95, Q97, Q101-109, Q120-121), STATUS "ONLINE SCOPE" (19 + 20 Nov), CLAUDE.md 5, 11, 13, server/src (rooms.ts visitByName + listPublic + door states closed/open/listed; roomView.ts VISITABLE_KINDS ['hotel'], stars 1-5 from roomScore), three/realm (14-22 draw calls), RESEARCH-HABBO (navigator, "dead hotel", road board), RESEARCH-CUBIC-CASTLES 2-3 + RESEARCH-DEEP-CUBIC-CASTLES (hub town + Sky Map warp menu).
Status: PROPOSAL. Numbers marked PROPOSAL are starting points. Newer owner answers win. No code yet.
UPDATE 3 Dec (owner L3): the hub is a CASTLE SQUARE with market stalls and NPC sellers; the Grand Hotel's front door stands on it and the lobby stays the indoor meeting room. Buying moves there, the Shop keeps only packs. Plan: docs/PLAN-CASTLE-SQUARE.md (CS1-CS8); it replaces section 5's "market stalls ... in a lobby wing" (player stalls = CS8, Traders' Row).

## 0. VERDICT: NO BIG WALKABLE MAP (needed? no)
Cubic Castles has NO walkable continent: it has one HUB TOWN plus a SKY MAP, a picture you tap to warp to realms and mines (RESEARCH-CUBIC-CASTLES 2-3). Growtopia and Pixel Worlds are a world list; Habbo is a hotel view + navigator + rooms. None of the five games walks between its places. What the owner's idea really asks for is a FEELING:
1. "There is one world and my things are in it" -> a drawn TRAVEL MAP with pins (tavern, land, pond and lake, woods, mine tunnel, crypt, the Grand Hotel).
2. "A big hotel with every player's room" -> the GRAND HOTEL: a lobby, a lift, corridors with door plates, and the Rooms directory.
3. "A place where people meet" -> the LOBBY as the one shared hub (owner 20 Nov: ONE shared lobby with live avatars, rooms visited by name).
So the recommendation is the SMALLEST version that gives that feeling:
- a SMALL HUB = the Grand Hotel lobby, one cell-grid furniture room (like the tavern), Habbo style;
- a MAP = the Worlds panel becomes TRAVEL: an illustrated map screen of warp pins + a ROOMS tab (navigator: popular, new, search by name, my room);
- everything else stays as PLAN-WORLD-BLEND decided: your land (realm) behind the tavern with its pond (W6) and SHAFT HOUSE (W7, kept), the lakeside trip for the lake and the woods, mine and crypt as trips.
Why not the walkable town (kept only as section 7 "maybe later"): phone performance (a 96 x 96 streamed map vs today's 14-22 draw calls), the SCOPE RULE (Q86: three things deep first: tavern, land, showing off; a town is a fourth big system), and it adds no new verb: you would walk past the same places a map pin reaches in one tap.

## 1. WHAT THE OWNER'S LIST BECOMES
| Owner wish | Small-hub answer | Where it lives |
|---|---|---|
| a map where you spawn | the TRAVEL MAP screen (drawn, pins); you still start behind your bar (Q85) and load in where you left | Travel panel (W3 extended) |
| fishing | home pond on your land (W6) + the lakeside trip (pin "Lake") | as planned |
| your tavern | pin "Your tavern"; its front stands on your land (W1/W2) | as planned |
| chop wood | the lakeside trip's trees (pin "Woods" opens the lakeside at the tree side) | as today |
| tunnel to the mine | the shaft house on your land (W7) + pin "Mine tunnel" (lift picker) | as planned |
| big hotel with all rooms | the GRAND HOTEL: lobby, lift, corridors, door plates; your suite gets a door there too | new: H2 |
| players / Rooms tab | Travel > ROOMS: My room, Popular, New, Search by name, Friends (later), "Somewhere lively" | new: H1 |
What the hub gives the TAVERN (fixed decision 2): townsfolk from the hotel come to drink (looks only, no rate change), the notice board shows your cravings and commissions, the portrait wall shows tavern postcards (C7, showing off), later visitors and the guest bed (Q113).

## 2. THE LOBBY (the Grand Hotel ground floor)
Role: the meeting place. Newcomers meet it early, people hang out, find rooms, meet each other. A furniture room on the 32 px cell grid: tap-walk paths keep CLAUDE.md 11 "full path sent once", seats and NPC walkers reuse the tavern's code, one small scene is cheap on phones even with 25 avatars.
LAYOUT (PROPOSAL 18 x 14 cells; warm medieval inn-hall: timber, stone, banners, candlelight; original art, never Habbo's):
```
 back wall: banners . NOTICE BOARD . windows . PORTRAIT WALL (room postcards)
 [LIFT]      [ RECEPTION DESK: the keeper = Rooms directory ]      [stairs: decor]
 lounge sofas + low tables  |  HEARTH (round fire bowl, the meeting point)  |  QUIZ TABLE
 NEWCOMER CORNER: bench, welcome lectern, gift chest  |  DANCE RUG  |  HOT SEAT (story chair)
 ---------------------------- front door = back to the Travel map ----------------------------
```
- RECEPTION DESK: tap the keeper = the Rooms tab (same panel). "Somewhere lively" first (Habbo lesson: never list empty rooms first).
- LIFT: a small cab; floor buttons = Popular, New, Friends (later), My floor. Each opens a CORRIDOR built from that list page (10 doors per floor, PROPOSAL). Door plate = public name + stars 1-5 + a "Townsfolk" badge where it applies. Closed doors never show (Q48). Your floor always has your door.
- HEARTH: seats in a ring, crackle, the warm middle.
- NOTICE BOARD: house rules (the same text as the safety card), this week's cravings, event times, later staff picks (5.7). No player-written notes (signs are chat too).
- WELCOME NPC "the Doorwarden" (PROPOSAL name): greets a first visit, 3 short tips (find a room, emotes, house rules), points to the newcomer corner. Lines in data, reading pace.
- NEWCOMER CORNER + SAFE STARTER GIFT: one welcome keepsake per save (online: per account): cosmetic only, the same for everyone, no rank roll, no gems, no pack, no chance. PROPOSAL: the "Hotel Key Fob" pin (baseValue 1, flag noTrade so alts cannot farm it), plus the key card to your suite's hotel door.
FIRST MINUTES vs FIRST HOUR:
- 0-2 min: behind your bar (Q85), unchanged. The tavern stays the first room.
- About 10-15 min (after the land chapter's first plant, W8): a letter "Your room key waits at the Grand Hotel desk". The guide opens Travel and points at the hotel pin.
- In the lobby (2-3 min): Doorwarden, key + keepsake, lift to your floor, open your suite, knock on one townsfolk door (read-only visit), back to the map.
- Online later: a brand-new player still starts behind the bar; the lobby is the second place, not a crowd they are dumped into (Habbo lesson 6). A "First visit" ribbon over their head for 24 h of play so others greet them.
OFFLINE FIRST (no server):
- 4-6 townsfolk present (PROPOSAL), rotating with the clock: walk, sit at the hearth, wave back to emotes, lines from shared/data/lobbyLines.json; one is the daily greeter.
- 12 TOWNSFOLK ROOMS (PROPOSAL): hand-made snapshots in the server's RoomView shape (shared/data/residents.json) with a name, look and role (npcRoles.json). Always labelled "Townsfolk", never shown as players.
- The read-only VISIT SCENE (the client half of O5) is built against these rooms; the server later only swaps the source.
ONLINE LATER (after O6 moderation + a named report reader Q97; Q101: land + toy blocks solo-playable first):
- Shards: 25 avatars per lobby copy (PROPOSAL; PLAN-ONLINE-3D said 30); a full copy opens the next; townsfolk stay in every copy (quiet hours never look dead), labelled.
- Chat: public room chat only, 120 chars, word filter (O3), no links or long digit strings, 10 msg/s cap + slow mode 1 line / 1.5 s, phrase wheel for all, filtered free text for named testers first. No private messages, whisper or friend requests in v1.
- Tap an avatar: look, public name, Mute, Report (with the last 10 lines). Auto-mute 10 min at 3 reports. 13+ checkbox, username + password only. Human volunteer greeters PARKED until moderation works.
LOBBY EVENTS (no stake, no chance, the same reward for everyone who qualifies; the 5.3 no-chance prize rule):
- DAILY GREETER: the townsfolk on duty says the day's tip and event times.
- HEARTH QUIZ (skill): 5 questions from game data (which crop makes root ale?), tap to answer; 4+ right = the day's cosmetic ribbon for everyone who made it. Offline vs the townsfolk, online the whole copy.
- HOT SEAT: one avatar on the story chair gets a soft spotlight and a bigger bubble for 60 s; queue on the bench.
- DANCE RUG: emotes on the rug sync to the beat; 5+ in sync light the rug (looks only).
- Later (server): tavern of the day on the portrait wall (5.7), player-hosted events (5.8).
BETTER IDEAS than a plain Habbo lobby (recommended): the lobby is the SECOND place (tavern first); it is indoor and small (phone cost); townsfolk keep it alive offline and in quiet hours (fixes Habbo's dead-hotel complaint); the portrait wall makes listed rooms worth decorating (showing off, a deep thing).

## 3. THE TRAVEL MAP (Worlds -> Travel; extends W3)
- MAP tab: one drawn map picture (pixel art, ~1 screen on a phone, pans if needed), pins: Your tavern, Your land (doorstep), Grand Hotel, Lake + Woods (lakeside trip), Mine tunnel (lift picker, locked text before level 3), Crypt (key), later Visit (a friend's land, O9). A pin shows status (brew ready, crop ripe, mine deepest N). Tap = 0.3 s fade, no loading screen feel. Locked pins show why.
- ROOMS tab: My room, Popular (stars), New, Search by name (O4), Friends (later), "Somewhere lively" (online). Row = plate, stars, Townsfolk badge, Visit. Offline = townsfolk + yours; online adds listed rooms (listPublic, PB_PUBLIC_BOARD).
- Inside places nothing changes: door pairs (tavern back door <-> land, suite door, cellar door, shaft house) still connect walkable places directly.

## 4. WHO SHARES WHAT, PRIVACY AND SAFETY
| Place | Offline | Online stage 1 (O7/O8 retargeted) | Later |
|---|---|---|---|
| Hotel lobby | your copy + townsfolk | shared, 25 per copy | same |
| Corridors | your list | your list (no live avatars) | live presence: parked |
| A hotel suite | yours | read-only visit by door state (O4/O5) | doorbell: parked |
| Your land | yours | yours | read-only visits (O9/W12, Q105) |
| Tavern, kitchen, cellar | yours | NEVER visitable (owner 19 Nov) | never |
| Trips (mine, crypt, lake) | solo | solo | solo |
Rules: doors closed / open / listed (O4); closed = never listed, answers like an unknown name; visitors never take or build (Q48); blocked hosts hidden; public names only (claimed once, filtered); no PvP; no real money; CLAUDE.md 13 chat rules as above.

## 5. TUTORIAL AND ECONOMY
- Tutorial: guide v2 gets a short HOTEL chapter after the land chapter (W8): travel_opened, hotel_key (lobby desk), suite_door, first_visit (a townsfolk room). Q85 bar opening and the land reward stay first.
- Economy (ECON-1 kept): no new money source. Travel, lift, visits, the keepsake: free. Lobby events give cosmetics only. Townsfolk never trade or sell. Mixed-hour gems stay 466 / 570 / 785 (PLAN-WORLD-BLEND 5); balance gate: no lobby or travel ledger entry carries gems or gold (one test). Market stalls only after server items (5.11), then in a lobby wing.

## 6. TECHNICAL APPROACH
- LOBBY, LIFT CAB, CORRIDORS = cell-grid rooms drawn by RoomView3d. Lobby and cab = fixed data rooms (shared/data/hotelRooms.json; not in the save, new RoomKind 'lobby' only in data views). Corridor = pure corridorOf(list, floor) -> a long room with door items whose plates come from the list (tests: closed never present, own door always, 10 per floor).
- Rooms (townsfolk and later real) arrive as RoomView -> pure viewToRoom adapter (O5) -> read-only scene (no build, punch, plant, hotbar).
- Lobby NPCs: guest walkers + npcRoles + seat code; lines through text.ts readingMs.
- Travel map: an HTML panel (panelShell, Lantern Dark) over one map PNG + pin buttons (44 px touch), pins from a pure travelPins(state) (status + lock reason; tests).
- SAVE: none needed if the keepsake claim is read from the ledger (one 'gift' entry, note hotel_keepsake) and the suite key is derived (PROPOSAL); otherwise ONE small bump (next free number; W-P plans 54/55, renumber whichever lands second).
- ONLINE: O7 hub (ws, token auth, server-owned positions, full path once on the cell grid) with the lobby data as its map; O8 3D lobby = this room with remote avatars.

## 7. MAYBE LATER: THE WALKABLE TOWN (not recommended now)
What it would be: a fixed read-only realm map (~96 x 96 columns) with the hotel facade, a square and fountain, woods, a lake with a pier, the mine tunnel, joined to your land by a gate; chunk streaming, instanced props, outside day light; shared shards of 20 online with stick positions checked at 5 Hz (a CLAUDE.md 11 change).
Why not now: (1) phone cost: 25+ streamed chunks and props vs the realm's 14-22 draw calls; (2) scope rule Q86: a fourth deep system before the land and showing off are done; (3) no new verb: chop, fish, mine already exist in places a pin reaches; (4) shared town needs live movement rules the server does not have yet.
Revisit when: the land is promoted (W-P), the live lobby runs (H-S1) and players ask for "walking together outside". The hub and map lose nothing: the lobby becomes the hotel's inside, map pins become the town's waystones.

## 8. NOT WANTED
A giant open world now; land claims in a shared space; contested trees or fish; mobs or PvP in social places; mounts and vehicles (Q102); player-written public signs or notes; PMs, whisper, friend requests in v1; gem or pack giveaways in the newcomer corner; timed offers, streaks, random prizes, entry fees.

## 9. SLICES (ids H*; S under a day, M a few days, L a week+; each passes `npm run check`)
FIRST PLAYABLE MILESTONE, NO SERVER = H1 + H2 + H3: open Travel, tap the Grand Hotel pin, meet the Doorwarden, take your key and keepsake, ride the lift, open your suite, knock on a townsfolk door, use Rooms > Search.
- H1 TRAVEL MAP + ROOMS TAB (EXTENDS W3, which it replaces in one-world mode): travelPins rule + tests, map art (one PNG; PixelLab budget asked first), Rooms tab offline. M. shared+three+art. Q no (OV1).
- H2 GRAND HOTEL ROOMS: lobby + cab data rooms, corridorOf + tests, your suite door (same room id, the tavern's suite door keeps working), lobby art pass (hearth, desk, lift, boards). M-L. shared+three+art.
- H3 TOWNSFOLK ROOMS + READ-ONLY VISIT SCENE (O5 client half): residents.json (12), viewToRoom adapter + tests, Visit / Leave. M. shared+three.
- H4 LOBBY LIFE: townsfolk walkers, lobbyLines.json, Doorwarden, keepsake chest (noTrade flag, ledger 'gift'; SAVE only if OV-note fails), daily greeter. S-M. shared+three.
- H5 LOBBY EVENTS: hearth quiz (data, ribbon), hot seat, dance rug. S each. shared+three.
- H6 GUIDE HOTEL CHAPTER (EXTENDS W8). S. shared.
- H-S1 LIVE LOBBY (= O7 + O8 retargeted to the lobby): shards of 25, chat rules, mute/report, First visit ribbon. L + L. server+three. After O6 + Q97.
- H-S2 DIRECTORY ONLINE: listed rooms in Rooms, corridors and the portrait wall; a 'popular' sort; townsfolk fill empty floors, labelled. M. server+three.
ORDER inside wave W (fits W1-W9, nothing replaced except W3): W2 -> W4 -> W7 -> W6 -> H1 (W3 folded in) -> H2 -> H3 -> W8 + H6 -> W9 -> H4 -> W5 -> W-P (promote with the hub) -> H5. Server H-S1/H-S2 sit in wave 5 after O6.
Scope rule (Q86): the hub counts as ONE new system (it serves showing off, a deep thing); lobby events wait for a free month slot.

## 10. OWNER QUESTIONS (aanrader eerst / recommended answer first)
OV1. NL: Geen grote loopbare kaart; wel een getekende reiskaart (tik = reizen) en het Grand Hotel als kleine ontmoetingsplek? EN: No big walkable map; a drawn travel map plus the Grand Hotel as the small hub? JA / YES.
OV2. NL: Je hotelkamer krijgt ook een deur in het Grand Hotel; de suite-deur in de taverne blijft werken? EN: Your suite also gets a Grand Hotel door; the tavern suite door keeps working? JA / YES (adds to Q108).
OV3. NL: Offline heeft het hotel 12 kamers van stadsbewoners, altijd gemarkeerd als "Townsfolk", nooit als echte spelers? EN: 12 labelled townsfolk rooms offline? JA / YES.
OV4. NL: Nieuwe spelers beginnen nog steeds achter de bar; de lobby komt als tweede (na 10-15 min, met je kamersleutel)? EN: Bar first, lobby second? JA / YES (keeps Q85).
OV5. NL: Online eerst alleen de lobby gedeeld, 25 spelers per kopie? EN: Online, only the lobby is shared at first, 25 per copy? JA / YES.
OV6. NL: Welkomstcadeau = een cosmetisch speldje, voor iedereen gelijk, niet ruilbaar, geen gems of pakjes? EN: Starter gift = one cosmetic pin, same for all, not tradeable? JA / YES.
OV7. NL: Lobby-quiz en dansvloer geven alleen een lintje (cosmetisch) aan iedereen die het haalt, zonder inleg of loting? EN: Events give the same cosmetic to all who qualify, no stake, no chance? JA / YES.
OV8. NL: De loopbare stad blijft een "misschien later" (na W-P en de live lobby)? EN: The walkable town stays a maybe-later? JA / YES.
OV9. NL: Naam: "Grand Hotel" en de welkomst-NPC "Doorwarden" als werknamen; jij kiest? EN: Working names, you pick? Owner picks.
Updates (marked, not silently changed): W3 becomes H1; O5's client half moves into H3; O7/O8's "Square" card becomes the hotel lobby; W7 and W14 unchanged.
