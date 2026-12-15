# ROADMAP (3D, one clean list; critic pass 14 Dec 2026)
Only OPEN [ ] and PART BUILT [~] work is here. Done, obsolete and merged lines are word for word in docs/ROADMAP-ARCHIVE.md (search an id there too). The frozen 2D history is in docs/ROADMAP-2D-ARCHIVE.md.
Many archived [x] lines end with a small "OPEN:" note (mostly browser or phone looks); search the archive for the id before saying something is finished.
When you finish a line, tick it [x]; the next cleanup moves it to the archive. New research: merge into an existing line, never a second list.
PC: start with docs/team/PC-HANDOVER-3DEC.md. PC research queue: docs/team/PC-RESEARCH-QUEUE.md.
Line format: [~] part built / [ ] open, id(s), what, size (S under a day, M a few days, L a week or more), layer (shared / three / art / server), Q = owner question ("Q no" = nothing blocks it). Per-item detail: docs/PLAN-BUILD-ORDER.md and the PLAN-* files.
CRITIC PASS 14 DEC (owner: "see what is nonsense and what is not; it just has to be fun"): this list follows the ranking in docs/KEUZE-14DEC.md (Dutch, short, with the why). Every line that left this file is word for word in docs/ROADMAP-ARCHIVE.md under "Cut 14 Dec (critic pass)"; a kept line that was shortened has its full old text there too. Rule for new lines: a player must enjoy it or notice it; no new boards, lists, stations or stats. Ids: "IDEAS x" = docs/IDEAS-14DEC.md, "DEPTH x" = docs/PLAN-DEPTH-14DEC.md, other ids are the old roadmap ids.

## OWNER DECIDED 14 DEC ("use everything, all choices too"; the manager's advice on every open choice of KEUZE-14DEC)
- [ ] KITCHEN = option 2 (kitchen, brewhouse and bar really apart, PLAN-DEPTH): FIRST a box mock in the live scene, shown to the owner, before anything moves. L. 15 Dec: box mock BUILT in the live tavern behind ?kitmock (=compact for option 1; dev / local hosts only), routes proven by kitchenMock.test.ts, polish from RESEARCH-KITCHEN-POLISH-15DEC; write-up + recommendation docs/PLAN-KITCHEN-15DEC.md, shots docs/art-sheets/kitchen-15dec. NEXT: owner look, then PLAN-KITCHEN-15DEC 'Order for the real build'. 15 Dec: STEP 1 BUILT (real shape + SAVE 56 + Rearrange / Keep mine, NOTES KITCHEN APART); 15 Dec: STEP 2 BUILT (art pass: three floors, low wall + gates, the pass, brewhouse vat, lanes, zone tints, west door frames, zone sound; NOTES KITCHEN APART step 2; not seen in a browser); NEXT step 3 guide / first view, then notes 5, 6, 7, 9.
- [x] CS-1 mountains + sea + beach as mock C3: built and live 14 Dec (open: wall upgrade, beach pickups). L. three.
- [ ] FIRST HOUR: the garden door leads to your land, the farm room goes into a moving crate and then away, the room-shape question leaves the start (FH-B, FH-C, FH-S below; no owner wait).
- [ ] NUMBERS: the manager picks the proposed numbers (fishing, mine, crypt, big catch) and tunes after play.
- [ ] CARNIVAL: switch on small after a tester check.
- [ ] LATER: look-only visits to other players' taverns (changes fixed rule 3; server).
- Still only the owner: a contact e-mail; 15 minutes of play on an own phone.

## 1. BUGS AND THE FIRST HOUR (always before anything below)
- [x] T14-1 a walk that only crosses the door mat no longer leaves the tavern (14 Dec, commit b7f75d55; FIXLIST tick + live check open).
- [x] T14-2 THE TAVERN NEVER RUNS DRY WITHOUT A POINTER: when nothing can be served, ONE line + Try next says where turnips come from (your land / the Seed Barrow) and that place is open by then. S. shared+three. Q no. (14 Dec supplyGoal + toasts; 15 Dec gate test 'land open by then'; NOTES TESTER 14 DEC FIXES; browser check open)
- [x] T14-3 the "NEW: Your land" card never names a button that is not there yet; never pops during the cook step. S. three. Q no. (14 Dec staging3d.ts waitsForWorlds: Worlds stays hidden through cook, hudReveal.ts; browser check open)
- [x] T14-4 the off-screen guide hand never sits over the right button column. S. three. Q no. (14 Dec guidePointer.ts edgeSpot avoid boxes; browser check open)
- [x] FH-B LAND CHAPTER (PLAN-FIRST-HOUR-13DEC slices B1-B3): the garden door opens your land for everyone, the guide fills the brew wait there (plant turnips, punch a block, harvest), e2e walk to minute 30 at both phone sizes; one main goal for the hour (IDEAS U16). M-L. shared+three. Q owner: plan questions 1, 2, 5 (yes 14 Dec). (15 Dec coder: B1-B3 built, NOTES FH-B LAND CHAPTER; OPEN: run e2e/_fhb_minute30.mjs in a browser, hotbar seed glow hook, U16 one main goal not built)
- [ ] FH-C FARM ROOM RETIREMENT (same plan, C1-C4; = W5 farm on the land, W11 cleanup, W-P): wording, moving crate, SAVE 56 "Moving day", cleanup one version later. L. shared+three+server first. Owner yes 14 Dec.
- [ ] FH-S FIRST HOUR SMALL: the room shape question leaves the start flow (LF12 part, owner: changes a section 8 rule); F5-10 old-hand start ("skip the guide, open what I had"); IDEAS U15 the cat walks to the thing you must tap after 20 s; EUI12 every empty list says in one line how to fill it; P4 one travel sheet (Town / Places / Rooms); L9 (b) start-up flow to the one look; NEXT-15 item 2 leftover (guide card over tall dialog titles at 360). S each. three. Q no (LF12: owner).
- [x] F12 INVENTORY GONE AFTER TAB SWITCH (owner 4 Dec): reproduce on live, then fix + test. S. three. Q no.
- [x] P8 the guide hand in build mode lands on the Pieces chip: hide it or keep it on its target. S. ui. Q no.
- [x] HI3 NO ICON OVER TEXT: icon + text rows as flex rows, one toast lane (max 2), Playwright overlap check at 360 and 412. S. ui+e2e. Q no.
- Open bugs live in docs/FIXLIST.md (never cut here): newest TESTER 14 DEC T14-5..T14-8, then the older [ ] lines.

## 2. DEPTH WAVE (owner 14 Dec: "The core is enough for now; every day broaden and improve what exists"; fishing, mine, crypt are boring. A few per day, in this order; the owner may move any id up. All numbers PROPOSALS.)
### Day batches (order = the ranking in KEUZE-14DEC)
- [x] D0 (14 Dec) fishing line runs from the rod tip to the bobber; URL test words off on public hosts. (live 14 Dec)
- [x] D1 FISHING: hot spots that move + perfect strike (DEPTH F1, F2). BUILT and live 14 Dec (NOTES F1 + F2 FISHING DEPTH). Left: the spot must be SEEN on the water (jumping fish, ripples), no text. S. three.
- [x] D2 CRYPT LIFE: sleeping bats, the skeleton that loses its head, things to smash, landmark gift (IDEAS M2, M10; DEPTH C3). BUILT and live 14 Dec (NOTES D2 CRYPT LIFE). Left: D2-ART below. S.
- [x] D4 MINE: pick rhythm, geode / gas / fossil / crate in the rock, a look per depth (DEPTH M1, M2; IDEAS L1). BUILT and live 14 Dec (NOTES D4 MINE PLAY). Ore share stays 0.27 (owner 14 Dec); the timed double is for plain rock and geodes only.
- [x] D5 SMALL JOYS: feed the ducks, fountain wish, cat on a stool, drops hop before they fly, door bell (IDEAS G1, F3, A5, T12, T5). BUILT and live 14 Dec. S. No.
- [x] D2-ART BREAKABLES READ AS BREAKABLE (the planned "crypt crate art", made smaller): the crate / urn / skull pile must differ from the solid decor crate and show in the dark (tilt, crack, a faint rim), plus a good break (splinters, dust, pop). No new prop set. S. art+three. No. BUILT 15 Dec (coder, NOTES D11 CRYPT 2): lean + rattle + warm rim shell (fog off) on top of the 14 Dec ember cracks; break = pop, crate splinters, dust puff. NOT SEEN in a browser.
- [x] D3 FISHING 2: fish fight differently in the reel (IDEAS K1 = 3.10 signatures, DEPTH F3). THREE fight styles by family (heavy and slow, darting, diving), tension read from the line colour, no new meter. M. shared+three. Q: tension numbers.
- [x] D11 CRYPT 2: switch on the four built enemies with the dodge (DEPTH C1 = 3.2b NEW_MOBS + L7 DODGE_ENEMIES, both built, off) + F16 (b) the fight feels empty (enemy density, you SEE danger coming) + LF18 crypt side (lantern radius, lit wall tops, spawn fairness). S-M. shared+three. Q: enemy numbers. BUILT 15 Dec (coder, NOTES D11 CRYPT 2): NEW_MOBS + DODGE_ENEMIES ON; life runs: no enemy within 6 blocks of the spawn, empty fight rooms 33% -> 10% (moved, never added); sight 224 -> 256 px; eyes in the dark to 416 px. Enemy numbers unchanged (OWNER OPEN). LIT WALL TOPS + lantern circle + chains / sconces / cobwebs BUILT 15 Dec (artist, NOTES D11 LF18 LOOK). Left: browser look.
- [x] D6 TAVERN GUESTS (smaller): THREE new guest kinds with a visible gag (wet fisher who stands at the fire first, knight who puts his helm on the table, granny who knits) + waiting posture instead of a clock (IDEAS A15) + ONE line when a guest sees a new piece (IDEAS A2). The other three kinds only if these land. M. shared+three+art. No.
- [ ] D15 GUESTS DO THINGS AT THE TABLE (IDEAS A4: arm wrestling, a letter, a nap, a map, a tall story) + guests walk to your nicest corner, stop and point (IDEAS E9). M. three (+shared lines). No.
- [x] D7 TOY BLOCKS (smaller): door, kickable ball, campfire to sit at (DEPTH blocks 1). Dropped for now: lantern switch, sound blocks. S each. shared+three. Q: the toy list. [x] DB-3 world looks 15 Dec: real door / ball / campfire models in rooms, hinge swing, flame flicker (NOTES D7).
- [ ] D16 BLOCK SHAPES (W-B6, IT1, IT3): fence, slab, window pane, roof slope, in that order (stairs built; FENCE, SLAB, WINDOW PANE BUILT 15 Dec, NOTES D16 BLOCK SHAPES; open: roof slope, realm meshes, baked icons) + W-B4 nothing hides you behind block stacks. M each. shared+three+art. Q no.
- [x] D13 PARKOUR (built 15 Dec, NOTES D13 PARKOUR; not seen in a browser yet): one practice course by the park (IDEAS J1) + bronze / silver / gold times (J3) + edge forgiveness and a landing puff (J5) + a fall puts you at the last flag (J7) + a clearer shadow in the air (J8). M. shared+three. No.
- [x] D12 MINE 2: depth bands whose deep rock drops building blocks (marble, quartz, obsidian) + cracked walls with a vault (DEPTH M3, M4). M. shared+three+art. Q: drop rates. DONE 15 Dec (NOTES D12 MINE 2; rates PROPOSAL OWNER OPEN).
- [x] D17 CRYPT 3 (built 15 Dec, NOTES D17 CRYPT 3; numbers OWNER OPEN): Bone King in phases, his armour falls off piece by piece (DEPTH C6, IDEAS M4) + traps with a warning you dodge (DEPTH C4). M. shared+three. Q: numbers.
- [x] D9 FURNITURE THAT DOES THINGS (IDEAS E1 = D11): about 8 pieces answer a tap (cupboard, curtain, candle, clock, music box, chest lid, hearth) + lie in a bed = a short night (IDEAS D5). Lamps: on / off only (three levels dropped). M. three. No. DONE 15 Dec (NOTES D9 FURNITURE THAT DOES THINGS; 13 pieces, 10 acts, not seen in a browser).
- [x] D10 REGULARS from the mine, the lake, the crypt and the garden (IDEAS B1; their story sends you there). Regulars who know each other (B4): a few shared lines only. M. shared+art. No. DONE 15 Dec (data + rules, NOTES D10 REGULARS FROM THE PLACES); open: 4 keepsake models (artist), friendLine hook in guests.ts.
- [x] D14 FISH TO SHOW (done 15 Dec, NOTES D14 FISH TO SHOW; not seen in a browser): the aquarium shows the fish YOU caught, swimming (IDEAS K3) + hold the fish up with weight and rank (K7) + the near-record moment (K5). Size stars only on the catch card. Dropped: the wanted board. S-M. shared+three. No.
- [ ] D18 FEEL PASS: a blink of slow motion + flash on every "perfect" (IDEAS T10), dust puffs when you run and stop (T11), a tiny camera nudge at big moments (T6), every button springs the same + a short buzz (T7), plants sway as you pass and a ripe one glints (H2), a rare block breaks with its own bang per rank and a precious one lands with a short ceremony (I4, I7), the first time a new seed is spliced gets a name card and a drum roll (H12). S each. three. No.
- [x] D19 SOUND PASS (15 Dec coder: built except T1 music gaining an instrument; NOTES D19 SOUND PASS; owner listen OB-9 open): LF15 cues (buy, level up, quest done, unhappy guest, empty tap, bell; break voice per material) + EON2-EON5 leftovers (ready earcon per station, music duck + sting) + GS3 per-piece pickup clink + harvest pitch rises (IDEAS H4) + the murmur grows with the crowd (T9) + music gains an instrument as the room fills (T1). Then OB-9: the owner listens. S-M each. three (audio). Q: listen.
- [x] D20 MIDWINTER NOW (built 15 Dec, NOTES D20 MIDWINTER NOW; not seen in a browser): snowballs on the square that do nothing but fun + build a snowman (IDEAS R6). Only if it ships before 5 Jan. S. three (+server look only). No.
- [x] D8 SMALL (smaller): silhouettes in the Book instead of "???" (IDEAS P2) + emotes together (two players, same emote = a toast or high five, S1) + eight new emotes (N7) + toast with the mug in your hand (G9). DROPPED: the start-up Today card (a card more at the worst moment; its three lines go on the existing welcome-back card, RT6). S. shared+three. No.
- [x] D21 BUILD + BAG COMFORT (done 15 Dec, NOTES D21 BUILD + BAG COMFORT; the filter chips already existed, now remembered): "another one" button places the next copy beside it (IDEAS E3), a piece that does not fit slides to the nearest spot that does (E14), seeds apart in the bag + filter chips blocks / seeds / food / clothes (H15, U6; owner wish 7 Dec). S each. three. No.
- [x] D22 BUSY NIGHT SERVING (15 Dec: pitcher from renown rank 2, big tray 5 from rank 3; shared/src/pitcher.ts, NOTES D22): pitcher round, one pour serves a table of 3+ (TCH14) + bigger tray 3 -> 5 (F-TR6). S-M. shared+three. Q: numbers through simulate.
- [x] D23 CRYPT SHRINE: pick 1 of 2 boons for the run, at most 4 boons, picture cards, never gold or gems (DEPTH C2). S-M. shared+three. Built 15 Dec (shrine.ts, shrineBoons.json, crypt/shrine3d.ts; numbers OWNER OPEN; NOTES D23 CRYPT SHRINE); browser look open.
- [~] D24 SHOW OFF: EI-U1 wardrobe panel (counts, wear / take off, rank frames, set progress) with FH1 four saved outfits + TP4 trophy shelf + a title under your name (C12 part) + a mannequin with an outfit (C5 b) + AF1 rare shimmer on furniture and items. M. ui+shared+three. No. PROGRESS 15 Dec: [x] EI-U1 wardrobe panel + [x] FH1 four outfits (device only) built (NOTES D24 WARDROBE PANEL); open: title (no data), TP4, C5 b, AF1.
- [ ] D25 LITTLE SECRETS (F5-8): 10 untold touches (slide down the lobby banister, the cat hunts the plush mouse, a frog plops when tapped, the gate guards salute at a high rank ...). S each. three. No. PART 15 Dec: the frog plops (+ croak, back in 7 s) and the gate guards HAIL you by your tavern from renown rank 4 (NOTES SMALL JOYS 2); 15 Dec later: the cat hunts a floor mouse plush, a tapped lamp's lantern rocks, a tapped pigeon gets a crumb, the first seller you pass greets you once a local day (NOTES D25 LITTLE SECRETS 2); the banister slide is SKIPPED (stairs roped, upper floors by lift: no top to slide from); the fountain ripple was already in the wish; 4 open (plush in bed, hat on the mannequin, warmest rug, ducks in your pond).
- [x] D26 TAVERN MOMENTS (built 15 Dec, NOTES D26 TAVERN MOMENTS; not seen in a browser): closing = chairs on the tables and dimmed light, opening = the candles light one by one (IDEAS A12) + a tip jar on the bar you see fill up (A8, same money). S. three. No.
- [x] D27 SMALL JOYS 2: skip stones on the pond (IDEAS G2), pigeons fly up when you run through (F2), the clock tower strikes the real hour and the lanterns light one by one (F8), glowing blocks switch on at dusk (I2). S each. three. No. DONE 15 Dec but I2: G2, F2, F8 built (NOTES SMALL JOYS 2); I2 = pure fx/duskGlow.ts + test, the hook in blocks/blocks3d.ts is open (blocks owner).
- [ ] D28 SQUARE ROUND (F5-5): every 20 min a bell starts a 2-minute game in the square for whoever is there, NPCs fill empty places, looks-only stamp. M. shared+three. Q: the interval.
After these: pick again from docs/KEUZE-14DEC.md "twijfel" with the owner; do NOT refill from the cut lists.
### Content batches between the day batches (owner 13 Dec: alternate new things with improving; plan docs/PLAN-MORE-ITEMS-10DEC.md)
- [x] MI-12 NEW WATERS: 8 fish (the first midday fish, a prize per water) + 4 flotsam; weights moved inside a rank only. S-M. shared data+art. Q owner: a second legendary fish. (With D3: new fish get a fight style.) DONE 15 Dec (NOTES MI-12 + MI-14): all 8 fish `only` (land water), Northlight char built (plan recommendation, OWNER may still drop it), fight style from family. Item cards show flotsam notes and land-only hints. OPEN: icon bake (12 ids), dishes later.
- [x] MI-10 FOUR OUTFITS: Woodsman, Wandering Bard, Market Peddler, Greenfinger (12 new pieces, looks-only set bonus). M. data+art. Q no. DONE 15 Dec (NOTES MI-10): data, 4 sets, 3D pieces, tests. OPEN: icon bake (12 ids), lute strum idle, hatchet + trees deed + splice sources, EI-A3 pieces 20-24.
- [x] MI-14 BARD'S CORNER: 9 stage and music pieces, tunes as data; first step IDEAS A9: a travelling bard comes in now and then and plays two minutes. M. data+art. Q owner: applause bell source. DONE 15 Dec (NOTES MI-12 + MI-14): 9 pieces + models + 5 tunes, applause bell = workshop (plan recommendation). OPEN: icon bake (10 ids), applause cheer look (tavern hook), A9 travelling bard not built.
- [ ] BV1 BLOCK PALETTE, ONE BATCH with D16: roof (clay tile, slate, thatch), plaster + brick in dye colours, path + garden (cobble, gravel, hedge). Sources: splice + stalls, never a gem payout. M. shared+three+art. Q no.
- [ ] RL1 Each bigger update may add something rarer than before (owner 9 Dec): deeper splice steps from Hearthstar / Moonwell; never make older rare things worthless. M per update. Q look + numbers per update.
### Switch on what is built (cheap play; one tester pass each)
- [ ] GIANT CROPS on (FV9, built, off): 3 x 3 pumpkin / sunmelon, 9 punches. S. Q FV-Q4. Watering and silver / gold quality stay off (KEUZE: chore / twijfel).
- [ ] BIG CATCH on (L2e S3, built, off): everyone fills one meter and reels in the Old One together; when it lands the park claps and the ducks fly up (IDEAS G12). S. server flag. Q owner: the numbers.
- [ ] 2.21 CONTROLS BY PLACE + one-tap carry + thumbs (trials built): the owner plays and picks, then the loser is deleted. S. Q84.
### Waits for the owner
- [ ] KITCHEN / BAR apart: pick option 1, 2 or 3 (PLAN-DEPTH "Kitchen / bar"). L. OWNER. (FP2 expand your tavern follows the same choice.)
- [ ] CS-1 mountains + sea + beach: OK on mock C3 (docs/art-sheets/outer-ring-13dec), then build (= SQ7, LF17 for the square). L. OWNER
- [ ] BEACH + WASHED-UP THINGS (owner 13 Dec), after CS-1: a walkable cove where a few things wash ashore each day (driftwood, shells, bottles, an old boot, now and then a pearl); feeds the Fishers Rest recipes; no new money. M. shared+three.
- [ ] TW-NPC right after CS-1, same files: now and then a townsperson walks from the square to your tavern door and arrives inside as a guest; a passer-by looks at the sign when closed. Looks only: no change to guest rate or money. (GW-1 done.) M. three.
- [ ] L2c CARNIVAL (built, off): switch it on small (always open, the 5 booths, one tester pass) or leave it dark. OWNER. Add-ons EF1-EF7 are cut.
- [ ] VISIT A TAVERN, LOOK ONLY (IDEAS S4): changes the fixed rule "tavern not online". OWNER.

## 3. THE TAVERN LOOKS FULL (owner 10 Dec rework; plan docs/PLAN-TAVERN-LOOK-10DEC.md)
- [ ] slice 0: shots of a furnished tavern (level 1 and 3) before (the cellar was shot with its slice; furnished not recorded).
- [ ] slice 3: hearth inward, new windows, back bar, floor wear.
- [~] slice 5 doors + polish: cellar door done; suite door, sill props, hanging row variety, day pass, low-quality cuts, Midwinter check open.
- [ ] slice 6 (optional, after the owner look): the same shell for the hotel room.
- [ ] LF4 rest: eased camera while serving, quarter turn in portrait. S-M. three. Owner look (O1 kitchen floor colour too).
- [ ] F-TR5 TABLE DRESSING: candle, vase, cloth, plates on the tables, inside the comfort cap; guests push the vase aside when the food comes (IDEAS E6). S-M. shared+three+art. Q no.

## 4. ONLINE, SAFETY, PRIVACY, LEGAL, OPS (not about fun; never cut)
- [~] NEXT-15 item 3: privacy page: the contact e-mail is still missing (FIXLIST LS1). S. OWNER: a contact e-mail address.
- [~] SWITCH ON TOGETHER: server flags PB_CHAT, PB_PARK, PB_DOORS (live since 9 Dec); left: one real two-phone run. S. ops.
- [ ] AD6 SERVER-CHECKED LOOK: at join keep only worn pieces the stored cloud save's wardrobe holds (server/src/ws/profile.ts); without it anyone wears any legendary piece in the square. S. server. Q no.
- [ ] 1.10 OPS: VPS security updates + reboot (not recorded as done). S. server. Q no (a few minutes of downtime).
- [ ] 1.14 OPS STANDING CHECKLIST (incident 2 Dec, docs/OPS.md INCIDENT): before every domain renewal and once a quarter: registrar CONTACT VERIFICATION done (a failed one parks the domain), A records pocketbarrel.com / www / server = the VPS IP, cert expiry, off-box backup. S. owner+ops. Q no (owner holds the registrar login).
- [ ] P1 AUTO DEPLOY: workflow ready; owner adds secrets on the PC (PC-HANDOVER-3DEC step 1).
- [~] A2 PLAY STORE (prep done 4 Dec, nothing submitted; docs/PLAN-PLAY-STORE.md, docs/OPS.md PLAY STORE): owner account + key + 12 testers, real fingerprints, screenshots + feature graphic, nginx /.well-known. M. ops. Q owner account.
- [~] L8 GUEST-FIRST ACCOUNTS (built behind PB_GUEST_ACCOUNTS + VITE_GUEST_ACCOUNTS, both OFF; docs/PLAN-GUEST-ACCOUNTS.md, NOTES L8): left = owner answers (13+ line timing, 60 days, prompt pace), a browser + phone look, deploy server first, then the flags. M. server+three. Q: age-checkbox timing.
- [~] O5+DH7+FA11+5.2 3D READ-ONLY VISIT + VISIT LOG with one-tap undo; visitors never take or build. L. three+server. Q48. [AUDIT 9 Dec: live read-only room visit built (ON-LIVE); visit log open]
- [~] O6+EE12+H2-3+5.1 MODERATION: built = report CLI, ban, delete account, privacy page, house rules; open = sanction ladder + "why" card, a named report reader. M. server. Q97.
- [ ] FPW5 SHARP EYE PLAQUE: bug report with steps, room screenshot, build; a confirmed report pays decor, never gems. S. server+three. Q97 (where reports go).
- [~] O7+O8+H2-5 WS HUB + LOBBY + 3D lobby: built (ON-LIVE); open = new-device check. L. server+three. Q no.
- [~] SQ13 MEETING SPOTS + PRESENCE FEEL: live square + player card built; open = about 30 seats, bandstand emote notes, 'N here' on the map, no fake players. M. shared+server+three. Q SQ-Q6.
- [~] F8 PLAYER PROFILE CARD: v1 built 8 Dec; left = chosen badges, gift question, Trade (with EC7). Bio: owner said no free text in v1. S-M. server+three.
- [ ] ADMIRE A ROOM (PLAN-NEXT-8DEC job 6, second half): one star a day for a visited room, gift basket by the door, "visitors / stars" on the away card; a visitor leaves a "was here" stamp (IDEAS S2). M. server+three. Q no. (KEUZE: worth it once more players are around.)
- [ ] FA10+FB14+H2-1+H2-2+DC13+GT12+GT15+FCC4+DC9 ACCESS AND DOOR RULES: private by default, contents lock, owner room control (kick, timed ban), hide where I am, realm access card + build trail, realm keys, helper key, host tools, passphrase door. M each. server+three. Q121.
- [ ] O9+W12 LAND VISITS read-only (the land takes the old garden slot; the tavern inside stays closed). M. server+three. Q105.
- [ ] 5.3 NO-CHANCE PRIZE RULE in CLAUDE.md 13 (FB15) before any player-hosted event. S. doc. Q47.
- [ ] 5.6 DROP PARTY in your own land, legendary broadcast (same room), weekly lake board + GA6 weigh-in, drop log (DROPS 7, 9, 10, 14). M. server. Q no.
- [ ] 5.7 DH8+EE9+GT16+DC10+FCC3+DC14 FEATURED PLACES: staff picks (person-picked), showcase vote, tavern of the day, tour stamps, realm card + tags, landing stone + road board. L. server+three. Q no (after moderation).
- [ ] 5.8 DH9+EE10+H2-6 PLAYER-HOSTED EVENTS + EVENT SIGN (no stake; after 5.3). L. server. Q no.
- [ ] 5.9 EE8+GX14+D-TR17 FRIENDS BY CODE + FRIEND STONE + FRIEND HAND (one fixed gift card a day, Q99). M-L. server. Q120.
- [ ] 5.10 DH10+EE11 HOUSE CLUBS + TOWN CASK (last). L. server. Q no.
- [ ] 5.12 RECIPE ROOM public space (owner 19 Nov; after visits): admin public-space flag, recipe cards from data. L. server+three. Q no.
- [ ] 5.13 GX1 ROUND ON THE HOUSE for visitors. S. server. Q115.
- [ ] 5.14 RELEASE (legal 13+, Windows app, Steam page) only when playable end to end. L. Q no. (A3 STEAM, owner L15b: parked until the game is complete.)
- [ ] BW1 BUILD CONTEST OF THE WEEK (owner yes 9 Dec, after your land): one theme, visitors give hearts, the winner is shown in the square for a week. M. server+three. Q no.

## 5. LATER, BIG (owner wishes; not now: "the core is enough". Server owns items first; protections first; PLAN-ONLINE-3D, PLAN-TRADE, PLAN-TRADE-WORLDS)
- TWO-ACCOUNT TEST PATH (I6, 3 Dec): docs/PLAN-ONLINE-TEST-2ACC.md S0-S6 = the shortest safe order through O5/O6/O7/O8 + a server pouch (before EC1) + EC7 for pouch items only; all flags OFF, testers only.
- [ ] EC1 SERVER OWNS WALLET + ITEMS (P5, PLAN-ONLINE P4/P5, Q23): the server is authoritative for gems, gold, bag and ledger; the client only sends requests; solo items reissued once by the server; every ECON flag below stays OFF until this ships. L. server+shared. Q no (Q101: after the land + toy blocks are solo-playable).
- [ ] EC2 + EC11 + EC13 SAFETY GATES BEFORE TRADE: ledger conservation audit (sources - sinks = holdings, one test per ledger reason; required before EC7), one caps table for every capped faucet (never a streak or expiry), one "what is shown when" table (gold, Trade tile, market hidden until their switch). S each. shared. Q36, Q100.
- [~] EC7 = 5.4 TRADE WINDOW LIVE (2.20 rules built, PLAN-TRADE): server sessions, escrow, one SQLite transaction, new-account limits, daily max, logs + receipts (GX6 trust cards), admin undo window, scam guards (built in trade.ts), report on the Trade done card. L. server+shared+three. Q122 (+ new Q: gems in trades?).
- [ ] EC15 ECONOMY WATCH (server, PLAN-TRADE 3 + slice 4): median price per item, alarms on spikes and dupes, per-item trade switch, kill switches. M. server. Q no (after EC7).
- [~] EC5 + EC6 GOLD BUY SWITCH + GOLD EXCHANGE FURNITURE (both built, OFF): switch on with EC1; left = store row with confirm, day cap, account-age gate, the owner's OK of the ladder. S. three+server.
- [ ] EC8 = 5.5 BASIC SEEDS PACK PRICE BRAKE (K5, Q22 decided): the price follows the economy, the SAME for everyone, at most 5% a week, 170-340 gems, shown on the pack card. M. server+shared. Q no.
- [ ] TRADING WORLDS = PLAYER-DRIVEN (owner 4 Dec) + EC9 = 5.11 stalls / vending / price board: players own and run trade hubs; spec docs/PLAN-TRADE-WORLDS.md. After EC1 + EC7. L. shared+server+three. Q fees, listing limits.
- [ ] EI-R4 GEAR AS BAG ITEMS + EI-R5 / EI-R6 scrolls (owner L19, "everything is an item"): only matter once things trade; build with EC7. M. shared. Q3, Q4 OWNER.
- [ ] CO-OP RUNS (owner 4 Dec, future): 2-3 players in the same crypt / mine run, own bag each, revive a friend; needs step() on the server. Spec first: docs/PLAN-COOP-RUNS.md; study docs/RESEARCH-PW-NETHERWORLD.md. L. shared+server+three.
- [~] L5 YOUR LAND AS A PLATE (docs/PLAN-LAND-PLATE.md; S1 + S2 + S4 built behind REALM_PLATE_ENABLED false / ?plate=1; owner 9 Dec: the land is for BUILDING AND FARMING, no people on it): next S3 migration; with FH-C. L1 one Lego-style baseplate everywhere rides on this. M. Q owner look.
- [ ] OWN NAMED HOTEL ROOMS (owner 7 Dec, "later, not for now"): a name picked from fixed words, no free text (IDEAS D13). L. server+shared. Q owner: safety.
- [ ] PK1 + F5-3 PARKOUR ON YOUR OWN LAND (owner yes 9 Dec), after D13 and the land: start flag, checkpoints, finish bell as pieces; visitors race it, best times on a board. M. shared+three (+server for visits). Q no.

## 6. TECH (small, keeps the game fast and safe)
- [~] AD2 SMALLER FIRST START (= 4.8; slice 1 done 9 Dec: PixiJS out of the 3D start set, 4,185 KB / 1,299 KB gzip): left = the realm code lazy behind a facade, precache the start set only and cache the rest on first use. M. three+ops. Q no.
- [ ] AD3 RETIRE THE 2D BUILD: stop building team-2d.html + voxel.html, then delete the 2D-only code once nothing 3D imports it (about 19,000 lines). M. three. Q owner: drop team-2d.html?
- [~] 2.9 PHONE QUALITY TIER (built, flag QUALITY_AUTO_ENABLED off): a real phone run, then the owner judges Medium. S. three. Q39.
- [~] 4.7 SHADOWS ONLY ON CHANGE: left = static / dynamic split (docs/PERF-2DEC.md). M. three. Q no.
- [ ] GS4 DENOMINATION GUARD: a test that no price / pill / quest / reward text uses the sized gem looks (owner rule GS1). S. client test. Q no.
- [ ] P6 NOTES.md DEDUPE: 3.3 MB, 208 headings more than once; keep the newest copy of each, 2D-only sections to docs/NOTES-2D-ARCHIVE.md, a heading index on top (no heading may be lost). S. docs.

## 7. MAYBE (twijfel: not scheduled; the owner picks, see KEUZE-14DEC; full old text in the archive)
3.27 perfect stir at the stove (cooking gets a skill moment like the pour) · 3.29 one follower pet earned by a deed (IDEAS O4) · IDEAS O1 pick your cat's coat · F5-4 / IDEAS J9 your own best-run ghost · C9 cogworks lite (plate, lever, bell, lamp) · L2e TOWN DISTRICTS (owner 4 Dec wish; a big rebuild of a square that works) · 3.14 storage chests + seed drawer (when the bag hurts) · FV8 crop quality silver / gold · F-TR8 squeak table (rowdy guest, hold to calm) · C8 level-up pick 1 of 3 · EI-R3 dye pots (no salvage) · WRITABLE SIGNS (owner 19 Nov; as pick-an-icon, no free text) · SM-1 hens and bees on the land · 3.19 GP4 crypt rune gate (3 keys open the stairs) · DEPTH M6 mine creatures · IDEAS M3 crypt puzzle rooms · IDEAS M7 a small boss per floor mood · IDEAS N4 clothes that show what you did · IDEAS N14 wings that flap · IDEAS R1 spring / summer / autumn skins · IDEAS U3 Hob shows the first ten minutes · IDEAS T2 silence at night · G5 tavern crest · LF16 light mood per place · WG9 pond pieces · SURVEYOR building jobs on (built, off) · MI-9 claw second shelf · IDEAS L5 the canary that warns of a cave-in.

## OWNER: WAITING ON YOU (the few; reasons in KEUZE-14DEC)
- Play 15 minutes on your own phone, best with a second phone (I1; also the Midwinter look and the 12-guest check). Then one evening with 2-3 friends while you watch (docs/team/PLAYTEST-WATCHLIST.md).
- Kitchen / bar option 1, 2 or 3. CS-1 mock C3 yes / no.
- First hour plan questions 1, 2, 3, 5 (garden door to your land, island now, farm room into a moving crate, room shape question later).
- Numbers: may the manager pick all proposed numbers (fishing, mine, crypt, big catch) and tune after play, as with the drop numbers on 9 Dec?
- Carnival: on small, or leave it dark. Visiting taverns online (look only): yes / no.
- A contact e-mail (privacy page, Play Store). Auto deploy: the 3 GitHub secrets (P1). Money word: coins or gems (EC12).
- Recommended answers to the older numbered questions count as accepted (4 Dec evening); the old list is in the archive, "OWNER QUESTIONS OPEN".

## FIXED OWNER DECISIONS (do not reopen without the owner)
1. COMBO OF FIVE GAMES (30 Nov): Travellers Rest + Growtopia + Pixel Worlds + Cubic Castles + Habbo, patterns only, original names and art; blocky rounded characters; moving (stick / WASD) is separate from acting.
2. THE TAVERN IS THE HEART (30 Nov, Q46 rule): every new feature names what it gives the tavern (menu, seats, looks or renown) before it is built. [RETIRED as a gate by the owner 3 Dec: no "must give the tavern something" rule]
3. ONE WORLD BLEND (Q88, PLAN-WORLD-BLEND): your LAND is block world (realm; the farm moves onto it); tavern, cellar, hotel suite stay furniture rooms joined by door pairs; mine + crypt (+ the lake for now) stay trips. [8 Dec, L20: the lake is now the town park next to the square]
4. MONEY RULES (ECON-1, Q87): gems = everyday money, shown as "coins"; gold = rare trade money, hidden until the server owns items; real money never buys gems or packs; no gambling, streaks, expiry or paid chance (CLAUDE.md 13); all items tradeable once the server owns them.
0. FREE TO CHANGE (owner 2 Dec): anything from all five games may be built and existing elements may be replaced or changed freely (original art/names, money + safety rules, tavern focus and safe saves still hold).
5. SCOPE RULE (Q86): three things deep first (the tavern, your land, showing off); everything else is a pool; at most 3 NEW systems a month (the manager counts).
6. CASTLE SQUARE (L3, 3 Dec): buying moves to market stalls with NPC sellers on a castle square (the hub; the Grand Hotel stands on it); the in-menu Shop keeps only packs (+ gold rows later). Spec docs/PLAN-CASTLE-SQUARE.md, lines CS1-CS8.
7. DEPTH, NOT BREADTH (owner 14 Dec): the core of the game is enough for now; every day broaden and improve what exists; no new core systems.

## REJECTED OR PARKED (one line why)
- Paid gems or packs, VIP, sold speed-ups, casinos, prize wheels, ad spins, random recycler, wager games, luck-decided fair prizes, unlisted sealed stones: CLAUDE.md 13.
- PvP, mounts and vehicles, pet care meters, cleaning or temperature penalties, punishing staff wages, item level gates, private messages and friend requests in v1: not wanted (Q102).
- TCH15 floorplan sketch (free hotel cell edits): not now, the land covers free building (Q114).
- FB13 today's specialty (overlaps cravings). AU15 PixelLab polish (parked). CP15 common/ move (until 2D is deleted). Old painterly PNGs in 3D (mixed style).
- BAR_GUESTS stay off (Q27). Hades-style stacked difficulty: parked until the 15 mobs exist.
- CUT 14 DEC (critic pass; groups and reasons in docs/KEUZE-14DEC.md, lines in the archive): more boards, lists and daily tasks; more stations and hidden stats; decoration nobody sees; Book and reading extras; the old random-land plans (WG, LW, WA; the land is for building and farming); event machinery beyond the one event that runs; automation and chores (hired hands, watering, wicks); duplicates of things that exist; pipeline and research rows; big rebuilds of things that work.
