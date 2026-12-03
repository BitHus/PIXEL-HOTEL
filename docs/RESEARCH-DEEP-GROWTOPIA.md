# RESEARCH: Growtopia, second deep pass (researcher, 1 Dec 2026)

Builds on docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md (30 Nov, sources S1-S21 there; cited here as [prior Sn]). Not repeated: world locks, vending rules, postmortem, role minigame tiers, season events. Checked against PLAN-BUILD-ORDER, COMBO-COVERAGE, PLAN-REALM-B1, PLAN-BLOCKS-CUBIC and shared/ (grep).

## 0. Method and honesty
- This pass: 8 web searches. Search worked; PAGE FETCHES FAILED (growtopiawiki.com and growtopia.fandom.com do not resolve in this session; they would have to be allowed in the session network settings). Every fact below is a search snippet or [memory]. Where I have no source I say so; I invented no numbers.
- Tags: [W1..] = search result (list below), [prior Sn], [M] = memory, not verified.
- W1 [Rarity page](https://growtopia.fandom.com/wiki/Rarity); W2 [Weather Machine - Heatwave](https://growtopia.fandom.com/wiki/Weather_Machine_-_Heatwave); W3 [Weather Machine - Background](https://growtopia.fandom.com/wiki/Weather_Machine_-_Background); W4 [Infinity Weather Machine list](https://growtopia.fandom.com/wiki/Infinity_Weather_Machine); W5 [Growtopia Store](https://growtopiawiki.com/w/Growtopia_Store) (Grow Spray Fertilizer); W6 [Growtoken / Grow Pass](https://growtopia.fandom.com/wiki/Growtoken); W7 [Ghost Hunter's Crate](https://growtopia.fandom.com/wiki/Ghost_Hunter%27s_Crate) and [Eldritch Flame](https://growtopia.fandom.com/wiki/Eldritch_Flame); W8 [Door category](https://growtopia.fandom.com/wiki/Door_(block_category)); W9 [Gamezebo beginner guide](https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/) (doors, portals); W10 [Ubisoft news](https://news.ubisoft.com/en-gb/article/3tCqgdSlsYhmaKvKl4vz3v/growtopia-creativity-abounds-in-ubisofts-mmo) (splice tips, world lock); W11 [XP page](https://growtopiawiki.com/w/XP); W12 [STOPDONTDROP scam world](https://growtopiawiki.com/w/STOPDONTDROP); W13 [GamersDecide critique](https://gamersdecide.com/articles/why-growtopia-is-bad); W14 [Massing guide](https://gameplay.tips/guides/growtopia-quick-guide-to-massing.html) (in results, not read).

## 1. FINDINGS
### 1.1 Splicing depth
- Rarity of a splice result = the SUM of the rarities of its components (Dirt 1 + Cave Background 1 -> Door, rarity 2); more steps = higher rarity; special items sit outside the scale [W1]. So rarity doubles as a visible "how deep is this lineage" number.
- Grow time is driven by rarity, as are gem drops [W1]. One extreme example: a rarity-59 item lists 2 d 9 h 32 m 29 s [W1, Unearthly Chemical]. The formula page was not fetched; [prior S6] has dirt = 31 s, and my memory formula [now verified 3 Dec, see R7] rarity^3 + 30 x rarity fits 31 s ([M], unverified at rarity 59).
- Recipe tree shape [prior S8, W10]: any two eligible seeds; a failure only says "cannot be spliced"; the wiki groups recipes in tier bands 1-5, 6-10, 11-17. Discovery happens OUT OF GAME: the official article tells players to keep their own record of attempts and to look recipes up online [W10]. Lesson: the experiment loop is loved; note-keeping is a chore the game never does for you.
- "Massing" = growing huge numbers of cheap trees to climb the tiers [prior 1.2, W14]. For veterans the grind is the point, and also the complaint (tedium).
### 1.2 Consumables and boosters
- Grow Spray Fertilizer (store) ages a tree by 1 hour [W5]. Speed-ups are SOLD for money: the pay-to-skip pattern we ban.
- Ghost Jars / Ghost Charms are consumables of a seasonal monster hunt, sold in crates [W7]; Eldritch Flame sets fires in ANOTHER player's world [W7]: consumables that hit others are the griefing source. We keep only self-safe ones.
- Fireworks, confetti, buffs: no source found this pass [M: toys and short buffs exist].
### 1.3 World tools (doors, portals, weather, backgrounds, signs)
- Doors: can be named, set to EXIT (to the world menu); linking two doors makes a portal for fast travel in your own world [W8, W9]. A very short door ID lets strangers warp straight in [W8]: warp targets need an access rule.
- Weather machines: Background fills the whole world with a chosen background block, 150,000 gems in the store [W3]; Heatwave lets anyone with access set the sky haze RGB, one per world, cannot be destroyed (smashing returns it to the bag), not sold, from SummerFest 2016 [W2]; the Infinity list names permanent non-purchasable ones (Stargazing, Frozen Cliffs ...) [W4]. Lesson: a one-per-world sky choice is a strong cosmetic status piece; for us a long-goal reward is cheaper than a price.
- Lighting, signs, music blocks: no source found [M: signs hold text, music blocks play notes]. Our tunes.json and C3 song block already cover music.
### 1.4 Roles, quests, long goals
- Role xp and perks [prior S9-S11]; this pass only found an untrusted generic planner. Level 50 gives a Mini Growtopian; level 50 plus 730 days played gives a Mini-You; level 100 completes an Epic Quest [W11]. Lesson: rewards tied to TIME PLAYED (not purchasable) are what long-lived players show off.
- Daily quest / life goals / achievements: [prior S12, S13], not re-fetched.
### 1.5 Monetisation as it shapes play
- Grow Pass with Growtokens and Grow Vouchers; the Royal tier pays points faster [W6]. Not copied (CLAUDE.md 13).
### 1.6 Abuse and what players hate
- Drop scams, "middleman" scams, casinos, trade worlds [W12, W13]; the wiki keeps a SCAM-EDUCATION world, so scams are common enough to need teaching [W12]. Players say reports are unevenly handled [W13]. [prior S1] holds the infinite-gem recycle and dupe stories.
- Veterans love friends, events, building, parkour [prior 1.11]; they quit when the economy or events go stale. New angle: compounding effort (massing) is loved, its note-keeping and repetition are not.

## 2. WHAT POCKETBARREL HAS (verified by grep)
| Growtopia thing | Ours |
|---|---|
| Splice any two, special + rule recipes | DONE: shared/src/spliceRule.ts + data/splice.json (name + hint per special recipe); no result tiers; recipe notebook only PARTLY (COMBO 1.2 #4) |
| Grow time by rarity | PARTLY: SEED_GROW_MS has 4 buckets (config/farm.ts:38); SPLICE_BONUS_MS 60 s |
| Fertilizer / speed-up | MISSING (grep weather/fertili/speed in shared/src: only mine/dungeon hits) |
| Weather / background machine | MISSING; C11 weather vane is mood-only, 4.6 light presets are art |
| Portals / door links | PARTLY: One Inn doors (innDoors.ts); no player-linked pair |
| Role minigame with quality tiers | PARTLY: pour has a perfect window (pour.ts); stove has none (research row GP 8 only, no build id) |
| Anti-dupe | PLANNED 5.4 + GP 24 snapshots; no pure conservation check on ledger.ts |
| Returning events | 4 festivals; PLANNED 3.11; "each return adds one thing" only a research row (GP 26) |

## 3. BUILD FOR POCKETBARREL (originals; none is in PLAN-BUILD-ORDER or COMBO-COVERAGE)
Sizes: S under a day, M a few days, L a week. L-S = shared coder, L-3D = three/ coder. All numbers are PROPOSALS for the owner.

### D-GT1 SEED NOTEBOOK (splice ledger + lineage depth)  M
- Player: each splice result is written on a notebook page with its two parents; unfound special recipes show silhouettes; when the bag holds both halves of an unfound special recipe its page glows ("you could try this"). A DEPTH number (1 = plain seed, +1 per splice generation) shows on the item card.
- Rules: shared/src/spliceNotebook.ts (pure: pageFor(pair), couldTry(bag, notebook), depthOf(seedId, notebook)); data = existing splice.json plus a derived pair index; Player.notebook { found: pairKey[], depth: Record<seedId, n> } (depth stored at first discovery; a drop-only seed is depth 0). Depth is DISPLAY first; D-GT2 may read it. General-rule results never glow, only special-recipe halves.
- Balance gate: none (no money); test that the glow never fires for general-rule pairs.
- Files: spliceNotebook.ts + test; ui Book tab "Notebook"; three/ item card line.
- Save: SAVE bump (optional Player.notebook, backfilled from Book entries). Tavern feed: unlocks the drink and dish seeds for barrel and stove. Order: after 3.15 follow-up, before B3 farm scale; no realm needed.

### D-GT2 TIER TIMES (grow time by depth inside a rank)  S
- Player: a deeper lineage grows a bit longer, so splice chains have a ladder (rarity sum drives grow time [W1]).
- Rules: growMsOf(seed, depth) = SEED_GROW_MS[rank] x (1 + GROW_DEPTH_STEP x min(depth, GROW_DEPTH_MAX)); PROPOSAL step 0.15, max 6 (at most x1.9). Yield and seed-back unchanged (so only time rises).
- Balance gate: extend balance.ts: non-basic seed ratio stays under 0.85, gems per hour inside BALANCE_TARGETS.
- Files: shared/src/farm.ts (growMsOf) + test. Save: none (depth from D-GT1; none = depth 0 = today). Order: right after D-GT1. Owner Q1.

### D-GT3 MASH COMPOST (tavern waste feeds the farm)  M
- Player: brewing and cooking leave spent mash and scraps in a bin in the kitchen; carry it to a plant and spread it: that plant gets a headstart.
- Rules: shared/src/compost.ts: bin fills 1 per brew collected, 1 per 2 dishes (COMPOST_BIN_MAX 12); item `compost`; applying to a growing plant moves plantedAt back by COMPOST_ADVANCE (PROPOSAL 25% of that plant's grow time, once per plant, never on legendary). Ledger 'compost'. Not sold by any NPC; tradeable later like every item.
- Balance gate: a full bin per hour raises plant output under 8% in the mixed-hour sim (tools/simulate-economy.ts); gems unchanged.
- Files: compost.ts + test; furniture `scrap_bin` (placeIn shop); three/ bin model + sprinkle fx; farm tap with item. Save: SAVE bump (TavernState.compostBin, optional plant.boosted). Tavern feed: gives the kitchen a farm-side payoff. Order: after 2.7; rooms first, realm with B1 S2. Contrast: Growtopia sells a 1-hour age-up for money [W5]; ours is earned by serving. Owner Q2.

### D-GT4 PERFECT STIR (cooking timing, quality tiers)  M
- Player: the stove has a stir ring like the pour gauge; hold to stir, release in the green band. Plain / Hearty (perfect) / Feast (perfect twice in a row). Quality changes the tip and the dish tag; the dish is never lost (Growtopia cooking has quality tiers [prior S11]).
- Rules: shared/src/stir.ts (clone the pour.ts shape: stirFill(heldMs), STIR_PERFECT_RANGE 0.85-1.15 PROPOSAL); TavernState.cooks entry gets optional quality; tip 10% (hearty) / 20% (feast) of price, hard-capped by the existing house bonus cap max(1, floor(price / 5)). XP +1 per perfect.
- Balance gate: balanceTavernDeep: tip stays inside the house bonus cap; gold-share gates unchanged; never stirring loses nothing.
- Files: stir.ts + test; cooking.ts hook; three/tavern stove gauge (reuse the pourFx pattern), audio tick. Save: optional cook.quality, SAVE bump. Order: wave 3 tavern slot, near C4.

### D-GT5 WAYSTONE PAIR (warp inside your realm)  M
- Player: craft two waystones, put one by the tavern door and one at the farm edge; step on one, arrive at the other after 1 s with a swirl. Names from a fixed list.
- Rules: shared/src/realm/waystone.ts: Waystone { id, cell, pairId }, steppedOn(body, stones) -> target; WAYSTONE_COOLDOWN_MS 10 s, WAYSTONE_MAX_PAIRS 3 (PROPOSALS); never lands inside a block (walk.ts standCell). Online: a visitor never warps through YOUR stones (short door IDs let strangers in [W8]).
- Balance gate: none (moves the player, not items); recipe 6 stone + 2 cloth in recipes.json.
- Files: waystone.ts + test, recipes.json, three/realm/waystone3d.ts. Save: rides the realm SAVE (RealmState.waystones) if added in B1 S2, else a small bump. Tavern feed: crops, ore and fish back to the kitchen in seconds on a 64-wide realm. Order: after B1 S3, with 3.17. Owner Q3.

### D-GT6 WINDOW VIEWS (per-room sky and backdrop choice)  S-M
- Player: a window piece lets you choose what the glass shows: dusk hills, snowy village, harbour, starry night, orchard. One per room; unlocked by Book rewards and renown ranks, never bought or in packs (one-per-world sky machines as status [W2, W3]).
- Rules: shared/src/windowView.ts + data/windowViews.json (id, unlock rule, light preset id); roomView(room); at most 1 per room; appeal +1 as decor (existing appeal rules).
- Balance gate: appeal cap unchanged (test).
- Files: windowView.ts + test; three/room window glass + light preset (shares 4.6); optional Room.view. Save: SAVE bump. Tavern feed: appeal and evening mood. Order: after 4.6; same window as C11. Owner Q3.

### D-GT7 LEDGER CONSERVATION AUDIT (anti-dupe)  S
- Player: invisible; the game proves nothing appeared from nowhere.
- Rules: shared/src/ledgerAudit.ts (pure): auditConservation(player, ledger) sums each item and currency from allowed sources (start, drops, crafts, harvest, packs, quests ...) minus sinks (cook, tap, brew ...) and compares with holdings (bag, rooms, taps, stash, drops, realm); a mismatch lists ids and amounts. Every ledger reason (ledger.ts applyChange is the one path) needs an audit class, enforced by a test that fails on a new unclassed reason. Server: nightly job; a mismatch freezes trades of that item (per-item kill switch, GP 24).
- Balance gate: n/a. Tests: fuzz random actions on a seed, audit stays 0; folded ledger (quests.folded counters past 2500 entries) tested.
- Files: ledgerAudit.ts + test, a Debug view line. Save: none. Order: any time in wave 1-2; required before 5.4. Why: one infinite-gem recycle bug "wrecked the economy" [prior S1].

### D-GT8 RETURNING FESTIVALS AND THE ALMANAC  M
- Player: an Almanac page lists the festivals, when each returns, which older items stay craftable and the ONE new thing this year (recipe or mechanic). No countdown pushing buying (veterans resent recolour recycling [prior 1.10, 1.11]).
- Rules: festivals data gets { year, newThing, keeps[] }; shared/src/almanac.ts almanacPage(now) pure; a test that every returning festival lists at least one newThing (the rule is a test, not a promise).
- Files: almanac.ts + test, ui Almanac panel (More menu). Save: none (derived). Order: with 3.11.

### D-GT9 BOTANIST GUEST (rare traveller paying in recipe hints)  S-M
- Player: now and then a named traveller asks for one specific dish. Served, she leaves a notebook page: one half of an unfound special recipe plus a nudge. Shown on the chalkboard like the notable guests of C6.
- Rules: shared/src/botanist.ts: appears from renown rank "Warm stop", at most once per BOTANIST_COOLDOWN_MS 3 days real time (PROPOSAL); picks a dish from the menu; hint from D-GT1's unfound list in fixed order; no gems, no gold, no chance in the reward. Ledger 'hint'.
- Balance gate: none. Tests: never repeats a found recipe; deterministic with a seed.
- Files: botanist.ts + test, tavern guest slot, three/guests3d look (npcRoles). Save: optional TavernState.botanistAt. Order: after C6 and D-GT1.

### D-GT10 PLANTER BOX (massing for phones)  M
- Player: a box block holds a 3 x 3 patch of one seed: one tap plants nine, one tap harvests every ripe one; same drop maths, popped as one pile. The phone-friendly massing.
- Rules: shared/src/plantBox.ts: box { cells 9, seedId }, plantAll, harvestAll; counts as 9 plants against PLANTS_ROOM_CAP / REALM_PLANT_CAP (PROPOSAL, caps stay honest); yields and gems exactly the single-plant rules; splicing single-plant only.
- Balance gate: test that nine box plants equal nine single plants in drops and gems; no new gem path.
- Files: plantBox.ts + test; furniture/blocks json; three/ box with 9 sprouts (one instanced mesh). Save: SAVE bump. Tavern feed: crops in bulk for stove and barrel. Order: after B1 S2/S3.

### D-GT11 POPPER (safe celebration consumable)  S
- Player: a crafted paper popper: use it in any room for a confetti burst, a cheer from guests (emotes.ts cheer) and a sound. It touches no one else and nothing in the economy (contrast Eldritch Flame [W7]).
- Rules: itemUse.ts adds a `popper` use with an 8 s cooldown; recipe from existing cloth + coal (check recipes.json); no appeal, gems or xp.
- Files: itemUse + test, recipes.json, three fx. Save: none. Tavern feed: the end of a Night card. Order: with C3.

## 4. REJECTED OR NOT COPIED
- Sold speed-ups, paid pass, gem crates [W5, W6]: pay-to-skip; CLAUDE.md 13.
- Consumables that hit other players' spaces [W7]; portals that let strangers in by short name [W8].
- Casinos and trade-world gambling [W13]: already rejected.
- Lock decay / renewal timers [prior 1.5]: pressure.

## 5. OWNER QUESTIONS (max 3)
1. Notebook depth (D-GT1/2): may deeper lineages grow a little longer (+15% per generation, max x1.9)? Default yes; no = depth stays display-only.
2. Compost (D-GT3): a 25% grow-time advance, once per plant, from kitchen scraps: OK as the first tavern-to-farm link? Default yes.
3. Waystones and Window Views (D-GT5/6): unlocked by goals (crafting, Book, renown), never in a pack? Default yes.

## ROUND 2 DEC (researcher, 2 Dec 2026)
### R0 Method and honesty
- Network: growtopia.fandom.com and growtopiawiki.com FAIL to resolve (host not in the session allowlist; PC must allow both, plus news.ubisoft.com, ubisoft-mobile.helpshift.com, steamcommunity.com). WebSearch works, snippets only. docs/research-shots/growtopia/ does not exist (no pictures to view). Everything below is a snippet or [M] memory; no invented numbers. The owner's three UI asks (inventory slide-up, chat slide-down, trade window) could NOT be checked against real Growtopia pages: search gave nothing on the inventory layout, chat panel or Growtopia's trade steps (only the wiki title "Trading" appeared). We keep our own flows (PLAN-TRADE, NOTES 3D DRAWERS), which are stricter than the general two-step pattern found for other games.
### R1 Sources
- S1 [growtopiawiki.com World Lock](https://growtopiawiki.com/w/World_Lock) (snippet): a player offered access must wrench the lock and ACCEPT it; anyone with access can /unaccess to remove themselves.
- S2 [Fandom lock file/Assassin's Creed Lock](https://growtopia.fandom.com/wiki/File:RubyLock.png): lock tiers cover up to 10 / 48 / 200 tiles (small / big / huge); owner edits the access list; a guest may leave it.
- S3 [Ubisoft help 2056 new tutorial update](https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/2056-new-tutorial-update): a new account gets a world named after the player at once; the forced "place my first World Lock" step stays, the other steps became optional quest-like tasks at your own pace; a guide character button and a hint button give one-shot hints (date unknown).
- S4 [bluestacks beginners guide](https://www.bluestacks.com/blog/game-guide/growtopia/gtp-beginners-guide-en.html) and [gamezebo guide](https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/): tutorial world START (move, punch, exit), then lock world, farm, learn prices.
- S5 [boonbac scam guide](https://boonbac.com/read-blog/22714_how-to-avoid-scams-in-growtopia.html): the classic is the MIDDLEMAN scam (a "neutral" third player vanishes with the items); advice: never rush, use a trusted world.
- S6 Growtopia wiki sandbox snippet: moderator ladder Guardian (entry role since 14 Nov 2019) -> Trainee Moderator (24 Nov 2023) -> Moderator: volunteers get a graded path. itch.io dev comment: an ignore function was planned because of griefers.
- S7 Earlier W2 (World of the Day, 10 per day, winner label on entry, /top, hub links by category), WinterFest Growch heart gifts, Anniversary party spawns where crowds gather: see RESEARCH-MEDIA-GROWTOPIA.
- Trade pattern (other games, search snippet: guildwars wiki, Grow a Garden guides): two windows (offer, then confirm), any change resets both, a 5 s lock on the buttons. Our PLAN-TRADE already has lock + 2 s edit gap + 3 s countdown + same-version accept + look-alike refusal, so it is ahead of that pattern.
### R2 Findings
- Locks are an ACCESS HANDSHAKE, not just a claim: the owner offers, the guest accepts, the guest can leave alone (S1, S2). Our realm is single-owner with no access list in PLAN-REALM-B1 / PLAN-ONE-WORLD (grep: no access list, no kick). Gap for the day friends visit a realm.
- Lock size tiers (10 / 48 / 200 tiles) mean protection grows with what you earn (S2). Pattern only: our realm start is 24 x 24, so protected size is not an issue yet; a visitor rule is.
- Onboarding: forced steps cut to the one that gives ownership (home world + first lock), the rest become optional tasks plus a hint button (S3). Ours: guide v2 + EON6 hint exist as a card path; gap = the guide NOT being a separate task list that never blocks, and a named home from tap one.
- Scams: middleman is the scam players name first (S5); the wiki keeps a teaching world (R1 of the first deep pass). Gap: our trade window is two-party but says nothing to new players about third parties or drop-first deals.
- Moderation: volunteers with a ladder (S6) scale reporting; our reports table fills and nothing reads it (PLAN-ONLINE-3D).
- Social hub: a daily list of showcased places with a winner label on entry and category links (S7).
### R3 Pattern vs ours
| Growtopia pattern | We do differently |
|---|---|
| Lock access: offer, accept, self-leave | Realm keys (GT12): same handshake, no lock tiles, key holders can build but never break the owner's plants or take drops |
| One forced tutorial step, rest optional | Guide never blocks; tasks in a list with hint; home named from the player name at once |
| Middleman scams taught in a world | A 3-line safety card on the first trade, in the window itself; two parties only |
| Volunteer moderator ladder | Realm host tools first (mute, send out), a helper rank later is an owner decision |
| World of the Day | Tavern of the Day: no money prize, a name card on entry |
### R4 New ideas (all new; none in PLAN-BUILD-ORDER, ROADMAP, PLAN-TRADE or PLAN-ONLINE-3D)
- D-GT12 REALM KEYS: owner offers a key to a named friend; the friend sees "X offers you a key to their realm" and accepts or declines; a key holder may place and break own-placed blocks only, plant nothing of the owner's, pick up no owner drops; holder can hand the key back; owner can take any key; max 8 keys (PROPOSAL). Pure rules shared/src/realm/keys.ts (offer, accept, leave, revoke, canAct(actor, cell, owner)); realm SAVE if added with B1 S2 follow-up, else small bump. Online only (needs the server visit). Size S-M. Owner Q: do key holders break the owner's blocks? Default no.
- D-GT13 TRADE SAFETY CARD + RECEIPTS: first time a player opens the trade window a card shows 3 lines (only the two of you, take nothing on the floor, "I will pay after" is a scam) and needs one tap; "Trade done" cards are kept as the last 20 receipts in a Book tab (item icons, partner, time, report button). Rules in shared/src/trade.ts (receipt list) + ui. Optional Player.tradeReceipts (SAVE bump when trade goes live, since the server keeps trades anyway: may be server-only). Size S.
- D-GT14 GUIDE AS TASK LIST: guide v2 steps shown as an optional list ("Things to try"), never blocking; the only gated step is naming the home; hint button gives the next unfinished step with the pointer (merge with EON6). Size S. No save (guide progress exists).
- D-GT15 REALM HOST TOOLS: host can mute a visitor in their realm chat, send them out for 10 minutes (a door, not a ban) and set "visitors may only look". Pure shared/src/net/hostTools.ts + server check; reports from a realm list the host. A volunteer helper rank is NOT proposed. Size M. After O4 visit by name.
- D-GT16 TAVERN OF THE DAY: the server shows up to 10 taverns a day by a fair rotation (not money, not rank), chosen from public ones; visitors see a "Tavern of the day" ribbon on entry; categories (cosy, brewery, kitchen). Size M, after online O4 + moderation. Owner Q: public showcase at all? Default later.
### R5 Rejected
- Locks as tile-count paywalls and world-lock currency (gambling-adjacent wealth).
- Volunteer helpers with ban power before a moderation team exists.
### R6 Owner questions (max 3)
1. Realm keys: may a key holder break blocks of the owner? Default no, only their own.
2. Showcase of the day: yes later, after moderation is live? Default yes.
3. Helper rank: no for now? Default no.

## R7 REFERENCE NUMBERS read 3 Dec (PC; growtopiawiki.com; REFERENCE only, never copy 1:1)
- GROW TIME FORMULA verified: seconds = rarity^3 + 30 x rarity [s: https://growtopiawiki.com/w/Grow_Time_Formula]. r1 = 31 s, r5 = 275 s, r10 = 1,300 s, r20 = 8,600 s, r50 = 126,500 s (1.46 d), r71 = 360,041 s (4.17 d). The rarity-59 line above (2 d 9 h 32 m 29 s) fits exactly (207,149 s): the [M] formula is now [s].
- Rarity = sum of component rarities; about 1 gem per 4 extra rarity; no effect on block or seed drops [s: https://growtopiawiki.com/w/Rarity]. Example: Pickaxe rarity 17, tree 1 h 30 m 23 s, 0-4 gems, up to 4 per tree, 'Enhanced Digging' [s: https://growtopiawiki.com/w/Pickaxe]; a Rare Clothes Pack costs 500 gems in their store.
- WORLD SIZE: standard 100 x 60 blocks, 6 bedrock rows so 54 usable; TINY 50 x 30; WIDE 200 x 60 [s: https://growtopiawiki.com/w/World].
- LOCKS: 100 world locks = 1 diamond lock; world lock 2,000 gems in store (was 10,000), recycles for 200 gems; the lock block takes 42 hits [s: https://growtopiawiki.com/w/World_Lock].
- BAG: 16 start, +10 per upgrade, 38 upgrades, max 396; price 100, 200, 500, 1,000, 1,700, 2,600 ... 137,000 [s: https://growtopiawiki.com/w/Backpack_Upgrade].
- WINTERFEST: late Dec, two weeks [s: https://growtopiawiki.com/w/WinterFest].
- Our comparison (ideas only): their dirt seed is 31 s, our common crop 2 min; a cubic curve gives top items many days, our SEED_GROW_MS 2 min / 20 min / 3 h / 12 h is a gentler 4-step ladder.
- Still unverified: real-money gem pack prices (Gem page 404), seed yield numbers, guilds.

## R6 (4 Dec, PC researcher): real page titles + numbers, REFERENCE only (patterns, never copied 1:1)
Method note: the wiki search page is not fetchable, but growtopiawiki.com/api.php?action=query&list=search works. Real titles: Store, Gems, Vending Machine, Display Block, Donation Box, Guilds (plural; /w/Guild is 404), World Lock, Guide:Cooking.
- VENDING MACHINE [s: https://growtopiawiki.com/w/Vending_Machine]: only in world-locked worlds; owner stocks a stack and sets a price in WORLD LOCKS (0 = off); max 5,199 items inside; price at most 20,000 WL and at most 200 items per WL; 15 s warm-up after a stock or price change; buyer stands in front; untradeable items, locks and fish cannot go in; sold-out = "OUT OF ORDER"; the machine costs 8,000 gems in store (5 vouchers for the 10-items-per-buy kind); upgrade to DigiVend 4,000 gems.
- DISPLAY BLOCK [s: https://growtopiawiki.com/w/Display_Block]: owner "uses" an item on it to show it; only the owner adds/removes; breaking drops the item; untradeable items, locks and screen doors refused; 5 s warm-up; hardness 8 hits. No shop price listed (splice item).
- DONATION BOX [s: https://growtopiawiki.com/w/Donation_Box]: holds 20 gifts; each player may give to one box at most 3 times; rarity 1 items refused; live fish refused; box must be empty before it breaks; gifts are taken out by the owner (multi-select since 2020). No price listed.
- GUILDS [s: https://growtopiawiki.com/w/Guilds]: create 200,000 gems (100,000 for Super Supporters), needs Supporter status + an owned world; 5 members at start, +5 per level; level 1>2 costs 405,000 guild xp + 100,000 gems, then 125k, 150k, 200k, 250k, 300k, 350k, 400k, 500k, 600k, 700k, 800k, 900k, 1,000,000 gems up to level 15 (xp 1.2M ... 91M); ANY xp a member earns also counts for the guild; mascot at level 3 (15 members) 50,000 gems, level 6 (30 members) 250,000 gems; Guild Lock cannot be broken; log shows the last 10 actions; guild daily challenges = sum of member points, only contributors win. Notebook and chest not on this page.
- STORE + GEMS [s: https://growtopiawiki.com/w/Store, /w/Gems]: sample gem prices: small lock 50, clothes pack 50, big lock 200, rare clothes pack 500, huge lock 500, sunny weather machine 1,000, WORLD LOCK 2,000, WL pack of 10 = 20,000, tiny pet 25,000; recycling a store item returns 1/10 of its price. Gem drop values per block: yellow 1, blue 5, red 10, green 50, purple 100; mystery block 10-50. REAL-MONEY packs (reference, we NEVER copy: real money never buys gems): $1.99 = 250,000 gems + 84 WL; $4.99 = 900,000; $9.99 = 2.5M; $29.99 = 9M; $49.99 = 17.5M (amounts cut 1 Sep 2026). Free sources: breaking/harvesting, "break for gems" worlds, PIGGY BANK (life goals 65k + daily bonus 65k + daily quests 90k, cap 1.5M, players may BUY the saved amount for $2.99), life goal gem goal once a day.
- WORLD LOCK [s: https://growtopiawiki.com/w/World_Lock]: 2,000 gems; 100 WL = 1 Diamond Lock (auto-converting currency ladder, also inside vending); a lock cannot be smashed while untradeable blocks stand in the world; gems are untradable in Growtopia; owner may add players (they accept by wrench) and may place small/big/huge/builder locks; players with access cannot edit vending or display blocks. Max worlds per player, world size not on the page (unverified).
- COOKING [s: https://growtopiawiki.com/w/Guide:Cooking]: 5 oven types; heat low/medium/high = time x1 / x1/2 / x1/3; replicator 5% doubles a dish; master oven lowers failure threshold 60% to 50%. We have no burnt food; skip.
- OUR READ (ideas only): (1) a PRICE IN A CURRENCY ITEM with a hard cap per item (20,000 WL, max 200 items per WL) stops absurd listings: copy the cap idea for a player shop/stall. (2) a 15 s warm-up after every price/stock change stops bait-and-switch. (3) display = owner-only, untradeable refused: fits our "show-off shelf". (4) donation box limits (20 slots, 3 gifts per giver, no rarity-1 junk) = a safe tavern "tip jar / gift shelf" pattern. (5) Guild: every member's xp feeds the guild bar = no extra chore. Do NOT copy: gem packs for money, piggy bank for money, store-bought storage/vending.
- Still unverified: seed yield numbers, world size limits, guild chest/notebook (not on the pages read).
