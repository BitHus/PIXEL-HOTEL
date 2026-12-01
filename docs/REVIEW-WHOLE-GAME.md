# REVIEW: THE WHOLE GAME (creative director, 1 Dec 2026)

Owner (1 Dec): "With the Max account we can improve the whole game. Also look at what we have now and what could be different." Later: "It does not have to be exactly how I want it; maybe you have a better idea, for example instead of the joystick, the start of the game, or other things."
Read for this: CLAUDE.md, PLAN-3D, ROADMAP (COMBO), PLAN-BUILD-ORDER (waves 0-5, C, D-*), OWNER-DECISIONS 1-83, COMBO-COVERAGE, FIXLIST (RUN 3D-1..5), team memory, PLAN-REALM-B1, -MINE-CAVES, -FUN-MINIGAMES, -ONLINE-3D, -WAVE-C, guideV2.json, the folders client/src/three and shared/src.
NOT done: I did not play the game. Section 1 is built from the guide data, the config and the tester runs; guesses are marked (guess). No real phone has been measured by anyone yet.
Plan only, no code changed. Items marked **[CHALLENGE]** go against a decision the owner already took: nothing is replaced before the owner has tried the small test named there.

## 1. THE GAME TODAY, AS A NEW PLAYER FEELS IT

FIRST 10 MINUTES. Title, character maker (blocky figure, works on phone and PC), then you stand in a tavern that is already complete: bar, register, tap with 7 root ale, table, stools, stove, barrel, hatch, 100 gems. The guide says "Tap the floor to walk", then "Pour ale for your first guest". Tester RUN 3D-5: first order about 20 s after opening, poured at 27 s, paid +10 gems at 72 s. The hold-to-pour with the green window is the best 5 seconds in the game. But on a phone the bar, taps, stove and register are OFF SCREEN at the start (FIXLIST 3D-5 #9, open), so the first order is only a chip at the top. After the pour the guide goes: brew, cook, set prices, catch a fish, spend gems, hang a wall piece, dig the cellar, enter the mine, enter the crypt. So inside 10 minutes the game has shown a tavern, a brew timer, a stove timer, a price screen, a lake and a catalog. You feel "nice and warm, and a lot of buttons" (guess).

FIRST HOUR. You serve, refill the tap, brew again (8 min), cook turnips, buy a few pieces. Seat comfort and menu variety add +1 or +2 gems per sale: a new player does not see it yet (the pay popup of a one-item menu only says "+10", RUN 3D-5). You ring the bell once for a Tavern Night (6 minutes of double guests, a night card, no extra money). You reach level 2-3, the skill tree opens (92 nodes, 75 live), the cellar asks 300 gems. You visit the farm (soil patch, seeds, splicing), the lake (the reel is good, the avatar ends up standing in the water, #5), the crypt (one floor, slimes only; DUNGEON_ROUND = 1) and at level 3 the mine (first visit: 75 s of digging, 8 stone, 0 ore, +0 xp; the owner himself says it does not work, cave floors are planned). You earn about 400-500 gems an hour. The feeling: the tavern is clear, everything else is a list of places behind a "Worlds" button, and you do not know which one matters (guess, supported by the tester's NOT SEEN lists: skeletons, bats, mimic, boss, rare finds, the comfort split and low-tap states were never even reached in a tester run).

DAY 2. Nothing greets you. Brews, dishes and plants finished while you were away, but no card says so (welcome-back 2.4 is not built). There are 3 daily quests, a commission board with small day caps (12 / 25 / 30 gems) and a weekly craving. The crypt is the same single floor. Renown counts up (150 for the first rank). Reason to come back: "my brew is ready" and decorating. That is thin (guess).

A WEEK IN. Renown rank 2-3 (600 / 1,500), a level 2 cellar with aging casks, many furniture pieces, splice chains for the patient, a full skill branch. The long goals are all solo collection: the Book, renown gifts, fish records. The things the owner loves most from Growtopia (trading, showing off, parkour, a realm of your own) do not exist yet: the realm is a prototype page (/voxel.html), online is accounts + saves on a server only, nobody can see your tavern. A week-one player has a pretty tavern and nobody to show it to.

## 2. WHAT WORKS, AND WHAT FEELS OFF

KEEP (these are the game):
- The serve loop: order chip, walk to the taps, hold-to-pour, perfect window, tray, tap the guest. Short, physical, readable. Tester: works on phone and desktop every run.
- The warm tavern look (approved lighting), blocky rounded characters, guests with living tables.
- Drops that pop and fly to you, rank names (silver / gold / rainbow), the find moment. Cheap joy, already everywhere.
- Fishing reel and fish records. Splicing as a discovery game for the patient player.
- The rules architecture: 265 files of pure rules with 3300 tests, balance gates that fail when a loop opens. This is why we can change big things safely.
- The fairness rules (no paid chance, no streaks, no expiry). They are part of the cosy identity; keep them loud.

OFF, with evidence:
1. TOO MANY SYSTEMS, TOO THIN EACH. Built: tavern (taps, stash, stove, barrel, casks, cellar, nights, renown, commissions, cravings, house bonus), farm, splicing, blocks, lake, crypt, mine, skill tree, Book, packs, quests, festivals, cat rules, mug tower. Planned on top: about 110 more items (waves 2-5, C1-12, 50 D-picks). Meanwhile the crypt has 1 floor and 1 enemy kind live, the mine is being replaced, the realm is not in the game. Breadth is winning from depth.
2. UNCLEAR GOALS AFTER THE FIRST POUR. Goal systems that all ask for attention: guide, 3 dailies, 16 achievements, festivals, commissions, cravings, renown, Book rewards, skill tree; planned: keepsakes, trade badges, badge shelf, stamp book, field notes, level picks, surveyor's tasks. No single screen answers "what shall I do now?".
3. SIDE LOOPS DO NOT PULL TOWARD THE TAVERN YET. The manager rule "every feature feeds the tavern" is right, but today coal, gold nuggets and diamonds are in no recipe, crypt loot mostly becomes furniture you cannot sell, fish are barely on the menu. The mine and crypt are trips you take because the guide said so.
4. MONEY WORDS. Guests in a medieval tavern pay in "gems"; run HUDs show "coins" that turn into gems; "gold" is rarer than gems and switched off; tavern tokens are coming for the claw; renown, xp and skill points are scores; embers are planned. Tester RUN 3D-2 #4-5 already flagged coins vs gems. For a new player: which number matters?
5. PHONE DENSITY. On 360 px: top bar (chip, OPEN sign, gem pill, Menu), orders strip, guide line, corner stack of 3, hotbar + bag, stick ring, toasts. Every tester run finds clipped or overlapping panels (3D-5 #2, #6, #7, #17). Each new system adds a panel.
6. CONTROLS ARE DECIDED FOR LANDSCAPE, PLAYED IN PORTRAIT. The stick decision was made for a phone held sideways; the target phone and every tester run is portrait 360 x 780, where the mode is "Both". So the default experience is tap AND stick together, the mix the owner wanted to get rid of.
7. THE START AND THE PLAN DISAGREE. The owner's one-world decision says: spawn in a block world with nothing and splice up to planks before the tavern (12 guide steps, all hidden now with available:false). The live game starts in a finished tavern. Both cannot be the start; see C2.
8. 2D LEFTOVERS. CLAUDE.md is 335 lines mostly describing the frozen 2D game; 330 client files outside three/ against 223 inside; one build serves both pages; docs/ holds 97 files. Workers read old rules as live ones (bar guests, hotel shapes, "gold" everywhere).
9. THE HOTEL ROOM HAS NO JOB. The game is called PocketBarrel, the heart is the tavern, and every player owns a second empty room that earns nothing and that guests never see.

## 3. WHAT COULD BE DIFFERENT

C1-C6 challenge owner decisions, as the owner asked. Each: decision now, alternative, why it is more fun on a phone, cost, risk, and a small TRY before anything is replaced. R7-R8 are rethinks that touch no owner decision.

**C1 [CHALLENGE] CONTROLS: BY PLACE, NOT ONE SCHEME EVERYWHERE.**
- Decision now (Q8-10): left stick = only walk, right side = only act, in rooms, realm, crypt and mine; WASD on PC; in landscape a tap on the floor does not walk.
- Alternative: the tavern and home are POINTING places: tap a guest, a tap, a stove; the avatar walks there and does it (already built and tuned: tap forgiveness, priorities, pulse). No visible stick there; a floating stick appears only if the thumb drags in the lower-left. The realm and the runs are STEERING places: stick + ONE big context button that does the highlighted thing (punch, place, attack, open), plus Dodge in runs. PC: WASD and click both work everywhere (as now).
- Why better: serving is choosing WHO, not steering; pointing is one-handed, portrait, on the couch. A stick needs two hands and hides the lower-left of a small room. The owner's real complaint was walk, place and fight on ONE finger: that happens with blocks and enemies, not with guests.
- Cost: S-M (defaults per place in three/core/moveMode.ts, a hidden-until-touched stick, one context button for the realm). Risk: two schemes to learn; softened because each place only ever shows one.
- Replaces: the "Move with: Joystick / Tap / Both" setting as the main answer (it stays as an override).
- TRY: flag CONTROLS_BY_PLACE; tester and owner each serve 10 guests and break/place 20 blocks under both; count wrong taps and seconds.

**C2 [CHALLENGE] THE START: THE TAVERN FIRST, THE LAND AS THE FIRST REWARD.**
- Decision now (one-world, Q16-19): start in a bare block world with 0 gems and an empty bag, punch dirt, splice up to planks, build the tavern front, then walk in; tutorial 0 to 100.
- Alternative: minute 0 you stand behind your own small bar and a thirsty traveller walks in (first pour inside 60 s; today 27 s after opening). The tavern at minute 1 is SHABBY ON PURPOSE: one tap, one table, two stools, visible empty spots ("a stove could stand here"). The first evening is scripted light: about 8 guests, a night card, the first 100 gems earned, not given. Then the back door opens: "the land behind the tavern is yours" = the realm, where the turnips for the next brew grow. Splicing arrives when the menu needs a second crop, as an answer to a guest's wish, not as step 6 of 26.
- Why better: 12 abstract steps (punch, seed, splice x5) before the heart loses the cosy player in minute 2, and splicing is the hardest idea in the game. The emptiness the owner wants ("start with nothing, build up") is kept: the tavern starts poor, the land starts bare. The realm lands as a present.
- Cost: S-M (guide data order, a shabbier shopStart, a first-evening script, a door). Risk: Growtopia fans miss the bare start; the realm itself still starts with only dirt, stone and lava.
- Replaces: guide steps punch..enter_tavern as the opening (they become the realm chapter).
- TRY: when realm S3 exists, a `?start=realm` flag next to the default; step timings (2.1) for both; show both to three people who never saw the game and watch where they smile or stall.

**C3 [CHALLENGE] SCOPE: ONE HEART, TWO WINGS, NOT FIVE GAMES.**
- Decision now: "a lot from all five games"; coverage map; about 110 open items.
- Alternative: say in one line what PocketBarrel IS: "your own tavern, with land behind it, that people can visit". Heart = Travellers Rest (serve, menu, nights, renown). Wing 1 = the land (Growtopia seeds and splicing + Cubic Castles blocks, as ONE system). Wing 2 = showing off (Habbo: decorate, visit, later trade). Pixel Worlds gives the runs, as errands for the menu. Everything else is a POOL, not a plan. A monthly budget: at most 3 new systems, the rest of the month goes to depth and feel of what exists. One in, one out on the phone HUD.
- Why better: fun comes from 3 loops that are deep and smooth, not 15 that are each one floor deep. Each new system costs a panel on a 360 px screen, a tutorial step, tester time and balance gates.
- Cost: none to build; it removes work. Risk: the owner feels ideas are dropped. They are not: they stay in the pool, ranked.
- TRY: the top 20 of section 4 as "this month"; after it ships the owner decides whether the game got better faster than in November.

**C4 [CHALLENGE] MONEY: TWO WORDS THE PLAYER SEES, NO NEW WALLETS.**
- Decision now (ECON-1): gems = everyday money, gold = rare trade money (off), tavern tokens for the claw (Q49), embers planned.
- Alternative: keep the ECON-1 numbers, change the WORDS and the count. Everyday money is shown as COINS (guests pay coins in a tavern; run HUDs already say coins). GOLD stays hidden until trading is real. No tokens: the claw gives 3 free tries a day plus 1 per night card, a counter on the machine, not a currency. No embers: crypt seals pay recipe pages directly. Renown and xp stay scores, never spendable.
- Why better: a new player should learn one number. "Gems for a beer" fights the medieval mood, and "gold is rarer than gems" fights intuition. Fewer wallets = fewer HUD pills on a phone, and fewer things for regulators to ask about later.
- Cost: S (texts, one icon, the claw counter). Risk: the owner chose gems for the Growtopia feel; packs "cost coins" sounds less special. Middle way: coins everywhere, and packs show a gem-shaped coin.
- TRY: a text switch MONEY_WORD; ask three new people after 10 minutes "what do you pay with, and what is rare?".

**C5 [CHALLENGE] REALM AND ROOMS: THE TAVERN STANDS ON YOUR LAND.**
- Decision now (Q18, Q52-53): hybrid. Tavern, cellar and home are rooms; the realm is a separate place on a Worlds card; farm and lake move into the realm later; room blocks (stack of 3) stay "for now".
- Alternative: the door IS the link. Walk out of the tavern door and you stand on your doorstep in the realm; the tavern is a building on the land; walk in and the camera cuts inside (rooms keep their furniture grid and rules, no engine merge). Then: blocks leave the tavern and hotel (Q53 = remove; one block system, the good one), the farm room retires into the realm on the same day, the hotel room becomes UPSTAIRS (guest rooms that travellers rent, COMBO rank 16) so it gets a job. The lake stays a trip.
- Why better: today there would be three block-and-plant places with three rule sets (room blocks, farm room, realm), two build modes, two walk rules. One outside, one inside, one door is something a child understands, and it makes "one world" true without a big rewrite.
- Cost: door link S-M after realm S3; retiring room blocks and the farm room M (a save migration that hands blocks and plants back as items); upstairs L, later. Risk: players who built with room blocks; soften with a full refund to the bag.
- TRY: flag REALM_AT_DOOR after S3: only the door transition. If walking out the door feels right, do the rest.

**C6 [CHALLENGE] MINE: ONE DESCENT INSTEAD OF MINE + CRYPT.**
- Decision now (Q55): the mine becomes cave floors with rocks and ore nodes; the crypt stays its own run; crypt round 2 comes later.
- Alternative: build the cave floors as planned (I agree with them), then join them with the crypt into ONE run, "the Under": cave floors with ore on the way down, a crypt hall every third floor, the lift at 4 and 7. One HUD, one set of controls, one loot story ("what is this trip for"), one place to polish.
- Why better: the owner said both "play very weird"; every feel fix is paid twice today (judder twice, chest twice, HUD twice, sticks twice). Two shallow runs become one with variety, and a phone session is one trip, not a choice between two half-places.
- Cost: M after cave slices 1-2 (both generators and the shared step exist; it is a floor sequence, merged loot and one entry card). Risk: players who only want to mine meet enemies; answer: the first 2 floors stay calm, and the lift skips.
- TRY: a debug seed "mixed descent" (floors 1-2 caves, floor 3 crypt hall) after cave slice 2; the owner plays it against the two separate runs.

**R7 THE EVENING IS THE GAME (a clearer core loop).**
- Problem: the tavern runs as an endless trickle; the Night is an optional bell with a 20 minute rest and no reward; goals are spread over six screens.
- Alternative: a rhythm of PREP (calm, no timers: brew, cook, tidy, fetch) then OPEN (you ring the bell, 6-8 busy minutes) then the NIGHT CARD with one "why" line and TOMORROW'S WISHES: up to 3 things guests asked for ("a fish dish", "somewhere soft to sit", "something stronger"), each pointing at exactly one side loop. Wishes replace dailies + commissions + cravings + pinned wish as ONE board. Never forced: the trickle stays for players who just want to potter.
- Cost: M (tavernNight + one board; most rules exist). Risk: pressure; so no fail state, no streak, no expiry. Replaces: 3 goal panels with 1.

**R8 ONE BOOK FOR EVERY GOAL, AND A SMALLER SKILL TREE ON SCREEN.**
- Problem: goals and collections live in the guide, Quests, Book, Renown, Skills, and soon badges, keepsakes, stamps, field notes.
- Alternative: one "Tavern Book" with three tabs: TODAY (wishes, the guide's next step), TAVERN (renown, nights, records), COLLECTION (Book, keepsakes, badges). The skill tree shows only the branch of what you did today plus its next 3 nodes; the full graph is one tap deeper; the 17 non-live nodes are hidden, not "Coming soon".
- Cost: M (UI only, no rule change). Risk: low. Replaces: 4 menu tiles with 1.

Also worth doing without a decision: give the 2D game an end date (delete it when C5's migration ships) and cut CLAUDE.md to the 3D rules, so workers stop reading frozen rules as live.

## 4. THE NEXT 20 BUILDS, RANKED BY FUN PER EFFORT

Size S under a day, M a few days, L a week+. Lanes as in PLAN-BUILD-ORDER. OWNER = needs a yes or a look first.
1. Phone first view shows the bar, taps and first guest (FIXLIST 3D-5 #9). S, L-3D.
2. Step timings + tester run "first 10 minutes" with three fresh eyes (2.1, 2.15). S, L-3D + L-T.
3. Welcome-back card (2.4). S-M, L-S.
4. C1 try: controls by place behind a flag. S-M, L-3D. OWNER (try both).
5. Night card "why" lines + tomorrow's wishes, first version of R7 (2.7). M, L-S. OWNER.
6. Mine cave floors slices 1-3 with the kind first visit (3.0, 3.4). M, L-S + L-3D.
7. Realm S1-S3: the saved block realm with face placing, hop and fade (2.18). L, second L-S + L-3D.
8. C5 try: walk out of the tavern door into the realm. S-M after 7, L-3D. OWNER.
9. C2 try: shabby tavern + scripted first evening + land as the reward. S-M, L-S. OWNER.
10. Nothing hides you: fade pieces in front of the avatar (4.1). M, L-3D.
11. Fish and trip finds on the menu: fish on the chalkboard, supper from the trip (3.9, 3.7). M, L-S.
12. Metalworks: spare ore becomes tavern pieces, so coal, gold and diamonds have a use (3.6). M, L-S + L-ART.
13. Lantern Glass inspect + Lantern Eye needs view as one tool (C1 + D-TR9). S-M, L-S + L-3D.
14. Tavern Claw with free tries (no token wallet if C4 = yes) + Barrel Bowling (2.16). M, L-S + L-3D. OWNER (C4).
15. Emotes, phrase wheel and the tavern postcard: the first thing the owner can share (C2 + C7). S, L-3D.
16. One Tavern Book screen and the trimmed skill view (R8). M, L-3D.
17. Crypt round 2 with dodge, then the mixed-descent try (3.2 + C6). M, L-S + L-3D. OWNER (C6).
18. Phone speed: measure on the real S24, then quality tier and light pool (1.7, 2.9, 4.6). M, L-3D. OWNER (5 minutes with his phone; before/after shots).
19. Online milestone A + B: login and cloud save in 3D, visit a tavern by name, read-only (PLAN-ONLINE-3D). M-L, server + L-3D. OWNER (door rules, Q48).
20. Style lock: the 40-icon pilot sheet, then the icon family (4.4). M, L-ART. OWNER (look and say yes).
Held back on purpose until the above is felt: wave C4, C8-C12, all D-HB / D-CC / D-PW / D-TR / D-GT picks, Midwinter (skip this year unless 1-5 are done by 8 Dec), hired hands, cogworks.

## 5. OWNER-VRAGEN (kort; antwoord met nummer + ja / nee)

1. BESTURING: mogen we testen met "per plek": in de taverne tik je op gasten en dingen (geen stick in beeld), in je blokkenwereld en in de mijn/crypt een stick + 1 grote actieknop? Jij speelt beide 10 minuten en kiest. AANRADER: ja, testen.
2. START: beginnen ACHTER JE EIGEN BAR in een armoedige taverne (eerste biertje binnen 1 minuut), en je land met blokken en zaden krijg je na de eerste avond als beloning, in plaats van eerst 12 stappen hakken en splicen? AANRADER: ja, met een schakelaar om de oude start te vergelijken.
3. OMVANG: eerst 3 dingen diep en soepel (taverne, je land, laten zien aan anderen), en de rest van de vijf spellen als voorraad-lijst waar we per maand hooguit 3 nieuwe systemen uit pakken? AANRADER: ja.
4. GELD: het dagelijkse geld "munten" noemen in plaats van "gems" (zelfde getallen), goud verborgen tot ruilen bestaat, en geen aparte grijpmachine-muntjes (gewoon gratis beurten per dag en per taverne-avond)? AANRADER: ja.
5. EEN WERELD: de taverne staat OP je land (deur uit = je blokkenwereld), blokken verdwijnen uit taverne en hotel (je krijgt ze terug in je tas), de boerderij verhuist naar je land, en mijn + crypt worden later 1 afdaling? AANRADER: ja, in stappen, elk eerst als proefje.
