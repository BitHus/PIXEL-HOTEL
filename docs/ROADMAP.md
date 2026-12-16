# PocketBarrel 3D roadmap
Only OPEN [ ] and PART BUILT [~] work is here. Done, obsolete and merged lines are word for word in docs/ROADMAP-ARCHIVE.md (search an id there too). The frozen 2D history is in docs/ROADMAP-2D-ARCHIVE.md.
Many archived [x] lines end with a small "OPEN:" note (mostly browser or phone looks); search the archive for the id before saying something is finished.
When you finish a line, tick it [x]; the next cleanup moves it to the archive. New research: merge into an existing line, never a second list.
PC: start with docs/team/PC-HANDOVER-3DEC.md. PC research queue: docs/team/PC-RESEARCH-QUEUE.md.
Line format: [~] part built / [ ] open, id(s), what, size (S under a day, M a few days, L a week or more), layer (shared / three / art / server), Q = owner question ("Q no" = nothing blocks it). Per-item detail: docs/PLAN-BUILD-ORDER.md and the PLAN-* files.
Priorities follow docs/KEUZE-14DEC.md. Keep the tavern, building and showing off at the centre. Fold research into an existing activity. Avoid new chores, boards and currencies. See docs/IDEAS-14DEC.md (IDEAS) and docs/PLAN-DEPTH-14DEC.md (DEPTH).

## Team priorities for 15 Dec

### One build order for the whole game

Use this page for priority, status and the next release. The numbered sections below hold the individual tasks. Keep each task under one ID. [Build notes](PLAN-BUILD-ORDER.md), the [five studies and their 50 checks and experiments](COMBO-COVERAGE.md), design plans and the [archive](ROADMAP-ARCHIVE.md) provide evidence and implementation detail. Retire a task here once its play check passes. The older wave numbers are historical.

**The first complete route** starts at an empty tap. Find a known crop mix in the Book, grow the missing ingredient on your land, brew a speciality and serve it. Decorate the room with something that tells a guest how it was made. A friend should eventually be able to visit, try the route and trade a spare decoration. Each part should work for a solo keeper before adding a multiplayer dependency.

| Order | Player outcome | Work in the sections below | What lets us move on |
| --- | --- | --- | --- |
| 1 · Now | Run the first shift without a guide pointing the wrong way | FH-B, T14-2, KITCHEN, D15, D21, FIXLIST | On a fresh save, reach the garden, cook, brew and serve. On a returning save, follow clay to brick and a discovered squash to Harvest porter. Compare the Book, bag and barrel. |
| 2 · Next | Make a recognisable inn | D16, BV1, RL1, F-TR5, D19, D24, D25, TW-NPC and the tavern shell | Build a roof and a furnished corner, place and recover a common block, serve past the decorations. A returning player can still reach every station. |
| 3 · Explore | Bring something home from fishing, the beach, mine or crypt | MI-12, D11, D12, D17, GA6, BEACH, MI-14, MI-10 | The first cast works without bait. A player can tell whether stairs end a run. Show one find in the inn. Compare the economy simulation before adding drops or trades. |
| 4 · Meet | Find a real host, visit a suite and return safely | O5, F8, SQ13, O6, S4, O9, 5.7 | Verify with two accounts. A closed door, a block and a disconnect all end or prevent access. Suite first. Tavern and land visits each need their own server permissions. |
| 5 · Celebrate | Spend winter tickets, join an activity or host a gathering | Midwinter, Big Catch, D28, BW1, 5.3, 5.8 | Check event rollover, solo fallback and reconnect. Try the shared catch behind its switch. Only open hosted events after the no-stakes rule and moderation work. |
| 6 · Exchange | Trade a spare item with confidence | EC1 → EC2 / EC11 / EC13 → EC7 → EC15 | Two accounts and a server ledger prove that every item has one owner after success, cancellation, a changed offer, disconnect or retry. Test item-only exchanges before currency. |
| 7 · Run a market | Operate player stalls and visit trading worlds | EC9 / 5.11, EC8, 5.12, 5.13, co-op runs | Test one listed stack with two buyers. Only one receives it, the other loses nothing. Return unsold stock before opening more stalls. Keep co-op inventory separate. |

**Always active.** Fix broken saves, access, privacy and performance regressions before adding content. Review phone widths and the real-device budget in section 6. Existing seasonal events still run during earlier phases. Small client fixes to already live features need not wait for a later phase. Server releases and save migrations remain separate decisions.

### Solo play first

16 December. This queue sets the order inside the first three phases. A player should be able to start, make a choice and see a result alone. Keep first-hour blockers ahead of every row. The three follow-up studies below hold evidence and experiments, not separate backlogs.

| Order | Playable route and current scope | Next acceptance check |
| --- | --- | --- |
| 1. D17 and D12 follow-up, GA6 | Choose a wisp chase on a regular crypt floor, collect two different ores on an eligible mine trip, or set a fishing goal. These first challenges use the existing movement, bag and catches. | Play with enemies active. Ignore the first light, retry after timeout, then finish before descending. Check a mine with only one accessible ore and resume a half-full bag. Fish without bait and compare a catch to a previous best. |
| 2. KITCHEN, D15, T14-2 | Serve a supper from one outing. The stove shows a fixed value per plate. A costlier ingredient raises value within the same variable recipe. Menu switches stay on/off only. | Tap a second table while carrying a loaded tray to the first. Check both stops during a busy shift and cancel by walking away. Follow a known fish pairing from the lake to the hatch without revealing an unknown one. |
| 3. D16, BV1, D21, RL1 | Build a pier with the waterside kit and match the direction of an existing stair. Plan two known mixes together in the Book. Next connect a landing and two steps with a continuous woven stripe. Add roof corners, ridges and matching slopes after checking collisions. | Test rotation, occlusion, pickup, inventory cost and old worlds. In the Book, select two known mixes. Count a shared parent twice and show the shortage before planting. Add one growable crop with a matching display item after the simulation check. |
| 4. PK1, Midwinter | Build a delivery course on land, then add a fork where mill gusts push the runner sideways. Rehearse a solo three-lantern search in town. Each lamp reveals part of the inn in a frosted window. | A miss returns to a safe checkpoint without item loss. Always offer a calm route. The lantern picture should reconstruct from existing progress and close cleanly after the event. |
| 5. D24, MI-10 | Earn the Last Table cap by serving a dish and a drink at tables and finishing at a freshly wiped seat. Earn the waistcoat by serving two manually chosen tables on one trip. Next try a tray accessory for serving different meal pairings. Try a Loomkeeper beret, woven cape and thread basket earned through gardening. Start with two authored cape colours. | Check front, side, rear, held items and seated avatars. Verify one unlock per milestone, compatibility with existing outfits and no stat advantage. Persistence or new item contracts need separate review. |

**Later handoff for phases 4 to 7**

| Work | What to try | Gates |
| --- | --- | --- |
| O5, O9, EC7, EC9 | Suggest eligible rooms without repeats, remember one return door for the session, and match the host sign on arrival. Let a visitor propose an entrance edge without changing the build. Co-op teams can signal whether to continue independently. | Recheck access after closure. Keep visits read-only. Compare whole bundles against the actual border shortfall in a mock stall. Live exchange, shared edits, event rewards and co-op bags wait for the corresponding server gates below. |

**Evidence for the queue.** [Pixel Worlds](STUDY-PIXEL-WORLDS-15DEC.md#16-december-follow-up) covers seasonal play, return visits, co-op and whole bundles. Its community guides document [Netherworld exploration](https://pixelworlds.wiki.gg/wiki/Netherworld), [mining progression](https://pixelworlds.wiki.gg/wiki/Mining) and [fishing choices](https://pixelworlds.wiki.gg/wiki/Fishing). Our race has no entry fee of its own and never locks the exit. [Cubic Castles](STUDY-CUBIC-CASTLES-15DEC.md#16-december-follow-up) connects shapes with traversal. [Growtopia](STUDY-GROWTOPIA-15DEC.md#16-december-follow-up) informs shared seed counts and world discovery. [Travellers Rest fishing](https://steamdb.info/patchnotes/13599905/) connects the catch to supper, and [players discuss tray preparation](https://steamcommunity.com/app/1139980/discussions/0/800092931632416224/). [Habbo quests](https://help.habbo.com/hc/en-us/articles/13964419295378-Quests) inform cosmetic milestones. These are PocketBarrel proposals and tests. No outside art, prices or drop tables are used.

### What we saw in play

Reviewed on 15 December. Screenshots show a particular interface or build. Sampled trailer frames show possible play situations. Neither establishes current balance or how often players behave a certain way. Keep all names, art, rules and prices original. These are the design reasons for existing tasks.

| Evidence inspected | What is visible | PocketBarrel decision and check |
| --- | --- | --- |
| [Growtopia splice](https://mobilegaminghub.com/wp-content/uploads/2022/09/growtopia-door-1000x563-1.jpg) and [developer trade example](https://www.codedojo.com/?p=1620) · [study](STUDY-GROWTOPIA-15DEC.md) | The splice result is tied to both ingredients. Two offers and inventory are visible together. | D21 links only discovered recipes. Check the return path from brick to clay. EC7 keeps both stacks visible when changing quantities. |
| [Pixel Worlds trade screen](https://images.steamusercontent.com/ugc/2447222068946919953/9A50CA4BA05B4574FF10D5A6C7D41A7CC0209959/) and [Steam trailer](https://store.steampowered.com/app/636040/) · [study](STUDY-PIXEL-WORLDS-15DEC.md) | The confirmation separates outgoing and incoming items. Anglers share a shoreline. Dungeon and building scenes have distinct backgrounds. | EC7 compares the final quantities again. GA6 tests a shared fishing spot with personal progress. Keep a quiet spot equally useful when nobody else is online. |
| [Travellers Rest crafting screen](https://www.famitsu.com/news/202009/28206667.html) and [The Stone Crown trailer](https://store.steampowered.com/app/1139980/Travellers_Rest/) · [study](STUDY-TRAVELLERS-REST-15DEC.md) | Ingredient images sit in a compact choice panel. The venue uses furniture, light and people to distinguish work areas. | KITCHEN shows seed stock beside ingredients. For D15 and F-TR5 watch a real delivery through a busy, decorated room. Keep guests and orders readable. |
| [Cubic Castles world](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/317470/ss_e479f00ddba6b1f712eab270fb7259a9c0ee97e4.1920x1080.jpg) and [Steam trailer](https://store.steampowered.com/app/317470/Cubic_Castles/) · [study](STUDY-CUBIC-CASTLES-15DEC.md) | A high camera shows transparent elevated paths, roof slopes, rows of crops and a fenced destination. | D16 and BV1 compare a roof preview from both camera angles and a builder behind a stack. PK1 needs a visible start and return route. |
| [Habbo trade interface](https://www.habbo.com/community/article/33854/modern-client-version-0-54-0-1463-release-notes), [room example](https://bobba.me/article?articleId=78) and [Navigator](https://help.habbo.com/hc/en-us/articles/360011619999-The-Navigator) · [study](STUDY-HABBO-15DEC.md) | Trade offers sit beside inventory. A busy room can hide the exit among avatars. The directory separates discovery and return visits. | O5 offers a direct visit only for publicly listed hosts. Keep a way home visible. EC7 must show the exact item and amount before both players confirm. |

For the first media pass we inspected screenshots for all five games and sampled six frames apiece from the three Steam trailers above. The Growtopia and Habbo observations use still images and written material. No reference media belongs in the shipped client.

### Immediate play checks

[Five game studies and 25 earlier play checks](COMBO-COVERAGE.md) map to existing task IDs. Use the matching check when a task comes up. The stages there describe dependencies. This file sets the order.

1. First hour. Start with the open reports in docs/FIXLIST.md. The purchase dialog explains whole pickup in Build and the risk of breaking a block. Verify the return of a fence to the bag after placing and picking it up. Check the updated fence icon in the bag (T15B-4) and reproduce T15B-6 at the bar before changing art.
2. Tavern. Verify the kitchen guide and FH-B together in one fresh game. After a successful hatch refill, compare the ready station and highlighted crop with the stated goal ([Travellers Rest](STUDY-TRAVELLERS-REST-15DEC.md)). Use the existing look, water, palette and controls.
3. Next play pass. Watch D15 during a natural arrival and serve the pair after the map clears. Defer D28 and server work while first-hour issues remain.
4. For every pass, check 360 and 412 px widths, desktop, and the relevant tests. Record what was actually seen. Keep a real phone check separate from browser emulation.

## Decisions from 14-15 Dec
- [~] KITCHEN option 2. Separate kitchen, brewhouse and bar built (steps 1-2, SAVE 56). The marker now follows the earliest active batch. Verify step 3 with two stoves and two barrels, the arrival view and staged discovery. Then review notes 5, 6, 7 and 9 in docs/PLAN-KITCHEN-15DEC.md. FP2 expansion follows this layout. L. three+shared.
- [~] CS-1 (SQ7, LF17). Coast and mountains live since 14 Dec. Only the wall upgrade and BEACH remain. Keep the water treatment. M. three.
- FIRST HOUR uses the garden door and the current island. The door already works. Farm retirement and moving the shape question come next under FH-C and FH-S.
- The manager tunes proposed fishing, mine, crypt and Big Catch numbers after play. Track D11, D12, D17 and D23 in that pass. Preserve economy gates.

## 1. BUGS AND THE FIRST HOUR (always before anything below)
- [~] T14-2 RECIPE HELP. Try next already helps a dry bar. Try next now points to the garden door in one-world mode. Walk the [full seed route](STUDY-CUBIC-CASTLES-15DEC.md) from an empty kitchen. Stove and barrel show a source for the first missing ingredient, a weekly favourite when unlocked and skill-adjusted preparation times. Stove quantities reflect the batch you can cook. A shortcut reaches the starred recipe. Known pairings on the chalkboard show serving counts, stock gaps and menu switches. Isolated cards passed at 360, 412 and 1200 px. Walk from an empty barrel to the Seed Barrow and back on a new save to check the full route. S. three. [Travellers Rest](https://store.steampowered.com/app/1139980/Travellers_Rest/) inspired the connection between harvesting and serving.
- [~] FH-B. The garden door and land chapter are built. Check the first 30 minutes at both phone widths (docs/PLAN-FIRST-HOUR-13DEC.md). Verify the hotbar seed glow and U16 single goal. Record where a new player gets stuck. S. three+e2e.
- [ ] FH-C FARM ROOM RETIREMENT. Follow C1-C4 in docs/PLAN-FIRST-HOUR-13DEC.md (W5, W11, W-P). Wording, moving crate, migration and cleanup one version later. SAVE 56 belongs to the kitchen. Coordinate a future save version and server-first release with the owner before changing state. L. shared+three+server.
- [ ] FH-S FIRST HOUR SMALL: the room shape question leaves the start flow (LF12 part, approved 14 Dec); F5-10 old-hand start ("skip the guide, open what I had"); IDEAS U15 the cat walks to the thing you must tap after 20 s; EUI12 every empty list says in one line how to fill it; P4 one travel sheet (Town / Places / Rooms); L9 (b) start-up flow to the one look; NEXT-15 item 2 leftover (guide card over tall dialog titles at 360). S each. three. Q no.
- [~] D21 seed follow-up. The Book counts bag stock and missing seeds across up to two discovered mixes. Discovered mixes now link between Book details and identify drinks made from the harvest. From the garden at the barrel shows stock and known parents. Test the next [jump from a discovery to its Book entry](STUDY-GROWTOPIA-15DEC.md). Bag inspection shows a missing parent seed or a ready pair for a furnishing from a discovered mix. Keep undiscovered combinations hidden. No saved pin or extra panel. S. three. [Growtopia](https://news.ubisoft.com/en-gb/article/3tCqgdSlsYhmaKvKl4vz3v/growtopia-creativity-abounds-in-ubisofts-mmo) inspired the seed experiment.

## 2. Improve existing play
### Day batches
- [~] D15 GUESTS DO THINGS AT THE TABLE. Two guests can read a folded map together before ordering (A4, 15 Dec). Check a natural arrival and service before choosing another gesture (a letter, nap, tall story or arm wrestling). For E9, try a guest briefly turning to admire a displayed catch on the way out. Use an existing display within sight, without pausing service or giving a reward. Check an empty wall and a crowded room. M. three. Q no.
- [~] D16 BLOCK SHAPES (W-B6, IT1, IT3). Stairs, fence, slab and pane built. Tap the top of a matching stair to borrow its direction for one placement. The three new icons were baked on 15 Dec. Verify fence readability (T15B-4), then roof slope with BV1, realm meshes and W-B4 avatar visibility behind stacks. M each. shared+three+art.
- [ ] D18 FEEL PASS: a blink of slow motion + flash on every "perfect" (IDEAS T10), dust puffs when you run and stop (T11), a tiny camera nudge at big moments (T6), every button springs the same + a short buzz (T7), plants sway as you pass and a ripe one glints (H2), a rare block breaks with its own bang per rank and a precious one lands with a short ceremony (I4, I7), the first time a new seed is spliced gets a name card and a drum roll (H12). S each. three. No.
- [~] D19 SOUND. Crowd murmur and station cues built. T1 still needs a musical layer as the room fills. Compare quiet and busy service with the owner (OB-9). S-M. three/audio.
- [~] D24 SHOW OFF: Last Table cap and live progress hint in the Wardrobe. The matching waistcoat rewards a complete manual two-table trip. Check the tray accessory with meals, mugs and tools before completing the set. EI-U1 wardrobe panel (counts, wear / take off, rank frames, set progress) with FH1 four saved outfits + TP4 trophy shelf + a title under your name (C12 part) + a mannequin with an outfit (C5 b) + AF1 rare shimmer on furniture and items. M. ui+shared+three. No. PROGRESS 15 Dec: [x] EI-U1 wardrobe panel + [x] FH1 four outfits (device only) built (NOTES D24 WARDROBE PANEL); open: title (no data), TP4, C5 b, AF1.
- [~] D25 LITTLE SECRETS (F5-8). Six built. Remaining ideas are a plush in bed, a mannequin hat, the warmest rug and ducks in your pond. Skip the roped-off banister. S each. three.
- [ ] Visual checks. Compare the last two floors in the mine and crypt. Test an Exit label on the final floor where Down cannot lead any deeper. Revisit D1 water rings, D2-ART, D9, D11, D13, D14, D17, D20, D23 and D26 in play. D10 friend lines and D27 dusk lighting are wired in guests.ts and blocks3d.ts. Verify them in context before proposing more effects. S per scene. three.
- [ ] D28 SQUARE ROUND (F5-5): every 20 min a bell starts a 2-minute game in the square for whoever is there, NPCs fill empty places, looks-only stamp. M. shared+three. Q: the interval.
After these: pick again from docs/KEUZE-14DEC.md "twijfel" with the owner; do NOT refill from the cut lists.
### Content batches between the day batches (owner 13 Dec: alternate new things with improving; plan docs/PLAN-MORE-ITEMS-10DEC.md)
- [~] MI-12 NEW WATERS. Check the [first cast and fish rotation](STUDY-PIXEL-WORLDS-15DEC.md) with a new angler. The empty hook now explains that bait is optional. Verify the first cast without a dish and the expanded tray tip. Bake 12 icons and inspect them in the bag. Compare flotsam text at catch and in the bag. Consider dishes later. Northlight char is already in the catch table. S. art.
- [~] MI-10 FOUR OUTFITS. Icons baked 15 Dec. Remaining work includes lute idle, hatchet, tree deed, splice sources and EI-A3 pieces 20-24. M. three+art.
- [~] MI-14 BARD'S CORNER. Bake 10 icons, check applause in the tavern and plan the A9 travelling bard. The applause bell comes from the workshop. M. three+art.
- [~] BV1 BLOCK PALETTE. Cobblestone and hedge cards now plan a rectangular border with current bag counts and an optional path on any edge. The 73 block types include rope-bound dock planks, pale gravel and blue-edged landing stairs. Next build an orchard set (limewash, grape trellis, low terracotta edging). Require a silhouette, acquisition route, matching bag and seed art, room and realm previews, removal test and collision check per type. Preserve existing splice outputs and pack odds. Next with D16, roof (clay tile, slate, thatch), plaster + brick in dye colours, path + garden (cobble, gravel, hedge). Sources: splice + stalls, never a gem payout. M. shared+three+art. Q no.
- [ ] RL1 Try one further branch for a speciality crop and matching display piece. Test with a veteran who already owns both parents. A new combination must not overwrite an existing discovery. Each bigger update may add something rarer than before (owner 9 Dec): deeper splice steps from Hearthstar / Moonwell; never make older rare things worthless. M per update. Q look + numbers per update.
### Test before enabling
- [ ] GIANT CROPS on (FV9, built, off): 3 x 3 pumpkin / sunmelon, 9 punches. S. Q FV-Q4. Watering and silver / gold quality stay off (KEUZE: chore / twijfel).
- [ ] BIG CATCH on (L2e S3, built, off): everyone fills one meter and reels in the Old One together; when it lands the park claps and the ducks fly up (IDEAS G12). S. server flag. Tune proposed numbers after play.
- [ ] 2.21 CONTROLS BY PLACE + one-tap carry + thumbs (trials built): the owner plays and picks, then the loser is deleted. S. Q84.
- [ ] L2c CARNIVAL. Test the five existing booths, then enable the small version as agreed 14 Dec. Keep EF1-EF7 parked. S. three.

### South of the square
- [~] BEACH. Design complete in [PLAN-BEACH.md](PLAN-BEACH.md). Start with tide fixtures and barter tests. Reuse MI-12 finds for tavern decor. Keep the Travel exit and phone budgets. Owner approval required before GameAPI or save changes. M. shared+three.
- [ ] TW-NPC right after CS-1, same files: now and then a townsperson walks from the square to your tavern door and arrives inside as a guest; a passer-by looks at the sign when closed. Looks only: no change to guest rate or money. (GW-1 done.) M. three.

## 3. THE TAVERN LOOKS FULL (owner 10 Dec rework; plan docs/PLAN-TAVERN-LOOK-10DEC.md)
- [ ] slice 0: shots of a furnished tavern (level 1 and 3) before (the cellar was shot with its slice; furnished not recorded).
- [~] slice 3. Hall hearth and back bar in the split tavern, new windows and floor wear built. Confirm the cutaway with a decorated level 3 hall on device. Inspect hearth clearance and signage with the player camera.
- [~] slice 5 doors + polish: cellar door done; suite door, sill props, hanging row variety, day pass, low-quality cuts, Midwinter check open.
- [ ] slice 6 (optional, after the owner look): the same shell for the hotel room.
- [ ] LF4 rest: eased camera while serving, quarter turn in portrait. S-M. three. Owner look (O1 kitchen floor colour too).
- [ ] KITCHEN service test. Pair a seasonal dish with a garden drink and a regular who already likes that flavour. Try a shift with a human-controlled helper role before automating any action. Prototype one optional runner carrying a prepared plate from the hatch to one waiting table. Test a blocked lane, an order cancelled mid-walk, manual service at the same time and leaving the room. One plate and one payment at most. No wages, offline production or extra rewards. M. Design first, shared + three. Persistence needs a separate review.
- [~] F-TR5 TABLE DRESSING: Build shows the plate positions for a decoration on a seated table. Starter plates now clear one another and empty plates match the serving height. Check custom table layouts on device. Next, [rehearse a serving route](STUDY-HABBO-15DEC.md) before adding props. Existing scope includes candle, vase, cloth, plates on the tables, inside the comfort cap; guests push the vase aside when the food comes (IDEAS E6). S-M. shared+three+art. Q no.

## 4. ONLINE, SAFETY, PRIVACY, LEGAL, OPS (not about fun; never cut)
- [~] NEXT-15 item 3: privacy page: the contact e-mail is still missing (FIXLIST LS1). S. OWNER: a contact e-mail address.
- [~] SWITCH ON TOGETHER: server flags PB_CHAT, PB_PARK, PB_DOORS (live since 9 Dec); left: one real two-phone run. S. ops.
- [ ] AD6 SERVER-CHECKED LOOK: at join keep only worn pieces the stored cloud save's wardrobe holds (server/src/ws/profile.ts); without it anyone wears any legendary piece in the square. S. server. Q no.
- [ ] 1.10 OPS: VPS security updates + reboot (not recorded as done). S. server. Q no (a few minutes of downtime).
- [ ] 1.14 OPS STANDING CHECKLIST (incident 2 Dec, docs/OPS.md INCIDENT): before every domain renewal and once a quarter: registrar CONTACT VERIFICATION done (a failed one parks the domain), A records pocketbarrel.com / www / server = the VPS IP, cert expiry, off-box backup. S. owner+ops. Q no (owner holds the registrar login).
- [ ] P1 AUTO DEPLOY: workflow ready; owner adds secrets on the PC (PC-HANDOVER-3DEC step 1).
- [~] A2 PLAY STORE (prep done 4 Dec, nothing submitted; docs/PLAN-PLAY-STORE.md, docs/OPS.md PLAY STORE): owner account + key + 12 testers, real fingerprints, screenshots + feature graphic, nginx /.well-known. M. ops. Q owner account.
- [~] L8 GUEST-FIRST ACCOUNTS (built behind PB_GUEST_ACCOUNTS + VITE_GUEST_ACCOUNTS, both OFF; docs/PLAN-GUEST-ACCOUNTS.md, NOTES L8): left = owner answers (13+ line timing, 60 days, prompt pace), a browser + phone look, deploy server first, then the flags. M. server+three. Q: age-checkbox timing.
- [~] O5+DH7+FA11+5.2 3D READ-ONLY VISIT + VISIT LOG with one-tap undo; visitors never take or build. L. three+server. Q48. [AUDIT 9 Dec: live read-only room visit built (ON-LIVE); visit log open] Online now offers Visit beside a present host listed in Open Doors. The client can show an old listing for one poll interval. Confirm that a closed door refuses entry and the button disappears. For the log, offer a return to a recently visited hotel room from reception. Recheck access on entry and hide unavailable rooms. [Habbo Navigator](https://help.habbo.com/hc/en-us/articles/360011619999-The-Navigator) inspired the return trip.
- [ ] S4 TAVERN VISITS. Look-only visits approved for later on 14 Dec. Keep taverns private until the server enforces access. M. server+three.
- [~] O6+EE12+H2-3+5.1 MODERATION: built = report CLI, ban, delete account, privacy page, house rules; open = sanction ladder + "why" card, a named report reader. M. server. Q97.
- [ ] FPW5 SHARP EYE PLAQUE: bug report with steps, room screenshot, build; a confirmed report pays decor, never gems. S. server+three. Q97 (where reports go).
- [~] O7+O8+H2-5 WS HUB + LOBBY + 3D lobby: built (ON-LIVE); open = new-device check. L. server+three. Q no.
- [~] SQ13 MEETING SPOTS + PRESENCE FEEL: live square + player card built; open = about 30 seats, bandstand emote notes, 'N here' on the map, no fake players. M. shared+server+three. Q SQ-Q6.
- [~] F8 PLAYER PROFILE CARD. Profiles and a limited daily common gift exist. Verify delivery or refund once after an interrupted claim and restart. Respect receiver settings and blocks. Left = chosen badges and Trade (with EC7). Bio: owner said no free text in v1. S-M. server+three.
- [ ] ADMIRE A ROOM (PLAN-NEXT-8DEC job 6, second half): one star a day for a visited room, gift basket by the door, "visitors / stars" on the away card; a visitor leaves a "was here" stamp (IDEAS S2). M. server+three. Q no. (KEUZE: worth it once more players are around.)
- [ ] FA10+FB14+H2-1+H2-2+DC13+GT12+GT15+FCC4+DC9 ACCESS AND DOOR RULES: private by default, contents lock, owner room control (kick, timed ban), hide where I am, realm access card + build trail, realm keys, helper key, host tools, passphrase door. M each. server+three. Q121.
- [ ] O9+W12 LAND VISITS read-only (the land takes the old garden slot; the tavern inside stays closed). M. server+three. Q105.
- [~] Midwinter. Wren's stall now offers a local ticket goal with stock, shortfall and remaining tickets. Verify the event boundary with saved tickets and a pending brew. Selecting a goal must spend nothing. S. three.
- [ ] 5.3 NO-CHANCE PRIZE RULE in CLAUDE.md 13 (FB15) before any player-hosted event. S. doc. Q47.
- [ ] 5.6 DROP PARTY in your own land, legendary broadcast (same room), drop log (DROPS 7, 9, 10, 14). M. server. Q no.
- [~] GA6 WEEKLY FISH. A solo session target now tracks any fish or a recorded species. Feature one species on the existing D14 catch card. Compare the catch with your own best and show it in the tavern aquarium. No public ranking, new board or prize. Use existing records. S-M. shared+three. Inspired by [Pixel Worlds](https://store.steampowered.com/app/636040/Pixel_Worlds_MMO_Sandbox/).
- [ ] 5.7 DH8+EE9+GT16+DC10+FCC3+DC14 FEATURED PLACES: staff picks (person-picked), showcase vote, tavern of the day, tour stamps, realm card + tags, landing stone + road board. L. server+three. Q no (after moderation).
- [ ] 5.8 DH9+EE10+H2-6 PLAYER-HOSTED EVENTS + EVENT SIGN (no stake; after 5.3). L. server. Q no.
- [ ] 5.9 EE8+GX14+D-TR17 FRIENDS BY CODE + FRIEND STONE + FRIEND HAND (one fixed gift card a day, Q99). M-L. server. Q120.
- [ ] 5.10 DH10+EE11 HOUSE CLUBS + TOWN CASK (last). L. server. Q no.
- [ ] 5.12 RECIPE ROOM public space (owner 19 Nov; after visits): admin public-space flag, recipe cards from data. L. server+three. Q no.
- [ ] 5.13 GX1 ROUND ON THE HOUSE for visitors. S. server. Q115.
- [ ] 5.14 RELEASE (legal 13+, Windows app, Steam page) only when playable end to end. L. Q no. (A3 STEAM, owner L15b: parked until the game is complete.)
- [ ] BW1 BUILD CONTEST OF THE WEEK (owner yes 9 Dec, after your land): one theme, visitors give hearts, the winner is shown in the square for a week. M. server+three. Q no.

## 5. LATER, BIG (owner wishes; not now: "the core is enough". Server owns items first; protections first; PLAN-ONLINE-3D, PLAN-TRADE, PLAN-TRADE-WORLDS)
- TWO-ACCOUNT TEST PATH (I6). [Test order](PLAN-ONLINE-TEST-2ACC.md) records an earlier proposal. Repeat visits and moderation against the current live features. The pouch is a proposed tester-only step. A flag name alone does not provide storage or trading.
- [ ] EC1 SERVER OWNS WALLET + ITEMS (P5, PLAN-ONLINE P4/P5, Q23): the server is authoritative for gems, gold, bag and ledger; the client only sends requests; solo items reissued once by the server; every ECON flag below stays OFF until this ships. L. server+shared. Q no (Q101: after the land + toy blocks are solo-playable).
- [ ] EC2 + EC11 + EC13 SAFETY GATES BEFORE TRADE: ledger conservation audit (sources - sinks = holdings, one test per ledger reason; required before EC7), one caps table for every capped faucet (never a streak or expiry), one "what is shown when" table (gold, Trade tile, market hidden until their switch). S each. shared. Q36, Q100.
- [~] EC7 = 5.4 TWO-PLAYER TRADE. The rules and a local test partner exist. Real exchanges are not live. Follow [PLAN-TRADE](PLAN-TRADE.md) after EC1 and the safety gates. Test two identical icons with different quantities and require fresh consent on change. Still needed are server sessions, escrow, one SQLite transaction, new-account limits, daily max, logs + receipts (GX6 trust cards), admin undo window, scam guards (built in trade.ts), report on the Trade done card. L. server+shared+three. Q122 (+ new Q: gems in trades?).
- [ ] EC15 ECONOMY WATCH (server, PLAN-TRADE 3 + slice 4): median price per item, alarms on spikes and dupes, per-item trade switch, kill switches. M. server. Q no (after EC7).
- [~] EC5 + EC6 GOLD BUY SWITCH + GOLD EXCHANGE FURNITURE (both built, OFF): switch on with EC1; left = store row with confirm, day cap, account-age gate, the owner's OK of the ladder. S. three+server.
- [ ] EC8 = 5.5 BASIC SEEDS PACK PRICE BRAKE (K5, Q22 decided): the price follows the economy, the SAME for everyone, at most 5% a week, 170-340 gems, shown on the pack card. M. server+shared. Q no.
- [ ] TRADING WORLDS = PLAYER-DRIVEN (owner 4 Dec) + EC9 = 5.11 stalls / vending / price board: players own and run trade hubs; spec docs/PLAN-TRADE-WORLDS.md. After EC1 + EC7. L. shared+server+three. Q fees, listing limits.
- [ ] EI-R4 GEAR AS BAG ITEMS + EI-R5 / EI-R6 scrolls (owner L19, "everything is an item"): only matter once things trade; build with EC7. M. shared. Q3, Q4 OWNER.
- [ ] CO-OP RUNS (owner 4 Dec, future): 2-3 players in the same crypt / mine run, own bag each, revive a friend; needs step() on the server. Spec first: docs/PLAN-COOP-RUNS.md; study docs/RESEARCH-PW-NETHERWORLD.md. L. shared+server+three.
- [~] L5 YOUR LAND AS A PLATE (docs/PLAN-LAND-PLATE.md; S1 + S2 + S4 built behind REALM_PLATE_ENABLED false / ?plate=1; owner 9 Dec: the land is for BUILDING AND FARMING, no people on it): next S3 migration; with FH-C. L1 one Lego-style baseplate everywhere rides on this. M. Q owner look.
- [ ] OWN NAMED HOTEL ROOMS (owner 7 Dec, "later, not for now"): a name picked from fixed words, no free text (IDEAS D13). L. server+shared. Q owner: safety.
- [ ] PK1 + F5-3 PARKOUR ON YOUR OWN LAND. Build on D13. Run a pretend tavern delivery from a start flag via checkpoints to a service bell. Test solo first, then visitor races after O9. No inventory loss or payout. M. shared+three, server for visitors. [Cubic Castles](https://store.steampowered.com/app/317470/Cubic_Castles/) inspired the build-and-run format.

## 6. TECH (small, keeps the game fast and safe)
- [~] AD2 SMALLER FIRST START (= 4.8; slice 1 done 9 Dec: PixiJS out of the 3D start set, 4,185 KB / 1,299 KB gzip): left = the realm code lazy behind a facade, precache the start set only and cache the rest on first use. M. three+ops. Q no.
- [ ] AD3 RETIRE THE 2D BUILD: stop building team-2d.html + voxel.html, then delete the 2D-only code once nothing 3D imports it (about 19,000 lines). M. three. Q owner: drop team-2d.html?
- [~] 2.9 PHONE QUALITY TIER (built, flag QUALITY_AUTO_ENABLED off): a real phone run, then the owner judges Medium. S. three. Q39.
- [~] 4.7 SHADOWS ONLY ON CHANGE: left = static / dynamic split (docs/PERF-2DEC.md). M. three. Q no.
- [ ] GS4 DENOMINATION GUARD: a test that no price / pill / quest / reward text uses the sized gem looks (owner rule GS1). S. client test. Q no.
- [ ] P6 NOTES.md DEDUPE: 3.3 MB, 208 headings more than once; keep the newest copy of each, 2D-only sections to docs/NOTES-2D-ARCHIVE.md, a heading index on top (no heading may be lost). S. docs.

## 7. MAYBE (twijfel: not scheduled; the owner picks, see KEUZE-14DEC; full old text in the archive)
3.27 perfect stir at the stove (cooking gets a skill moment like the pour) · 3.29 one follower pet earned by a deed (IDEAS O4) · IDEAS O1 pick your cat's coat · F5-4 / IDEAS J9 your own best-run ghost · C9 cogworks lite (plate, lever, bell, lamp) · L2e TOWN DISTRICTS (owner 4 Dec wish; a big rebuild of a square that works) · 3.14 storage chests + seed drawer (when the bag hurts) · FV8 crop quality silver / gold · F-TR8 squeak table (rowdy guest, hold to calm) · C8 level-up pick 1 of 3 · EI-R3 dye pots (no salvage) · WRITABLE SIGNS (owner 19 Nov; as pick-an-icon, no free text) · SM-1 hens and bees on the land · 3.19 GP4 crypt rune gate (3 keys open the stairs) · DEPTH M6 mine creatures · IDEAS M3 crypt puzzle rooms · IDEAS M7 a small boss per floor mood · IDEAS N4 clothes that show what you did · IDEAS N14 wings that flap · IDEAS R1 spring / summer / autumn skins · IDEAS U3 Hob shows the first ten minutes · IDEAS T2 silence at night · G5 tavern crest · LF16 light mood per place · WG9 pond pieces · SURVEYOR building jobs on (built, off) · MI-9 claw second shelf · IDEAS L5 the canary that warns of a cave-in.

## Owner actions and approvals
- Play 15 minutes on your own phone, best with a second phone (I1; also the Midwinter look and the 12-guest check). Then one evening with 2-3 friends while you watch (docs/team/PLAYTEST-WATCHLIST.md).
- Before BEACH persistence or FH-C migration, approve the required contracts and coordinate the release. Review D19 sound after a play pass.
- Supply a contact email for privacy and Play Store. Configure the three repository secrets if enabling P1. The 3D UI uses "coins" (Q87).
- Recommended answers to the older numbered questions count as accepted (4 Dec evening); the old list is in the archive, "OWNER QUESTIONS OPEN".

## FIXED OWNER DECISIONS (do not reopen without the owner)
- VISUAL DIRECTION (owner 15 Dec). Keep the current art style and water. Improve models and UI where a play check shows a readability or usability problem. Compare before and after at play zoom.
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
