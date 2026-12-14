# AUDIT 13 DEC: unclear things and problems in the roadmap and docs

Read-only audit (docs + memory + grep in the code, 13 Dec 2026). No browser, no tests, nothing else changed. Other workers were
editing the tree during the audit: where a file was changed but not committed, the row says so. Items already covered by
docs/AUDIT-OUTDATED-10DEC.md are left out unless still open.

## SUMMARY (for the phone, most important first)
1. Your 13 Dec order "take price setting out of the game" is only in Claude's memory: the guide still has "Set your prices" and the bar Menu still has - / + price buttons. Not filed anywhere.
2. First hour rework (OW-4/5/6): 5 questions for you in docs/PLAN-FIRST-HOUR-13DEC.md wait; it is not on the ROADMAP; "collect the brew + load the tap" is still no guide step (the minute 7-9 stall).
3. The farm room: the plan retires it, but the Travel map still shows "Your farm" and ROADMAP MI-11 plans 12 more farm-room pieces. Pause MI-11 until you answer.
4. You decided on 3 Dec "the shop keeps only packs, the rest at the stalls"; the switch (SHOP_PACKS_ONLY) is still off: two shops sell the same things.
5. The money is called "coins" in the game but has a gem picture, and you call it gems. One word, your pick.
6. Online is open to everyone, but the server still trusts the look a player sends (anyone can wear any legendary) and URL words switch unfinished features on (carnival, mobs, ...).
7. Weekly pick 5 (stained glass always comes back, default yes on 11 Dec) clashes with your 9 Dec rule "no guaranteed drops". Never built; needs a yes / no.
8. Many lines in ROADMAP and FIXLIST are done but still open (and one fix note sits on the wrong line): workers may redo or skip work.
9. CLAUDE.md has old lines: "everything is an item: not built yet", "next step K1", guide.json instead of guideV2.json, "first release is a small private test".
10. The privacy page tells players to write to a contact address that does not exist; it is also the only way back for a lost password.
11. 17 of 99 skills still say "Soon"; the live Blaster skill breaks 3 x 3 (you said: no multi-block).
12. GitHub Pages still publishes an older solo copy (bithus.github.io) with its own save.
13. Six finished features stay dark because each waits for your numbers; one "take all proposals" answer would free them.
14. Midwinter starts in 2 days (15 Dec): no real-phone look yet.
15. On your land a tap on a seed tree's crown does nothing (only the foot); matters once farming moves there.

## 1. PROMISED OR APPROVED, NEVER BUILT OR HALF BUILT

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| Remove price setting entirely (owner 13 Dec) | memory first-hour-priority-10dec point 7; shared/data/guideV2.json:32 step `prices` ("Set your prices at the register", gift 5); client/src/ui/menuPanel.ts:4, :94-100 price stepper | grep: step shown (not movedTo), stepper live; FIXLIST:8 only says "no set prices yet"; PLAN-FIRST-HOUR-13DEC:20 moves the step to the cravings card instead of removing it | File it (FIXLIST OW-7 + ROADMAP). Remove the step and the stepper, every sale at the default price; check houseBonus, priceHint, riddle +25%, guide percent/gift, menuEdit tests | yes (confirm: fixed price for good, also later?) |
| First hour rework OW-4, OW-5, OW-6 | FIXLIST:5-7; docs/PLAN-FIRST-HOUR-13DEC.md (slices A-C, Q1-Q5) | A1, A3, A4, A5, A6 built (NEWS 13 Dec, guideCard3d.ts:149 trynext-open); A2 not: `tap_loaded` 0 hits in guideV2.json; B and C wait for Q1-Q5; ROADMAP has no line for it (grep "first hour" = 0) | Add one ROADMAP line on top; build A2 now (no owner question); ask Q1-Q5 in one message | yes (Q1-Q5) |
| Tavern look rework | ROADMAP:19; docs/PLAN-TAVERN-LOOK-10DEC.md slices 0-6 | slice 1 kitchen being built now (untracked client/src/three/room/shell/kitchenShell.ts); slices 0, 2-5 not started; STATUS:1 "RUNNING: tavern kitchen rework" | Mark ROADMAP line [~] with "slice 1 running"; owner look after slice 1 (O1 kitchen floor colour, O4 on by default) | yes (O1-O4 after slice 1) |
| Shop = packs only (owner L3 + L10, 3 Dec) | docs/OWNER-DECISIONS.md L3; shared/src/config/square.ts:8 `SHOP_PACKS_ONLY = false` | grep, unchanged since AUDIT-OUTDATED #10 | Flip after a stall-coverage check (every catalog good sold at a stall, Find-it works); point guide `decorate` at the carpenter stall | yes (go) |
| Trophy shelf TP4 + badges C12 | ROADMAP:26 item 15, TP4 line | grep `trophy_shelf` in furniture data = 0 | Build TP4 (S, no question) | no |
| Admire a room (job 6 second half) | ROADMAP:24, :89 | no server or client code (grep admire / roomStars: only roomScore.ts) | Keep, after the first hour | no |
| Great hall bests board + guide line (SQ10b/c) | ROADMAP:94 "bests board and 10c guide line NOT built" | grep "bests" in client/src/three/castle = 0 | Small follow-up | no |
| Tavern tokens as a bag item | AUDIT-OUTDATED #9 (toast done, item version open); shared/src/claw.ts cap | still a capped counter (CLAW_TOKEN_CAP 20) | Item version with a save migration, or close it | yes |
| Rare finds leftovers | ROADMAP:52 "open: tap one-shots, legendary motes, Golden Oak on the land, a 13th piece" + 5 owner questions | not checked one by one | Fold into an RF polish line | yes (the 5 RF questions) |
| Old 8 Dec owner note: guide card over tall dialog titles at 360 | FIXLIST:110 | open, no fix note | S ui fix | no |
| Mail bird MB-1..3, sign SG-1, chat CH-1, gem fly GM-1 (owner 13 Dec) | FIXLIST:974-980 | new, queued, nobody on them (STATUS:1 running list does not name them) | Next free ui worker; GM-1 first check what the 4 Dec gem beat already does | no |

## 2. OWNER QUESTIONS THAT WAIT (never answered, or the default date passed)

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| First hour Q1-Q5 (garden door, island vs plate, farm crate, park = online, hide land extras) | PLAN-FIRST-HOUR-13DEC.md:58-63 | open (13 Dec) | Ask today; they block B and C | yes |
| Contact e-mail | ROADMAP:13; client/public/privacy.html:87, :107, :160 "follows soon" | grep: still a placeholder; asked since 9 Dec | One address (can be a new free mailbox); also fills the Play listing | yes |
| Play Store: Console account, package name, signing key | memory playstore-testers; client/public/.well-known/assetlinks.json:8 PLACEHOLDER | open | Owner steps in docs/PLAN-PLAY-STORE.md | yes |
| Money word: coins or gems | client/src/ui/moneyWord.ts:3-5 ("Q87 said coins, the HUD icon is a gem: the owner decides"); owner 13 Dec GM-1 says "gems" | word = coins, HUD icon = gem (core/hudIcons.ts:21) | Pick one; it is one constant | yes |
| Stained glass always back (weekly pick 5) vs LR1 "no guarantees" | docs/team/OWNER-WEEKLY-PICKS.md pick 5 (default yes 11 Dec); CLAUDE.md 5 LR1 BREAK TABLE; memory owner-feedback-9dec | not built (no glass rule in shared/src/config/blocks.ts) | Recommend NO (LR1 wins, it is newer and the owner's own words); close the pick | yes |
| Commission day cap 12 / 25 / 30 instead of the approved 20 / 50 / 70 | shared/src/config/tavernDeep.ts:80-89 "OWNER OPEN"; OWNER-DECISIONS #5 | open | Keep 12/25/30 (balance gate) unless the owner wants commissions as their own source | yes |
| Blaster (3 x 3 in the mine) and Harvest moon vs "no multi-block" | shared/data/skills.json:72 (live true), :50 (live false) | grep | Swap Blaster for a one-block effect (e.g. every 10th hit = double ore) | yes |
| Castle square outer ring CS-1 | FIXLIST:981; ROADMAP:29 (blocks TW-NPC) | open | Landscape (recommended) | yes |
| Drop the 2D page team-2d.html (AD3) | ROADMAP:47; client/vite.config.ts:9, :89-92 | 2D + voxel still built | Recommend yes | yes |
| "Numbers OWNER OPEN" pile: carnival, big catch, dodge enemies, new mobs, land plate, MB block values, MI-3/MI-6 values, Today's Crypt shards, claw, STAGE_CARD_GAP_MS | config flags: carnival.ts:5, bigCatch.ts:4, dodge.ts:7, newMobs.ts:7, realm.ts:121 all false; NEWS 10-13 Dec "OWNER OPEN" tags | all still dark or provisional | ONE question: "keep every proposed number as built?" (as on 4 Dec evening); then one tester pass per flag (SO1) | yes (one answer) |
| Older open: Q84 controls by place, Q97 who reads reports, 31-48 rest, guest accounts 13+ timing, W4 wings far side | ROADMAP:80; OWNER-DECISIONS line "Nog open van eerder"; ROADMAP:112; FIXLIST:22 | open | Bundle in the same message; Q97 matters now chat is on | yes |

## 3. OPEN BUGS AND "NOT SEEN" THAT A PLAYER WOULD FEEL

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| Land: tap on a seed tree crown / trunk hits the ground behind it | FIXLIST:86 NB2 | no fix note in NEWS / NOTES (grep "crown") | Fix before farming moves to the land (raycast against plant boxes) | no |
| Grand Hotel lobby over the phone budget (132k tris, cap 90k) | NEWS 10 Dec HOTEL; STATUS:1 "lobby budget" running | open | Keep the running worker on it | no |
| Inventory gone after a tab switch (F12) | ROADMAP F12 ("not for now") | open | Leave parked unless a tester sees it | no |
| NOT SEEN on a real phone: orders row bottom centre (OW-3), bag hold fill (B3), wings (W6), fishing buzz (FI-6), whole 13 Dec batch | FIXLIST:4, :55, :24, :50 | no phone pass since 7 Dec | One owner phone session (ROADMAP item 1) after the first-hour batch | yes (play) |
| NOT SEEN in a browser: MI-4/5 floors, walls, lodge pieces; lighter hotel room; regulars round 2 | NEWS 10 Dec MI-4/5; STATUS:3, :6 | open | One tester pass (one tester at a time rule) | no |
| Midwinter from 15 Dec: real date, letter of 14 Dec, staged newcomer at renown 170 | FIXLIST:972 NOT SEEN; ROADMAP:15 | 2 days left | 10-minute phone look on 15 Dec morning | yes (look) |
| Town talk bubbles cut at the screen edge (NB5), Build buttons over Book / Catalog (NB3) | FIXLIST:87, :89 | open (L7 note says bubbles changed, "not seen in a browser") | Small ui batch | no |
| Plate trial: toast promises a signpost, no soil on the plate | FIXLIST:34 L4 | open, trial only | Decide with Q2 of the first hour plan | yes (with Q2) |

## 4. CONTRADICTIONS: CLAUDE.md, DOCS AND CODE

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| "EVERYTHING IS AN ITEM ... approved, not built yet" | CLAUDE.md:10 | wardrobe items are built (SAVE 55, CLAUDE.md 8 WARDROBE) | Change to "first slices built (wardrobe, hats); gear, scrolls open" | no |
| "Next big step: the livelier tavern (K1)", "Next work: AFTER THE RESET", "PC 18:00 ... PC-HANDOVER-3DEC" | CLAUDE.md:2, :8, :10 | stale; today's first job is the first hour (FIXLIST OW) | One "NEXT" line pointing at STATUS top | no |
| TUTORIAL rule names shared/data/guide.json | CLAUDE.md:171 | the 3D guide is guideV2.json; guide.json is read only by the old firstTen.ts | Name guideV2.json | no |
| "The 3D guide has 7 shown steps" | CLAUDE.md:170 | committed: 7; working tree adds a `turn` step (8) and the first-hour plan changes the list again | Drop the count, keep the file name | no |
| "The first release is a small private test" | CLAUDE.md:167-168 (section 13) | online open to all since 7 Dec (STATUS:14 PB_OPEN=1), Play Store being prepared | Rewrite as "open test online since 7 Dec" | yes (wording) |
| "Avatars never block each other" vs owner wish GW-1 "guests never overlap" | CLAUDE.md:82; FIXLIST:982 | both stand | Add "guests keep a small gap (GW-1)" to section 6 when built | no (owner already asked) |
| "Every push to main is deployed by GitHub Pages ... push at the end of every step" | CLAUDE.md:189-190; .github/workflows/deploy.yml | Pages still deploys a solo build on every push; the real game is pocketbarrel.com; auto mode treats push to main as a production deploy | Say: the live game is pocketbarrel.com; Pages = solo mirror (or retire it, see 5) | yes |
| PINNED auto deploy line still on top of CLAUDE.md and STATUS | CLAUDE.md:3; STATUS:45 | deploys still by hand (STATUS 13 Dec) | Still owner P1 (3 secrets) | yes |
| ROADMAP done-but-open: NEXT 15 #4 + "SWITCH ON TOGETHER" (PB_CHAT, PB_PARK, PB_DOORS are live per STATUS:6-7), #11 great hall (SQ10 ON), #14 "OWNER: block source (default build, 11 Dec)" (LB1 built 9 Dec), AD1 (AU-1..3 fixed 9 Dec), "OWNER WAITING" names 4 and 14 | ROADMAP:14, :22, :25, :45, :77, :88 | checked against STATUS and FIXLIST AU-1..3 | Tick / reword in the next cleanup; keep only "one real two-phone run" | no |
| FIXLIST done-but-open: B1 hidden 6th slot (fixed: inventory3d.ts:283 visibleSlots), T1 + NB1 old first-steps card (fixed: ui/guideCard.css:201-203; NB1's fix note is B1's text), NB4 quest chip (chip retired, AUDIT-OUTDATED #1), "CASTLE BACK" (NEWS 8 Dec SQ6 "castle all sides") | FIXLIST:12, :85, :88, :96, :109 | grep in code / NEWS | Tick with the right notes | no |
| MI-11 "12 farm pieces" vs retiring the farm room | ROADMAP:44; PLAN-FIRST-HOUR C; shared/data/furniture.json:4597, :4625, :4654 (placeIn farm) | both planned | Hold MI-11 until Q3; then make them land / room pieces | yes (via Q3) |
| Privacy page describes guest saves ("Stop saving online") while guest accounts are off | client/public/privacy.html:160; shared/src/net/guest.ts:6 false | true | Fine to keep if marked "when guest play starts"; check before the Play data-safety form | no |

## 5. THINGS THAT CONFUSE A PLAYER

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| Two shops with the same goods (Catalog + square stalls) | see section 1 (SHOP_PACKS_ONLY) | true | Flip the flag | yes |
| Two farming places: "Your farm" (Crops, soil and seeds) and Your land | client/src/three/game/travelMap3d.ts:36 | true | First hour Q3 | yes |
| Money: word "coins", picture a gem, owner and docs say gems | section 2 | true | One word | yes |
| "Worlds" opens a Town map on the square and a Travel map indoors (two maps, two names) | ROADMAP P4 (line 58 of the second half) | open | One sheet with tabs Town / Places / Rooms | no |
| A price stepper that newcomers are asked to use, with no reason to | guideV2.json:32; menuPanel.ts | true | Remove (section 1) | yes |
| Skills tree: 17 nodes "Soon" | shared/data/skills.json (17 x `"live": false` of 99) | grep count | Build the cheap 5, hide the rest | no |
| Lost password: "ask us at the contact address above", no address | privacy.html:107 | true | Contact e-mail | yes |
| Older solo copy on bithus.github.io with its own save (owner's 4 Dec shots came from it) | .github/workflows/deploy.yml:1-8; FIXLIST:219 | Pages deploys every push | Pages page = one line "PocketBarrel moved to pocketbarrel.com" + link | yes |
| URL words turn on unfinished features for anyone (?carnival=1, ?mobs=1, ?stage=0 ...) and those saves go to the cloud | ROADMAP:49 AD5; client/src/api/carnivalFlag.ts:13 | FIXED 14 Dec (not yet deployed): host check in client/src/api/pageQuery.ts, NOTES URL WORDS | Build flag: live keeps look-only words; before any trading | no |
| Anyone online can show any legendary piece | ROADMAP:50 AD6; server/src/ws/profile.ts:56 uses member.look; shared/src/net/profile.ts:91 | no wardrobe check on the server (grep) | At join keep only pieces the cloud save's wardrobe holds | no |
| Three token kinds: tavern tokens (claw), Midwinter tickets, carnival tickets (off) | CLAUDE.md 9 CLAW; OWNER-DECISIONS L9, L14b | true | Fine while carnival is off; one "tickets and tokens" Book line later | no |

## 6. DOCS HEALTH (affects every worker)

| Item | Evidence | Still true (how checked) | Proposed action | Owner? |
|---|---|---|---|---|
| docs/NOTES.md is 3.5 MB; ROADMAP 442 lines with long lines (about 56k tokens: a reader sees only the first third) | wc -c NOTES.md = 3,509,374; ROADMAP read cap | true (P6 open) | P6 dedupe; ROADMAP: move all [x] to the archive, cut lines to 2 rows | no |
| 2,571 tracked shot files at the repo root (AU-12) | git ls-files r*-shots | true | git rm --cached + .gitignore when no worker uses them | no |
| VPS security updates + reboot never recorded (1.10) | ROADMAP 1.10 | open | Owner or PC session, a few minutes downtime | yes (OK for downtime) |

## LOOKED AT, FINE
- Commission caps in CLAUDE.md (12/25/30) match the code (tavernDeep.ts:85-89); BAR_GUESTS_ENABLED false matches; DUNGEON_KEY_COST 10.
- Trophies, claw, town park, great hall are ON as CLAUDE.md says (config trophies.ts:4, claw.ts:5, lakeside.ts:190, castle.ts:6).
- The "Gem" rare find is now "Rough jewel" (materials.json:13): no clash with the money.
- First-hour A3 / A4 / A6 and OW-1..OW-3 are in the code (NEWS 13 Dec).
