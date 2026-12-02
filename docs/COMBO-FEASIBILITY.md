# COMBO FEASIBILITY: make the five games into THE game, what can and what cannot (2 Dec 2026)

Owner (2 Dec, Dutch): "make all 5 games into THE game and see what can and what cannot."
Built from docs/COMBO-COVERAGE.md (1 Dec), PLAN-BUILD-ORDER, PLAN-WAVE-C, the RESEARCH-* and RESEARCH-DEEP-* studies, RESEARCH-GAP-*, CLAUDE.md, and a check of the code on 2 Dec. Patterns only, original names and art. No build starts from this file: it is a decision aid.

Verdict words:
- HAVE = built (file named). CAN = buildable solo in the current stack (size S under a day, M a few days, L a week+; wave id). LATER = needs the server, online play or art that is not there yet. CANNOT = breaks a fixed rule (CLAUDE.md 13, money rule). NOT WANTED = possible, but it fights the cosy tavern.
- Games: TR Travellers Rest, GT Growtopia, PW Pixel Worlds, CC Cubic Castles, HB Habbo.

## 0. THE ROADMAP IS OUT OF DATE (verified in code, 2 Dec)
Built but still shown as open in some lists. Tick them in PLAN-BUILD-ORDER / ROADMAP:
- C2 emotes in 3D: client/src/three/game/emotes3d.ts (+ model, test) exists. Phrase wheel and guest cheer: check before closing.
- D-TR9 Lantern Eye (needs view): client/src/three/tavern/lanternEye.ts, lanternEye3d.ts.
- DH1 room themes: shared/src/roomThemes.ts (+ test), appeal.ts uses it. (Already ticked [x].)
- 2.4 welcome-back card: client/src/three/game/welcomeBack3d.ts.
- F2 mug tower and barrel bowling: three/tavern/mugTower.ts, barrelBowling.ts. F1 tavern claw (skill only, free tries, no chance): shared/src/claw.ts + three/tavern/claw3d.ts.
- Still NOT built (grep found nothing): inspect / Lantern Glass, toy blocks, weather, cogworks, badges, seasons, staff, mannequin, parkour, jump.

## 1. PER GAME

### 1.1 Travellers Rest (the tavern is the heart). Verdict: the TAVERN half is HAVE; the gap is tavern LIFE.
| Signature feature | Verdict |
|---|---|
| Pour, serve, guests wait | HAVE: shared/src/pour.ts, tray.ts, taps.ts, guests.ts |
| Brewing, ageing, cellar | HAVE: brewing.ts, casks.ts, cellar.ts (vintage, reserve) |
| Cooking and a menu you set | HAVE: cooking.ts, menuEdit.ts, stash.ts |
| Decor, comfort, copies count less | HAVE: appeal.ts, seatComfort.ts, houseBonus.ts |
| Reputation ranks and gifts | HAVE: renown.ts + renown.json |
| Recipe slots, menu variety | HAVE: slotRecipes.ts, houseBonus.ts |
| Orders and trends | HAVE: commissions.ts, cravings.ts |
| Busy-evening rush | HAVE: tavernNight.ts |
| See what needs you | HAVE: lanternEye.ts (D-TR9), serviceTags3d.ts |
| Skill mini-games at the bar | HAVE: claw.ts, mugTower.ts, barrelBowling.ts, pastimes.ts |
| Waiting bench / door line | CAN: S-M, D-TR1 |
| House cheer mood gauge | CAN: S-M, D-TR2 |
| Wipe-down, dusk light, wicks | CAN: S / M, D-TR4, D-TR3 |
| Booth seat (4 seats) | CAN: M + 1 model, D-TR13 |
| Aisle check in build mode | CAN: S-M, D-TR14 |
| Loud singer, notable guest | CAN: S-M, C6 |
| House signature dish, recipe pages | CAN: S-M / M, D-TR6, D-TR5 (SAVE bump) |
| Press, mill, smokehouse chains | CAN: M, C4 (balance gate, owner numbers) |
| Tavern calendar wall, seasons lite | CAN: S-M / M, D-TR7, D-TR8 |
| Hired hands that fetch | CAN: M-L, C10 + D-TR10 (balance gate, owner numbers) |
| Hearth night, weather vane | CAN: S-M, C11 (owner: the cap) |
| Guest rooms to rent, haggling | CAN but late: L, no id (after renown is felt) |
| Friend carrying trays | LATER: D-TR17 (server, after O4) |
| Staff wages that punish, cleaning chores, temperature penalties | NOT WANTED: punishing timers fight the cosy loop |

### 1.2 Growtopia (seeds, splicing, showing off). Verdict: the FARM/PUNCH half is HAVE; showing off and trading are LATER.
| Signature feature | Verdict |
|---|---|
| Plant, punch, items pop out | HAVE: farm.ts, roomDrops.ts |
| Splicing | HAVE: splice.ts, spliceRule.ts, spliceAsk.ts |
| Seeds multiply | HAVE: basic seed ratio 1.1 |
| Dropping items | HAVE solo: Drop button |
| Clothes and a look | HAVE: clothing.json, hats.ts, three/charMaker |
| Quests, dailies, festivals | HAVE: quests.json, 4 festivals |
| Recipe book that fills itself | PARTLY: Book exists; splice silhouettes = CAN M, GT1 (SAVE bump) |
| Wrench / inspect | CAN: S, C1 Lantern Glass (card data exists: ui/itemCard.ts) |
| Consumables, confetti, poppers | CAN: S, GT11 / C-runners-up |
| Planter box, compost, tier times | CAN: M / M / S, GT10, GT3, GT2 (owner Q on 2, 3) |
| Perfect stir at the stove | CAN: M, GT4 |
| Own-world waystones, window views | CAN: M / S-M, GT5, GT6 |
| Weather machine | CAN: S-M, C11 (mood only) |
| Parkour worlds | CAN: M, needs a jump (DC11 first), DC4/EE4/FPW8 |
| Own world with a lock, access keys | LATER: server, 5.1, GT12, DC13 |
| Vending machines and stalls | LATER: server, after items are server-owned |
| Live trading, drop parties | LATER: server, 5.4 (handshake table, GT13 receipts) |
| Featured worlds, tavern of the day | LATER: server, GT16 |
| Paid gems, daily-streak pressure | CANNOT (money rule, CLAUDE.md 13) |
| Casino / slot / wheel worlds, sealed random "lock" gambling | CANNOT (no gambling, no paid chance) |
| World-lock currency traded for real money | CANNOT (no real-money purchases) |

### 1.3 Pixel Worlds (every activity pays, runs with a goal)
| Signature feature | Verdict |
|---|---|
| Mining with a tool and depth | HAVE: shared/src/dungeon/mineGen.ts, three/mine |
| Dungeon with a boss | HAVE round 1 (DUNGEON_ROUND 1); round 2 = CAN M, 3.2 |
| Fishing as a skill | HAVE: fishing.ts, fish records |
| Farming, crafting, forge | HAVE: farm.ts, crafting.ts, forge.ts |
| Skill tree with perks | HAVE: skills.ts (92 nodes) |
| Collectibles, Book | HAVE: book.ts |
| Gems and small pops | HAVE: gems.ts, drop glow and chime |
| Pet that follows | PARTLY: pet.ts, petWorld.ts (cat, art missing) |
| Mood parity (all loops pay alike) | CAN: S, a balance TEST only; in NO build plan (see 3 below) |
| Trip trinkets, crypt seals, ember tinker | CAN: S-M each, PW1, PW2, PW3 (after 3.1 / 3.2) |
| Bait from the kitchen, rival anglers week | CAN: M / S-M, PW5, PW6 |
| Field notes and exit card | CAN: S-M, PW10 |
| Pet outings | CAN: M after cat art, PW7 (owner Q2) |
| Trade badges and roles | CAN: S-M, C12 / DH4 / EON8 (merge) |
| Factions, guilds, featured worlds | LATER: server, DH10 house clubs last |
| Sealed stones with listed outcomes | CAN with care: S-M, PW9 (owner Q3: outcomes shown, fixed fee, no chance bought) |
| PvP, battles, wagers | NOT WANTED (wager risk, not our loop) |

### 1.4 Cubic Castles (your own block realm, blocks that DO things)
| Signature feature | Verdict |
|---|---|
| Place blocks anywhere | PARTLY: rooms, stack max 3 (BLOCK_STACK_MAX); free realm = CAN L, B1-B3 (owner decided yes) |
| Stairs and ledges | HAVE: stairs.ts, three/blocks/stairGeo.ts |
| Crafting at a station | HAVE: crafting.ts, recipes.json |
| Blocks pop out when broken | HAVE: roomDrops.ts |
| Warp doors between rooms | HAVE: innDoors.ts, three/room/doors3d.ts |
| Jump and airborne build | CAN: S-M, DC11 with B3 (first) |
| Toy blocks: bumper, song, bell | CAN: M, C3 (Q28, never dice) |
| Spring pad, glaze, hopstones | CAN: S-M / M, DC3, DC6 (after jump) |
| Cut-away camera | CAN: M, 4.1 + B4 fade (occlusion.ts exists in the working tree, unfinished) |
| Realm moods, sky views | CAN: S-M, DC1 (merge GT6, C11) |
| Land by renown | CAN: S, DC5 (owner Q1) |
| Surveyor tasks, lantern hunt | CAN: S-M, DC2, DC15 |
| Waymark parkour lane | CAN: M, DC4 (owner Q2) |
| Mounts, vehicles | NOT WANTED (a mount breaks the block-by-block walk, needs art) |
| Featured realms, tour stamps | LATER: server, DC10, DC14 |
| Passphrase door | LATER: server, DC9 |
| Cubits sold for money, VIP passes | CANNOT |

### 1.5 Habbo (rooms with a use, safe trading, being seen)
| Signature feature | Verdict |
|---|---|
| Your room, 119 furniture, build mode | HAVE: three/build, placing.ts |
| Emotes | HAVE: emotes3d.ts (C2); phrase wheel = CAN S |
| Guests talk | HAVE: npcTalk.ts, npcLines.json |
| Room themes | HAVE: roomThemes.ts (DH1) |
| Darts, dice, bowling (no money) | HAVE: pastimes.ts, barrelBowling.ts |
| Rare furniture by rank | HAVE: renown gifts, rarityView.ts |
| Build helpers (align, list, lift) | CAN: M, DH2 |
| Cogworks (wired furni) | CAN: M + M, C9 / DH3 / H7 / PW16 (merge) |
| Badges and shelf | CAN: S-M, DH4 after C12 |
| Room purpose (cafe, gallery, hall) | CAN: M, HB 11 (house purpose) |
| Postcard (photo) | CAN: S, C7 (file only, no upload, no chat, no other names) |
| Hosted evening (NPC guests) | CAN: M, DH5 (owner Q2) |
| Staff jobs and uniforms | CAN: M, DH6 after C10 |
| Trade window that cannot scam | LATER: server, 5.4 |
| Visits with a doorman, ratings, featured rooms | LATER: server, DH7, DH8 |
| Player-hosted events | LATER: server, DH9 (no-chance rule) |
| Free-text chat, private messages, friend requests | LATER (free chat, server + moderation) / private messages and friend requests NOT WANTED in v1 (CLAUDE.md 13) |
| Credits bought with money, limited-run rares | CANNOT |
| Pet care meters (hunger, sleep) | NOT WANTED |

## 2. THE SPINE: 10 features that make five games ONE game
Everything else hangs on these. Order is by dependency, not by size.
1. TAVERN LOOP (HAVE): pour, cook, serve, renown, night. TR, and the hub every other game feeds.
2. BLOCKS + SEEDS + SPLICING + DROPS (HAVE): GT farm and punch, CC pop-out. The material source of the tavern.
3. SKILL TREE + BOOK + QUESTS (HAVE): PW perks and collecting; the one progression line.
4. ONE ECONOMY (HAVE): gems everyday, gold rare; ledger applyChange for every change; later all items tradeable.
5. DIG MINE + CRYPT + LAKE as trips (HAVE; crypt round 2 and cave floors CAN): PW "every activity pays", all returning with goods for the menu.
6. LANTERN GLASS + LANTERN EYE (EYE HAVE; GLASS CAN, C1): one way to read the world, taken from GT wrench and TR vision.
7. THE BLOCK REALM (CAN, L: B1-B3 + jump DC11): CC free building on your own land, with the waystone as the way home.
8. TOY BLOCKS + COGWORKS LITE (CAN, C3 then C9): CC bumper and HB wired furni as ONE small linked-piece system; tricks for the tavern and parlour.
9. SHOW-OFF LAYER (CAN solo: showcase C5, badges C12, postcard C7, themes HAVE): HB and GT showing off without a server.
10. THE SERVER (LATER, wave 5: realm access, trade handshake, visits, clubs): everything social waits for item ownership on the server (5.1, 5.4) and the protections first.

## 3. CONFLICTS BETWEEN THE GAMES AND WHICH PATTERN WINS
| Conflict | Winner | Why |
|---|---|---|
| GT/CC "free world, anything anywhere" vs TR "a tavern with a fixed shape" | Both, split by place: tavern fixed (CLAUDE.md 5), realm free and separate | Owner fixed the tavern shape; blocks go in the realm. |
| GT/HB "everything tradeable for profit" vs "no real-money" | Player trade yes (server only); money never buys gems or packs | Owner 30 Nov + CLAUDE.md 13. |
| PW "level gates on items" vs CC/GT "any item for any player" | No item level gates (skills gate recipes and tools only) | Matches "all items tradeable". |
| PW PvP and wagers vs the cosy tavern | None; dungeon is player vs monsters | NOT WANTED. |
| HB free chat vs safety for 13+ | Preset phrases first, free chat only on the server with a filter | CLAUDE.md 13. |
| TR "hired staff do the work" vs "serving is the fun" | Hands fetch and refill only, never pour or hand over | Keeps the best moment with the player. |
| GT hard timers and gambling lures vs our "no streaks, no expiry" | Our rules win; consumables are crafted, cosmetic | CLAUDE.md 13. |
| CC mounts/vehicles vs block walk and nav | Dropped | Needs new movement + art, little fun here. |
| Habbo "rare = limited" vs "all items tradeable" | Rarity by rank and drops, never by a sold limit | No real-money rare market. |
| Many small power perks (PW) vs 38-point cap on the tree | Perks as stations and cosmetics (C8), not points | Keeps the tree capped. |
Not in any plan and needed: MOOD PARITY GATE. The crypt, mine, lake, farm and tavern should pay about the same gems per hour of play, so no loop is "the only right one". Add one balance.ts test (GP 12): a mixed hour per loop within a band. Size S. Must be done before block-realm income exists.

## 4. TOP 25 CAN, RANKED BY FUN PER EFFORT (tavern first)
"Planned as" = already in PLAN-BUILD-ORDER. Merge duplicates (see section 5).
| # | CAN | Size | Planned as |
|---|---|---|---|
| 1 | Lantern Glass inspect | S | already planned as C1 |
| 2 | Waiting bench + door line | S-M | already planned as D-TR1 |
| 3 | Toy blocks (song, cushion, bell, lantern) | M | already planned as C3 / 3.17 |
| 4 | Parkour lane (waymark, best time) | M | already planned as DC4 (= FPW8, EE4, K4) |
| 5 | Emote phrase wheel + guest cheer | S | already planned as C2 (finish) |
| 6 | Mood parity gate (balance test) | S | NOT PLANNED |
| 7 | Loud singer + notable guest | S-M | already planned as C6 |
| 8 | Tavern postcard | S | already planned as C7 |
| 9 | House cheer gauge | S-M | already planned as D-TR2 |
| 10 | Showcase pieces (mannequin, curio, plaque) | S-M | already planned as C5 / D-TR12 |
| 11 | Seed notebook (splice ledger) | M | already planned as GT1 |
| 12 | Press and mill | M | already planned as C4 (owner numbers) |
| 13 | Dusk light + wicks | M | already planned as D-TR3 |
| 14 | Booth seat | M | already planned as D-TR13 |
| 15 | Jump + airborne build | S-M | already planned as DC11 (before B3 content) |
| 16 | Build helpers (align, list, lift) | M | already planned as DH2 |
| 17 | Trade badges + badge shelf | S-M | already planned as C12 + DH4 (= EON8) |
| 18 | Cogworks lite | M | already planned as C9 (= DH3, H7, PW16) |
| 19 | Weather vane + hearth night | S-M | already planned as C11 |
| 20 | Realm moods + window views | S-M | already planned as DC1 (= GT6, C11) |
| 21 | Waystone (own rooms only) | M | already planned as GT5 (= PW8, DC6) |
| 22 | Level-up pick 1 of 3 | M | already planned as C8 / D-TR5 |
| 23 | Perfect stir at the stove | M | already planned as GT4 |
| 24 | Hired hands that fetch | M-L | already planned as C10 (= D-TR10, DH6) |
| 25 | Planter box 3 x 3 | M | already planned as GT10 |
Not ranked but small and good: lantern hunt DC15, festival popper GT11, tavern sink audit D-TR18, ledger conservation audit GT7 (required before 5.4).

## 5. DUPLICATES TO MERGE (one build each)
- Waystones: GT5 = PW8 = DC6 (hopstones). One block, one link UI.
- Cogworks: C9 = DH3 = H7 = PW16. One system, built after C3.
- Badges: C12 = DH4 = EON8. One derived badge shelf, never buyable.
- Sky and window views: DC1 = GT6 = C11. One mood/view table.
- Hired hands: C10 = D-TR10 = DH6. One staff system, fetch-only, balance gate.
- Parkour: DC4 = FPW8 = EE4 = K4. One lane kit, after the jump.
- Level picks: C8 = D-TR5 recipe pages (decide together, one SAVE bump).

## 6. WHAT NEEDS THE SERVER (LATER) AND WHAT NEVER
LATER, all after items are server-owned and moderation exists (5.1, 5.4): live trading, access keys, free chat, clubs and factions, vending stalls, drop parties, featured realms and ratings, hosted events, visits with a doorman, passphrase doors.
CANNOT (fixed rules): paid currency or real-money gems and packs, passes or VIP, sold speed-ups, crates and any paid chance, casinos and slot worlds, prize machines that pay for chance, sealed random stones with unlisted outcomes (listed-outcome stones PW9 need an owner yes), streaks and expiry.
NOT WANTED: pet care meters, cleaning and temperature penalties, PvP, item level gates, private messages and friend requests (v1), mounts.

## 7. OWNER QUESTIONS (max 10, recommended answer first)
1. Mogen alle 5 games een mix zijn, met de taverne als hart? / Is the tavern the hub every feature must feed? Recommended: YES (already the manager rule).
2. Vrij blokkenrijk (realm) naast de vaste taverne? / A free block realm next to the fixed tavern? Recommended: YES, as decided (B1-B3); tavern shape stays fixed.
3. Mood-pariteit: alle bezigheden betalen ongeveer evenveel per uur? / Mood parity gate, all loops pay alike per hour? Recommended: YES, one balance test now.
4. Springen toevoegen (nodig voor parkour en bouwen in de lucht)? / Add a real jump (DC11)? Recommended: YES, with B3, coyote 100 ms.
5. Wanneer de server? / When does the server (wave 5) start? Recommended: after the realm and toy blocks are solo-playable; trade and visits only then.
6. Personeel dat alleen haalt en bijvult, niet schenkt? / Hired hands fetch only, never pour? Recommended: YES, fetch-only, paid per task in gems, balance gate first.
7. Level-up keuze 1 uit 3 (stations, recepten, cosmetica) in plaats van extra boompunten? / Level-up pick 1 of 3 instead of extra tree points? Recommended: YES (keeps the 38-point cap).
8. Seizoenen en weer alleen als sfeer, nooit verlopend? / Seasons and weather as mood only, nothing expires? Recommended: YES.
9. Geen PvP, geen mounts, geen huisdier-verzorgingsmeters? / No PvP, mounts or pet care meters? Recommended: YES, drop them for good.
10. Landgrootte via renown plus een gem-prijs (DC5)? / Realm land grows by renown rank plus a gem fee? Recommended: YES, numbers from the B5 proposal.

## 8. WHAT CAN AND WHAT CANNOT, IN ONE PARAGRAPH
Can: almost everything cosy and skill-based from the five games, solo, in this stack: inspect, emotes, toy blocks, cogworks lite, parkour, showcase, badges, press and mill, a free block realm, seasons and weather as mood. Later: everything between two players (trade, visits, chat, clubs). Cannot: anything that sells chance or money for gems. Not wanted: PvP, mounts, care meters, punishments. The two things the plan lacks are the mood parity gate and one merged list (section 5).
