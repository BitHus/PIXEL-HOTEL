# PLAN NEXT, 8 Dec 2026 (planner; docs only, nothing built, no other doc edited)

Owner ask: "think along, put a planner on it, look at the docs, help where you can". Read: CLAUDE.md, ROADMAP (top, AFTER THE RESET, inbox), OWNER-DECISIONS L13-L19, NEWS top 60, FIXLIST top, STATUS, RESEARCH-RETURN-D2D7-7DEC, RESEARCH-FIVE-GAMES-7DEC, team/OWNER-WEEKLY-PICKS week 49; code checked where a claim is made. [F] = checked in code or a doc, [I] = my reading.

ONE LINE: the game is wide and nearly nobody has felt it. Two weeks on three owner pillars (8 Dec): tavern and square very good with the rest staged; a reason to be together (big catch, admire and gift); showing off on a player card. No other new systems.

## 1. Honest state: the 3 weakest things

A. NOBODY HAS FELT IT. The fun is unmeasured.
- [F] docs/NEWS.md has 212 "not seen / nobody has heard / felt it" notes; 18 of the newest 32 entries end that way (haptics "nobody has felt it on a phone", town sound "nobody has heard it").
- [F] The owner's last verdict on feel is 1 Dec "not fun yet" and 4 Dec "worlds boring, farm neglected". Since then about 60 batches shipped, checked headless at 412 px only.
- [F] The room every player sees first is the heaviest: tavern 221-286 draw calls, 184-197k triangles (FIXLIST TESTER 7 DEC L5); Grand Hotel entrance about 240k / 230 calls (ROADMAP GH-NEXT). The land's own budget is 90k / 120. Never measured on the S24. Now remote players get added on top in the hotel.
- [I] Risk: we keep polishing by screenshot while the real problem may be frame rate or thumb feel.

B. BREADTH BEATS DEPTH, and a first-timer gets all of it at once.
- [F] About 11 places (square, tavern + kitchen, cellar, own room, Grand Hotel, farm, land, lake, crypt, mine; carnival off). Farm and land are two places for one idea; the lake is a third.
- [F] 52 ENABLED flags in shared/src, 21 false. Built but invisible to every real player: the whole land life layer (5 flags, shared/src/config/realmLife.ts), surveyor, trophies, watering / quality / giant / farm orders, dodge enemies, carnival.
- [F] The guide has 21 steps (shared/data/guide.json): zoom, walk, hold-walk, register, pour, serve, coins, barrel, collect, load, cellar, stove, farm, plant, harvest, build, wall, dungeon, mine, lake, fish. It is a tour of systems. It mentions the square once (seed stall), never the land, never another player.
- [F] Day 2-7 (RESEARCH-RETURN section 3): every return hook sits at the bar; the land is the same every day; the crypt had nothing new after day 3 (Today's Crypt and the seam were built 7 Dec, both unseen in play).

C. ONLINE IS PRESENCE WITHOUT A REASON.
- [F] To be seen you need: Menu > Go online > account (username, password, 13+) > house rules > public name (client/src/three/online/onlineTile3d.ts). A new player who does not open the Menu plays solo for ever. Guests are off (GUEST_ACCOUNTS_ENABLED false).
- [F] A stranger who does go online gets a toast: "Online: nobody else here yet" (onlineTile3d.ts:200). With a handful of players that is the normal case.
- [F] You cannot tap another avatar (ROADMAP ON-LIVE "OPEN: tap an avatar"); Mute / Report is a list on a Menu card. A room visit needs the exact name typed. Chat shows only while the server has PB_CHAT (default off). No two-phone run has happened.
- [I] The best place we have (the tavern) is not shared, and the shared places have nothing two people can do together except stand and emote.

## 2. The first 10 minutes, as they should feel

- 0:00-0:30 Doll maker, name, straight onto the square by the arch. The fountain, the castle gate, people walking (NPCs, and real players shown without any sign-up, see question 4). One line: "Your tavern is up the street."
- 0:30-3:00 Your tavern. A guest is already at the door. Tap guest, hold the tap, carry the mug, coins fly. Three guests, no panel opened yet. This loop is the hook; nothing else may interrupt it.
- 3:00-5:00 The tap runs dry. Brew at the barrel, load the tap. The first "I run this place" moment. Guide stops teaching here.
- 5:00-7:00 The welcome letter: one gift you PLACE (a banner). First build action is a present, not a lesson.
- 7:00-9:00 Back on the square with 60 coins. One stall, one buy. A real player walks past; tap them: their card with the doll in its clothes, name, rank, 3 achievements, Wave, Visit room. The game offers: "Pick a name so others can see you" (30 seconds, here, not in a Menu).
- 9:00-10:00 The square board: "Today: bat roost in the crypt. The lake stirs: 62 of 100 fish. 3 doors open in the Grand Hotel." You leave with one plan for tomorrow and one person you waved at.
- The stranger arriving online: sees the newcomer's doll and name plate, taps, waves, the newcomer's tavern front on the square shows OPEN with their name. If the door is open they walk into the room. Never an empty square: NPC townsfolk fill it, and the board says how many players are around.
- Not in the first 10 minutes: farm, land, lake, crypt, mine, cellar, stove, claw, commissions, skills, Book. Each shows up as ONE new thing per session, when you first walk in.

## 3. Ranked next jobs (max 10)

OWNER 8 Dec ("all good ideas"), the three pillars the ranking is built on:
P1 FEWER THINGS, MORE FUN: the tavern and the town square very good; the rest discovered step by step (hidden or staged, nothing deleted).
P2 A REASON TO BE TOGETHER: fish together for a big catch; admire a room or tavern and leave a small gift (money and safety rules stay).
P3 SHOWING OFF, BROUGHT FORWARD: tap a player = their card with clothes and achievements (this overrides the 7 Dec "later" on F8).

| # | Job | Pillar | Size | Files | Lane |
|---|---|---|---|---|---|
| 1 | REAL-PHONE TRUTH PASS. Owner 15 min on the S24 with an 8-point sheet (fps in tavern / square / hotel, pour feel, haptics, sound, online with a second device). The one tester does the same two-device run in two browsers. The rest of this list is re-ranked by it. | all | S | docs/team sheet, e2e/online | tester |
| 2 | STAGED DISCOVERY (hide, delete nothing). One pure rule `unlocked(state)` decides which Menu tiles, Travel rows, HUD buttons and panels tabs show. Day 1 = tavern + square only. Each other thing arrives as ONE "new: ..." card at its trigger (renown rank, level, first walk-in): farm, land, lake, crypt, mine, cellar, claw, Bard's Beat, commissions, cravings, bench, showcase, skills, Book rewards. Old saves keep everything they already used. | P1 | M | new shared/src/staging.ts + test, client/src/three/core/hud.ts, gameMenu3d.ts, game/travel*, progress3d | B |
| 3 | GUIDE CUT TO THE HOOK (F9b pulled forward, same batch as 2). 21 steps -> 7: walk, pour, serve, brew, load, place your gift, the square. The other 14 become the "first time here" cards of job 2. CLAUDE.md rule 14 TUTORIAL applies. | P1 | M | shared/data/guide.json, shared/src/guide*, client three/core/guideCard3d | B, after 2 |
| 4 | PLAYER CARD ON TAP (F8). Tap an avatar on the square, in the hotel or a room: a corner card with the doll turning in its clothes (worn pieces named in their rank colour), public name, renown rank title, 3 pinned achievements (Book %, deepest crypt / mine, best catch, Today's Crypt clears), Wave, Visit room, Gift, Mute, Report. Server sends only a small public profile built from the stored cloud save; no free-text bio in v1 (safety). | P3 | M | server/src/ws (profile message), shared/src/net/profile.ts + test, client three/online/remoteAvatars3d + new playerCard3d, people/ | A |
| 5 | TAVERN AND SQUARE VERY GOOD, part 1 = they run well. Tavern 221-286 calls / 184-197k tris -> target 110 / 90k; hotel entrance 240k -> 110k with 12 remote dolls in (merge static furniture, far figures, wall-piece LOD). Then the "one table" density note from RESEARCH-FIVE-GAMES: fuller start room, light pools. | P1 | M | client/src/three/tavern, hotel, people/farFigure3d, core/stage | E |
| 6 | ADMIRE AND GIFT. Open-doors board in the hotel lobby and on the square (rooms open now, people inside, tap = walk in; no more typing a name). In a room a visitor gives ONE star a day and may leave ONE small gift from the own bag (a common thing: a flower, a dish, a block; never gems or gold, 1 per host per day, host can switch gifts off; lands in a gift basket by the door, ledger reason 'gift'). Away card: "3 visitors, 2 stars, 1 gift". Needs the server to own that one item move: scope it as the first slice of S4 pouch. Own TAVERN visits: the room view first (read-only, like the suite), the live tavern stays not online. | P2 | M-L | server/src/ws/roomSpace.ts + DB table, shared/src/net/gift.ts + ledger, client online/visitPanel3d, hotel/, awaySummary.ts | A, after 4 |
| 7 | THE BIG CATCH (FG4 "the lake stirs"). Every fish anyone lands today fills ONE shared meter on the square board; when full, the Old One rises for 10 minutes: everyone at the water reels together (each player's reel adds to one bar), all who took part get the same keepsake item + a line on their card. Solo fallback: NPC anglers fill slowly, so it also fires on a quiet day. No gems, no gold, nothing lost by missing it. Where: the town park pond if L2e is yes (walkable from the square, shared), else the fountain canal. | P2 | L (solo meter S first, shared event M) | shared/src/fishing.ts + new bigCatch.ts + test, server ws space event, client three/lakeside or square | C, after 8 |
| 8 | ONLINE WITHOUT A MENU. The name offer comes ON the square on the first return from the tavern; players without an account already SEE others (read-only, no name, no chat, invisible themselves: question 4). The "nobody else here yet" toast goes; a players-around count sits on the board. Chat on after the two-device run. | P2 | M | client three/online/onlineTile3d, liveSocket, server ws/space.ts (read-only join) | A, with 4 |
| 9 | THE SQUARE BOARD + LAND LIFE ON. One board by the fountain = everyone's today: crypt twist, seam, craving, open doors, catch meter (RT6, RT7 rumour lines). And SO2: fix SO1-1 + SO1-2 (white Midwinter sheet, BEFORE 15 Dec), flip the 5 land-life flags, so the land is worth discovering when job 2 reveals it. | P1 | S + S | shared/src/awaySummary.ts, tripLine.ts, npcLines.json, client three/square; realm3d.ts, config/realmLife.ts | C |
| 10 | CLOTHES WORTH SHOWING (EI-A1, narrowed). ONE outfit set of 6-8 pieces with the rank outline rule, judged ON the player card and in the square, before any new slot. WT1 water (fountain + canal first: it is the square) is the second art job. | P3 | M-L | client/src/three/people/blocky, shared/data/clothing.json, art sheets | D |

Parallel now (6 workers, no file overlap): 1 tester; 2 then 3 (B); 4 with 8 (A, one coder, then 6); 5 (E); 9 (C, then 7); 10 (D).
Order of proof: after 1, the owner should feel P1 (jobs 2, 3, 5, 9) within a week; P3 (4, 10) and the gift half of P2 (6) in week two; the big catch (7) closes it.

HIDE / STAGE (job 2; code stays): every place except tavern + square on day 1; claw, Bard's Beat, commissions, cravings, bench tab, showcase, skill tree, Book rewards until their trigger.
MERGE: farm into the land (W5) and lake into the town park (L2e, weekly pick 1): start after job 9, it also gives job 7 its shared water. Online card + Account + Visit-by-name fold into the player card and the open-doors board. Away card + trip line + today lines = the square board text.
FREEZE for these two weeks (flags stay off, no work): carnival, watering / quality / giant / farm orders, trophies as a separate system (their best lines feed the player card instead), surveyor, lantern glass, gold furniture, event frame + Lantern Hearts, trade worlds, co-op runs, Play Store, new minigames, new research. LB1 legendary blocks, GH-NEXT, crypt floor moods (RT4) and two wired monsters (3.2b) are next in line when a slot frees.

## 4. Questions for the owner (Dutch, recommendation first)

1. Een cadeautje achterlaten in iemands kamer: mag dat een ECHT ding uit je eigen tas zijn (alleen gewone dingen: bloem, gerecht, blok; nooit munten of goud; 1 per dag per speler; de gastheer kan het uitzetten)? Dan moet de server dat ene ding bewaken. Aanrader: JA. Anders wordt het alleen een ster en een kaartje.
2. Samen vissen voor de grote vangst: aan de vijver in het park naast het plein (dan verhuist het meer daarheen, weekkeuze 1), en iedereen die meedeed krijgt hetzelfde aandenken, geen munten. Aanrader: JA, park + aandenken.
3. Het spelerskaartje: poppetje met kleren, naam, rang en 3 prestaties die je zelf vastpint. Nog GEEN vrij tekstje (bio), omdat ik dat eerst veilig moet kunnen controleren. Aanrader: JA, bio later.
4. Mag een nieuwe speler ZONDER account de anderen op het plein al zien lopen (alleen kijken: geen naam, geen chat, zelf onzichtbaar)? Dan leeft het plein meteen en maakt hij sneller een naam. Aanrader: JA.
5. Wil je deze week 15 minuten op je S24 spelen met een lijstje van 8 punten, liefst met een tweede telefoon erbij op het plein? Bijna niets van de laatste week is op een echte telefoon gezien; dat kwartier bepaalt de volgorde hierna. Aanrader: JA.

Assumed from "all good ideas" (no question): day 1 shows only tavern + square, the guide goes from 21 to 7 steps, nothing is deleted, and two weeks without new systems beyond the three pillars.
Already waiting in team/OWNER-WEEKLY-PICKS.md week 49 (not repeated): park (L2e), legendary blocks, shard numbers, welcome letter, stained glass.
