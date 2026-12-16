# PocketBarrel · Five games, two rounds of play checks

[Build order and visual evidence](ROADMAP.md#team-priorities-for-15-dec) live in the central roadmap. Use this file as the play-test index.

## December 16 follow-up

[The solo queue](ROADMAP.md#solo-play-first) integrates twelve further experiments in the Growtopia, Pixel Worlds and Cubic Castles studies, plus tavern service and outfit proposals. Each links to existing work. Test alternate routes before introducing a reward.

## December 15 follow-up studies

Each study links sources, distinguishes player reports from verified behavior and gives five experiments with acceptance checks. Use [the roadmap](ROADMAP.md) for priorities. The 25 experiments here build on the 25 checks below. The land splice question, kitchen batch marker and one-world land hint are built. Test these in a continuous session alongside the remaining hypotheses.

| Study | First thing to try | What to watch |
| --- | --- | --- |
| [Travellers Rest](STUDY-TRAVELLERS-REST-15DEC.md) | Finish a dish on the second stove | Does the guide point to the ready batch? |
| [Growtopia](STUDY-GROWTOPIA-15DEC.md) | Cancel a new mix on land | Keep the seed and the original plant intact. |
| [Cubic Castles](STUDY-CUBIC-CASTLES-15DEC.md) | Follow the seed hint in one-world mode | Can the player reach the garden without a land pin? |
| [Habbo](STUDY-HABBO-15DEC.md) | Find a room from its street | Can a visitor describe the route back? |
| [Pixel Worlds](STUDY-PIXEL-WORLDS-15DEC.md) | Cast for the first time | Watch whether the player can choose a target unaided. |

The same seed errand crosses the first three studies. Run it once from the kitchen through town to the garden. Record the first instruction that fails, then test a single fix before adding UI.

## Working map · 15 Dec 2026

Use the task IDs in [ROADMAP.md](ROADMAP.md) for scheduling. These are design options and acceptance checks within existing tasks. The recipe clue and the D15 folded map are built. Other rows describe experiments or follow-up checks. The December 1 inventory below is historical.

Start with one evening in the tavern. A player runs out of turnips, finds the seed stall, comes back to a ready barrel and serves two friends. Watch where they hesitate. Fix a missed cue before adding another activity.

- **Now** means the team can check this in the current client or prototype it with existing data.
- **Next** means try it inside the named task when that task comes up.
- **Later** means a dependency or owner decision comes first. No additional reward, monetary change or public data is implied.

### Travellers Rest · Make service easy to read

[Service study](RESEARCH-DEEP-TRAVELLERS-REST.md) · [Visual study](RESEARCH-MEDIA-TRAVELLERS-REST.md) · [Kitchen pass](RESEARCH-KITCHEN-POLISH-15DEC.md) · [First-session observations](RESEARCH-FIVE-GAPS-B.md)

| Stage and task | PocketBarrel detail | Test in play |
| --- | --- | --- |
| Now · T14-2 | Keep the dry-bar prompt. The selected recipe now points to one missing ingredient without adding another button. | Start empty, follow the seed hint, harvest, return. The hint clears and the action works. |
| Now · KITCHEN | Check the existing ring and gold tick in silence. During the guide the pointer takes priority. Try subtle bubbles on an active barrel only if the states still look alike. | Place two together. Identify the ready barrel with sound off and confirm collection clears the rim. |
| Now · D15 | Two friends take turns talking over a folded map. The gesture stops when either places an order. | Trigger an order halfway through. At 360 px the chip and table must remain tappable. |
| Next · F-TR5 | A guest slides the vase to the free edge as a plate arrives. Reuse the tabletop placement and comfort limits. | Serve both sides during Midwinter. No plate clips a candle, no extra appeal appears. |
| Next · TW-NPC | A passer-by reads the closed sign. When open, sync one existing arrival with the walk from the square. | Toggle the door during approach. The doorway stays clear and the guest count does not increase twice. |

### Growtopia · Give discoveries a purpose

[Seed and social study](RESEARCH-DEEP-GROWTOPIA.md) · [Visual study](RESEARCH-MEDIA-GROWTOPIA.md) · [Five-game gaps](RESEARCH-FIVE-9DEC.md)

| Stage and task | PocketBarrel detail | Test in play |
| --- | --- | --- |
| Now · D21 | Choose a known tavern furnishing and compare its discovered splice pair with the current bag. Show the missing seed by name above the existing seed filter. | Try zero, one and two owned parents. An unknown pair must reveal neither name. Clear the selection without changing the hotbar. |
| Next · RL1 | On a rare piece's existing lineage view, draw attention to the oldest link the keeper has actually discovered. | Inspect before and after finding a parent. Keep later discoveries hidden and the item value unchanged. |
| Next · D15 | As an alternative to the map, a garden regular draws two familiar crops on a napkin. Use a flower when no known pair fits. | Test a fresh save and an experienced one. Never teach a hidden splice through the drawing. |
| Later · 5.7 | Alongside staff picks, try a quiet public room with an interesting use of tavern furniture. Rotate by exposure rather than spending. | Close the door between selection and travel. Remove the card and refuse entry. |
| Later · EC7 | Trade rules already clear both acceptances when an offer changes. Highlight just the changed count in the confirmation view. | Change one stack after agreement. Both players see the same delta and both must accept again. Keep behind EC1 and EC2. |

### Pixel Worlds · Connect a catch to a return visit

[Fishing and exploration](RESEARCH-DEEP-PIXEL-WORLDS.md) · [Visual study](RESEARCH-MEDIA-PIXEL-WORLDS.md) · [Activity depth](RESEARCH-DEPTH.md)

| Stage and task | PocketBarrel detail | Test in play |
| --- | --- | --- |
| Now · MI-12 | Use the same item text when inspecting a catch and opening it from the bag. Preserve the existing D14 record moment. | Compare the bottle, the key and an ordinary cork. Closing an inspection must never cast the rod. |
| Next · GA6 | On the existing catch card, feature one fish this week and compare with the player's all-time best. Show its aquarium use once owned. | Try a first catch, shorter repeat and new record. The weekly rotation cannot erase records or pay a prize. |
| Next · BEACH | During quiet water, keep the next wash time and show one available barter at the south arch. Nella has a reason to be there between tides. | Enter during the quiet half of the cycle. Trade a fished item and verify Travel did not generate loot. |
| Later · D25 | After BEACH exists, try a few damp cat prints leading to the tavern rug. Keep this local to the current visit. | Leave mid-trail. On return there are no old prints, timers or extra drops. |
| Later · FPW5 | Before sending a problem report, preview the room shot with chat and names hidden. | Open chat, preview and cancel. Check that the preview hides both and no report leaves the device. |

### Cubic Castles · Make builds readable and playable

[Realm study](RESEARCH-DEEP-CUBIC-CASTLES.md) · [Visual study](RESEARCH-MEDIA-CUBIC-CASTLES.md) · [Course ideas](RESEARCH-FIVE-9DEC.md)

| Stage and task | PocketBarrel detail | Test in play |
| --- | --- | --- |
| Now · D16 / W-B4 | Walk behind a stack. If the builder disappears, soften only the obstructing section in the camera view. | Walk behind three blocks and rotate. Restore the original material when clear. The selected build cell stays exact. |
| Next · BV1 | Preview three adjoining roof tiles at the stall so a builder can see the seams before buying a tavern roof. | Rotate clay, slate and thatch. Exiting preview leaves the wallet and inventory untouched. |
| Next · PK1 | Carry a pretend tavern order over the existing course pattern from flag through checkpoints to the service bell. | Miss a jump and resume at the last checkpoint. No real dish is consumed or lost. Try solo before visitor races. |
| Next · D28 | Echo a three-lantern sequence from the bell tower in the square. Use position as well as colour. | Play with sound muted and join midway. The active lanterns show the current step. NPCs never count as real visitors. |
| Later · BW1 | Give each contest entrant the same framed view of their build. Hide totals until voting ends. | Compare two very different builds at the same zoom. Verify the frame and absence of popularity cues on both. |

### Habbo · Let rooms tell visitors something

[Room and social study](RESEARCH-DEEP-HABBO.md) · [Visual study](RESEARCH-MEDIA-HABBO.md) · [Visit checks](RESEARCH-FIVE-GAPS-A.md)

| Stage and task | PocketBarrel detail | Test in play |
| --- | --- | --- |
| Now · D15 | A seated guest sketches a nearby piece of decor. Try this instead of the map where a guest sits alone. | Remove the piece while the guest draws. The sketch ends cleanly and ordering still works. |
| Next · SQ13 | Let one visible music note answer nearby bandstand emotes. Match the visual language of the tavern stage. | Test muted and walk out of range. Several simultaneous emotes should never flood the screen. |
| Later · O5 | Revisit a recent hotel room from reception using the planned visit log. Always recheck the door. | Close the room or block the visitor after the first visit. A stale entry never grants access. |
| Later · F8 | Pin one earned badge with a preset caption explaining how the keeper earned it. | Try an unearned badge and a changed save. Hide invalid choices and allow no free text. |
| Later · 5.8 | A host runs a picture quiz about tavern ingredients. Guests point at a picture to answer. | Join late, leave early and rejoin. No stakes, wallet movement or compulsory reward. Wait for 5.3. |

### What to leave out

The map, napkin and sketch are alternatives for the same D15 moment. Test the map first. Keep the existing water, lighting, rounded models and pixel icons. Skip paid boosts, duplicate fishing boards, daily penalties, public trade shortcuts and any feature that needs another permanent HUD control for a rare interaction.

---

## 1 Dec snapshot. COMBO COVERAGE: what we took from the five games, and what is still missing (combo planner, 1 Dec 2026)

Owner (1 Dec): "I want a LOT from all those games in this game; do what is best for the whole game."
Patterns only. Every name, art piece and number below is ORIGINAL; nothing is copied from any of the five games. No gambling, no streaks, no expiry, no paid chance (CLAUDE.md 13).
Sources: ROADMAP COMBO ROADMAP, PLAN-BUILD-ORDER (ids like 2.13), OWNER-DECISIONS (Q = owner question), the RESEARCH-* studies, PLAN-BLOCKS-CUBIC, PLAN-FUN-MINIGAMES, PLAN-ONE-WORLD.
Status words: DONE = found in code or data (file named); PLANNED = a doc and usually a build-order id exist, not built; MISSING = no plan, or only a research row. "Checked" = grepped in shared/ and client/src/three on 1 Dec (grep of weather, wrench, inspect, rowdy, season, perk, mannequin, curio, checkpoint, badge, warp, guild, faction found nothing in code or data).
Manager rule used everywhere: every new thing must feed the TAVERN (menu, seats, looks, renown or a guest moment).

## 1. THE FIVE GAMES, FEATURE BY FEATURE

### 1.1 Travellers Rest (the tavern is the heart)
| # | Signature feeling | Status in PocketBarrel |
|---|---|---|
| 1 | Run the bar yourself: pour, serve, guests wait | DONE: pour.ts, tray.ts, taps.ts, guests.ts (hold-to-pour, perfect window tip) |
| 2 | Brewing and ageing barrels, a cellar | DONE: brewing.ts, casks.ts, cellar.ts (vintage and reserve tiers) |
| 3 | Cooking and a menu you set | DONE: cooking.ts, menuEdit.ts, stash.ts (hatch), food.json |
| 4 | Decor and comfort change how guests feel; copies count less | DONE: appeal.ts, seatComfort.ts, houseBonus.ts (halving copies) |
| 5 | Reputation and unlocks | DONE: renown.ts + renown.json (6 ranks, guest limit grows, gifts) |
| 6 | Recipes with modifier ingredients, menu breadth | DONE: slotRecipes.ts + slotRecipes.json, variety bonus in houseBonus.ts |
| 7 | Orders and trends | DONE: commissions.ts (board, day caps), cravings.ts (weekly, shown ahead) |
| 8 | A busy-evening rush with a payoff | DONE: tavernNight.ts (bell, last round, night card); PLANNED: "why" lines 2.7 |
| 9 | Guests with moods and scenes (rowdy, singers, VIP) | MISSING: no loud singer, no named notable guest (study TR 1.5, 1.7; idea TC 11, 12) |
| 10 | Hired staff and automation | MISSING: no staff rules ("staff" in code is only the bar's staff zone). Study TR 1.8, idea TC 13 |
| 11 | Crafting chains: press, grinder, smokehouse | MISSING: forge makes bars only; no flour, oil or syrup. Idea TC 16 |
| 12 | Guest rooms to rent, haggling | MISSING: no upstairs rooms. Idea TC 10 |
| 13 | Day/night, hearth and warmth matter | PARTLY: lighting exists; the hearth gives no bonus and burns nothing. Idea TC 6 |
| 14 | Seasons and festivals | PLANNED: 2.12 Midwinter (thin), 3.11 festival frame v2; no season code |
| 15 | Tavern Vision (see what needs you) | PARTLY: service tags (three/tavern/serviceTags3d.ts) and edge chips; no single "eye" view. Idea TC 14 |

### 1.2 Growtopia (seeds, splicing, showing off)
| # | Signature feeling | Status |
|---|---|---|
| 1 | Plant a seed, punch the tree, blocks pop out | DONE: farm.ts, roomDrops.ts (drops fly to the bag, SAVE 46) |
| 2 | Splicing two seeds into a new one | DONE: splice.ts, spliceRule.ts (general rule + special recipes), spliceAsk.ts |
| 3 | Seeds multiply, a farm can grow | DONE: basic terrain seed ratio 1.1 (K2 fix, option B) |
| 4 | A recipe book that fills itself | PARTLY: Book exists (book.ts, bookRewards.json); splice silhouettes and "you could find this" glow only as study GP 6, no build id |
| 5 | Wrench / inspect a block for info | MISSING in the world (the bag item card 3.15 is built; no tap-to-inspect). GP 5 |
| 6 | Hardness, crack stages, hit sounds | PLANNED: 2.6 + 2.17 (voices, pitch, cracks); hit bar and exact ghost done (K0) |
| 7 | Own world and a lock, access levels | PLANNED, server: 5.1 (realm first, PLAN-BLOCKS-CUBIC B1) |
| 8 | Vending machines and stalls with anti-scam rules | MISSING, server (GP 21, 22), after items are server-owned |
| 9 | Weather machines, a world that looks like yours | MISSING (no weather anywhere) |
| 10 | Consumables: fireworks, confetti, buffs | MISSING as toys; dish buffs exist only in the dungeon (dungeon/step.ts FoodBuff); realm buffs PLANNED K3 (GP 7) |
| 11 | Clothes and a look that shows who you are | DONE: clothing.json (44), hats.ts, three/charMaker; look-swap bench only a research row (GP 17) |
| 12 | Parkour worlds, timed courses | PLANNED: K4 parkour kit, needs a jump (PLAN-BLOCKS-CUBIC B3, owner Q52) |
| 13 | Dropping items, drop parties | DONE solo (Drop button, DROP_LIFE_MS); server party PLANNED K2 |
| 14 | Trade and a player economy | PLANNED, server: 5.4 (all items tradeable, owner 30 Nov) |
| 15 | Quests, dailies, events | DONE: quests.json (44 ids, dailies, no streak), 4 festivals; PLANNED 3.11, 3.12 |

### 1.3 Pixel Worlds (every activity pays, runs with a goal)
| # | Signature feeling | Status |
|---|---|---|
| 1 | Mining with a tool and a depth | DONE: dig mine (shared/src/dungeon/mineGen.ts, three/mine); PLANNED: cave floors (PLAN-MINE-CAVES), 3.5 lift |
| 2 | Nether / dungeon with keys and a boss | PLANNED: 3.2 crypt round 2; rune gate (ROADMAP K3, GP 10) has no build id |
| 3 | Fishing as its own skill | DONE: fishing.ts (reel), fish records; PLANNED 3.9, 3.10 |
| 4 | Farming and crafting | DONE: farm.ts, crafting.ts, forge.ts |
| 5 | Pets that follow and help | PARTLY: a cat exists (pet.ts, petWorld.ts, three/cat); no treats, no help. Idea TC 25 |
| 6 | Skill levels with perks | DONE: skills.ts (92-node tree, 7 branches); no pick-1-of-3 at level-up (TC 15) |
| 7 | Factions, guilds | MISSING, server |
| 8 | Collectibles and an everything-book | DONE: book.ts and Book rewards |
| 9 | Pick-your-mood parity (all loops pay alike) | PLANNED: GP 12 mood parity gate (a balance test), no id |
| 10 | Trade badges and roles shown to others | MISSING (GP 9: skill branches as visible trades) |
| 11 | Dailies, world of the day | DONE dailies; featured realms MISSING, server |
| 12 | Gems and small pops on every action | DONE: gems.ts, gem drops, drop glow and chime (K0) |
| 13 | PvP and battles | REJECTED for now (wager risk, not our loop) |

### 1.4 Cubic Castles (your own block realm, blocks that DO things)
| # | Signature feeling | Status |
|---|---|---|
| 1 | Place blocks anywhere in a free realm | PLANNED: B1-B3 (PLAN-BLOCKS-CUBIC, owner Q52). Today rooms, 3 high (BLOCK_STACK_MAX 3) |
| 2 | Hop and climb stairs, ledges | PARTLY: stairs.ts + three/blocks/stairGeo.ts done; no jump (Q11 deferred) |
| 3 | Crafting from a tool station | DONE: crafting.ts, recipes.json; station picking only TC 15 |
| 4 | Warp doors, portals between realms | PARTLY: One Inn doors / Worlds (innDoors.ts, three/room/doors3d.ts); warp treat MISSING (server) |
| 5 | Interactive blocks: bumper, song, bell, prize dispenser | PLANNED: Q28 toy blocks (3.17), no code yet |
| 6 | Player-made games (parkour, mazes) | PLANNED: F1-F4 minigames (2.16), parkour K4; Cogworks MISSING |
| 7 | Realm showcase, featured realms | MISSING, server (GP 19, HB 14) |
| 8 | Quests from NPCs, a starter story | PARTLY: guideV2 + commissions; Patron Tales PLANNED (3.18) |
| 9 | Cubits pop out of broken things | DONE: room drops pop and fly (roomDrops.ts) |
| 10 | Pets, mounts, vehicles | MISSING (cat only) |
| 11 | Cut-away camera, see yourself behind blocks | PLANNED: 4.1 + B4 fade (no fade code today) |
| 12 | Perks per level | MISSING (see Pixel Worlds 6) |

### 1.5 Habbo (rooms with a use, safe trading, being seen)
| # | Signature feeling | Status |
|---|---|---|
| 1 | Your room, furniture of every kind | DONE: 119 furniture, build mode (three/build), placing.ts |
| 2 | Emotes, waving, dancing | PARTLY: emotes.ts (5 emotes) exists, 2D only; no emote UI under three/ |
| 3 | Chat bubbles | PARTLY: chat.ts clean-up exists; guests talk (npcTalk.ts, npcLines.json); no player chat (server) |
| 4 | Wired furni: levers, plates, timers | MISSING: Cogworks (HB 9) |
| 5 | Room purpose: cafe, game hall, gallery | MISSING (HB 11) |
| 6 | Trade window that cannot scam | PLANNED, server: 5.4 handshake table (HB 1) |
| 7 | Rare furni | PARTLY: ranks and drops (rarityView.ts), renown gifts as real furniture; no limited items by design |
| 8 | Badges | MISSING |
| 9 | Room ratings, featured rooms | MISSING, server (HB 14, 15) |
| 10 | Pets | PARTLY: cat only |
| 11 | Room games (darts, dice, bowling) | PARTLY: pastimes.ts (darts, dice, no money); PLANNED F2 bowling and mug tower |
| 12 | Photos and sharing | MISSING |
| 13 | Events hosted in a room | MISSING, server; no-chance prize rule PLANNED 5.3 |
| 14 | Safe moderation, no real-money | PLANNED 5.1; money rule fixed (CLAUDE.md 13) |

## 2. THE MISSING LIST, RANKED (fun for our game per effort; tavern first)
Size: S under a day, M a few days, L a week+. Lanes as in PLAN-BUILD-ORDER (L-S one coder on shared/ + api, L-3D three/ files, L-ART art).
| Rank | Missing | Our ORIGINAL twist | Size | Solo / server | Feeds the tavern |
|---|---|---|---|---|---|
| 1 | INSPECT (Growtopia wrench) | "Lantern Glass": a second hand tool; tap a block, plant, guest or piece for a small card (rank, grow time, seat comfort, made from, what the guest wants). Never a weapon | S | solo | explains seat glow, recipes and wishes, so players tune the tavern |
| 2 | EMOTES + PHRASE WHEEL in 3D (Habbo) | Wire the 5 emotes to the 3D avatar, add a ring of 8 preset lines ("cheers!", "one more round!"); guests answer with a cheer | S | solo (the wheel is also safe chat later) | a perfect pour or night end can trigger a toast; the room feels alive |
| 3 | TOY BLOCKS (Cubic bumper, song block) | Song block (guests hum), spring cushion, bell, lantern; decided Q28, never dice | M | solo | guests walk to them and react; appeal and renown fuel |
| 4 | PRESS AND MILL (TR chains, Cubic extractor) | A slow station turns crops into flour, oil, syrup that better dishes and brews use; free-slot recipes already accept any root | M | solo, balance gate | menu depth; spliced crops matter more |
| 5 | SHOWCASE PIECES (Growtopia display, Habbo trophy) | Mannequin, curio shelf, Collection Hall pedestals for Book finds, a wall plaque for record fish | S-M | solo, visits later | looks and renown: the tavern shows your finds |
| 6 | LOUD SINGER + NOTABLE GUEST (TR rowdy, VIP) | A guest starts a song: tap to join (cheer, tip at that table) or hush; never blocks service. At renown ranks a named traveller is announced on the chalkboard and wants one variant | S-M | solo | a direct guest moment; shapes the night |
| 7 | TAVERN POSTCARD (Habbo photo) | One tap frames the tavern as a postcard with name, renown rank and date, saved as a file; no upload | S | solo | showing off the tavern, the first thing the owner can share |
| 8 | LEVEL-UP PICK 1 OF 3 (Cubic perks) | At some levels choose a STATION (press, grinder, smokehouse), a recipe page or a cosmetic; data in skills.json plus a small card | M | solo | stations open the kitchen and bar chains (pairs with rank 4) |
| 9 | COGWORKS LITE (Habbo wired) | Plate, lever, bell, lantern, timer linked by two taps and a visible cord; no item or money moves, never traps an avatar. A lever calls last round; a plate greets guests | M | solo | tricks for the tavern and parlour; builds on two-state showpieces |
| 10 | HIRED HANDS THAT FETCH (TR staff) | A hand refills taps and the hatch from the bag; never pours or hands over (that is the fun). 2 traits, paid per task in gems | M-L | solo | frees the player on big nights; needs a balance gate |
| 11 | WEATHER VANE + HEARTH NIGHT (Growtopia weather, TR warmth) | A weathercock sets rain or snow outside the windows (mood only); a lit hearth burning wood adds a small capped comfort in the evening | S-M | solo | cosy look; realm wood gets a use |
| 12 | TRADE BADGES (Pixel Worlds roles, Habbo badges) | The 7 skill branches show as trades (Brewer, Cook, Grower, Angler, Miner, Delver, Builder) with a level; each level a cosmetic (apron trim, rod charm) shown on the player chip | S-M | solo | brewer and cook levels show on your apron |
| 13 | FESTIVAL CRACKERS (Growtopia consumables) | A cracker or lantern you set off: confetti, sparks, a cheer from guests; made from tavern goods, cosmetic only | S | solo | flourish for the night card and festivals |
| 14 | PET TREATS (Cubic and Pixel Worlds pets) | The cat grows a special coat by eating dishes YOU cooked and sometimes sniffs out a find; no care meters. Needs the cat art first | M | solo | kitchen output used; a living mascot |
| 15 | HOUSE PURPOSE (Habbo room types) | Pick Alehouse, Gallery or Game Hall for a room; matching pieces unlock a sign and a guest behaviour | M | solo | hotel rooms get a job that backs the tavern |
| 16 | GUEST ROOMS + HAGGLE (TR rentals) | Upstairs rooms you furnish; a traveller haggles with the pour timing | L | solo | direct; after the renown ladder is felt |
| 17 | MELT-DOWN / LOOK-SWAP BENCH | Spare clothes become thread or dye, or keep one piece's stats and wear another's look | S-M | solo | uses dead-end spares |
| 18 | RUNE GATE (Pixel Worlds nether keys) | 3 rune keys per crypt floor open the stairs, HUD 0/3 (ROADMAP K3, no id; fold into 3.2) | M | solo | crypt loot feeds the menu |
| 19 | FIRST EVENING WALK (Habbo showcase houses) | After the guide, a tour of 3 hand-built houses, each shows one idea, ends with "copy this blueprint" | M | solo | teaches decor that matters |
| 20 | SERVER GROUP: realm showcase board and ratings, vending stall, handshake trade, companies (factions), room events, visit stamps, mentor mark | RESEARCH-HABBO 5, GROWTOPIA 3 (#19-#27) | L each | SERVER | only after 5.1 protections |

Why this order: ranks 1-7 are small, solo, and make the tavern readable or alive; 8-12 add depth and need numbers; 13-19 later; 20 waits for the server (WAVE 5). Rank 1 is cheapest: the card data exists (client/src/ui/itemCard.ts + itemLinks.ts).

## 3. WHAT NEEDS THE OWNER (nothing is built on these before a yes)
- Fixed rules: ranks 1-7 change none (stack of 3 and rooms stay). Rank 8 touches the skill tree; keep the 38-point cap by making picks stations, not points.
- Numbers: hired hands pay (10), hearth comfort cap (11), press and mill balance (4): each needs a balance.ts gate and an owner yes.
- Money: no pick costs real money and none sells gems or packs for it. Toy blocks (3), the claw and every minigame stay chance-free (Q28, Q49).
- Server: rank 20 only. Anything moving items between players waits for 5.1 and 5.4 (protections first).
- Safety: the postcard (7) must show no chat and no other players' names; badges (12) and the showcase board (20) need moderation before visitors see them.
- Tester: after each lane, check a new thing does not cover the room and the tavern share of a first session stays high (Q46).

## 4. ALREADY STRONG (do not redo)
Tavern loop, splicing and multiplying seeds, drops with a magnet, the skill tree, renown, commissions and cravings, tavern nights, cellar tiers, stairs, mine and crypt, fishing with records, pack fairness rules, the cat. They cover most of Travellers Rest and the farm half of Growtopia. The big gaps are the block REALM (Cubic Castles; B1-B7, owner decided yes), social and trade (server), and life in the room (emotes, toys, inspect).
