# WORKERS RESUME (both account shortcuts; the manager keeps this current)
Updated 30 Nov 2026 (account 1).

RULE: the game is 3D (docs/PLAN-3D.md). At startup relaunch only what is listed under RUNNING, after checking /myoffice that it is not still running; tell it to continue from the files in the tree. ONLY ONE tester / browser-heavy worker; coders, artists and other workers are not limited (owner 30 Nov). Sonnet by default, Opus only when needed. One coder at a time on shared/ and game/ logic.
UPDATE RULE: when you start or finish a worker, edit this file in the same turn.

## RUNNING
NOTHING. Usage limit reached 1 Dec ~06:55 (account 1); four workers were stopped just after starting. LIVE bb30385 (site + server SAVE 50, check 3239 tests). Their unfinished edits may be in the tree, UNCOMMITTED and UNCHECKED: do not deploy or commit them blindly; inspect git status, then relaunch: (1) ONE tester RUN 3D-6 on live (safe loading, tutorial, commission board, cravings, RUN 3D-5 re-check; any partial notes in FIXLIST / r3d6-shots); (2) coder PLAN-BUILD-ORDER 2.3 + 2.4; (3) ui 1.3 + 1.4; (4) render coder 1.5, 1.6, 1.8. Then npm minor updates. VPS OS updates need owner OK. Owner questions 31-48 open.
FILING DUTY (owner): a study is done only when checked, filed as roadmap items, committed and pushed.

## STATE
LIVE = c24c3b3: dungeon + mine feel fixes (check exit 0 on a clean copy, 2892 tests) + voxel joystick at /voxel.html (not tried in a browser or on a phone). Server still SAVE 43 vs client 45 (cloud off). All studies done and filed (ROADMAP COMBO ROADMAP, FIXLIST FROM THE STUDIES). Blocky characters (client/src/three/people/blocky/, hooks in the figure.ts report: character.ts setLook -> blockyFigureOf / blockySkinnedFigure, BLOCKY_HIP_Y 0.47, thumbs3d CROPS; recommendation variant B) and 16 blocky monsters (client/src/three/mobs/, createMob; hooks in cryptMobs3d/mineMobs3d) are saved but NOT wired. Sheets: Desktop/PocketBarrel-styletest/blocky and blocky-mobs.

## NEXT (the loop: learn, understand, implement, check, repeat)
00. OWNER ANSWERS FIRST: docs/OWNER-DECISIONS.md (30 short Dutch questions, most blocking first; the owner answers "1 ja, 2 nee, ..."). Coder specs for K1 night, renown, toy blocks, chests + seed drawers, riddle orders: docs/PLAN-NEXT-SLICES.md (other K1 slices: docs/PLAN-TAVERN-DEEP.md). Start a slice only after its question is answered.
0. FIRST (owner 30 Nov late): redo the HUD icons + round buttons (no circle under the Menu lines, glyphs centred, nicer Build / Worlds; owner sees a sheet) and redo the tutorial (memory hud-icons-tutorial-redo). PLAN written: docs/PLAN-HUD-TUTORIAL-REDO.md (A buttons -> B icon sheet for the owner -> C tutorial; start with A1).
1. DONE in the cloud (branch ccr-d08412c1-dixcpo, FIXLIST top): RUN 3D-4 leftovers. PC: merge, check, then the one tester verifies (#5 judder by a rAF sampler, #10, #12, #14, #15, #16).
2. DONE in the cloud: quest-progress bug confirmed and fixed (quests.foldedHours; SAVE_VERSION left at 45, PC decides on a bump).
3. Owner OK on the sheets -> wire blocky characters, then monsters.
4. DONE (cloud): seed multiply built (PLAN-SEEDS-MULTIPLY BUILT; owner delegated the choices, memory seeds-multiply-choices).
5. Readability K0 DONE (cloud): target ghost, phone framing, hit bar, crypt light + rims; left: rim/shadow with the blocky characters, crypt draw calls ~92 (share rim materials).
7. DONE (cloud): room drops + Drop button, rarity everywhere, find moment. NEXT: fish records per species + NEW RECORD (K1 idea 5), pickup filter rare+ (13), find-effects pref into api/prefs, blocky characters (owner OK pending).
6. K1 tavern after the owner answers.

## OWNER OPEN
Blocky character variant (A/B/C) and monsters OK? Tavern questions (docs/PLAN-TAVERN-DEEP.md; manager recommends yes to all, but NO extra pay for the tavern night). Seed pack price = brake (up when plentiful)? Items earned in solo play: tradeable later or not? Voxel controls feedback. PLAN-CONTROLS-MOBS 6 questions; PLAN-ONE-WORLD questions; candy furniture values; Midwinter Lights on 15 Dec thin version or next year; server deploy SAVE 45.

## FOR THE PC WORKERS (cloud 30 Nov late: what the cloud cannot do; the cloud did the rest)
Cloud has no Aseprite, no PixelLab, no real phone, no deploy. Left for the PC (plan: docs/PLAN-HUD-TUTORIAL-REDO.md, audit: docs/ICON-AUDIT.md once merged):
1. ARTIST (Aseprite + PixelLab, report the generation count): take the owner-approved style-lock sheet (docs/art-sheets/ui-icons-stylelock.png; the owner must OK it first), then redo every icon marked 'redo' in docs/ICON-AUDIT.md, incl. pickaxe, sword, axe, rod, shield, Build and Worlds. Drop PNGs in client/src/assets/ui/icons/ (a PNG wins over the code map). One uniform family.
2. TESTER (the ONE tester): after the merge, check at 360x780 + 1280x800 that the Menu button has one disc only and glyphs look centred; later the forced tutorial steps 1-4 on a real phone.
3. CODER (after the owner answers the 4 questions in the plan): C2 forced steps + highlight3d + thirsty traveller, C3 pinned guide button (shared/src/guideV2.ts rules exist from C1).
4. MANAGER: merge origin/ccr-ccd88d5a-9yz3c6, npm run check, deploy.

## CLOUD BATCH 30 Nov late (merged on ccr-ccd88d5a-9yz3c6, check exit 0, 3057 tests)
DONE: A1 (more.png = bars only, hud3d grid centring, hudIconCentre test, sign icons recentred), B audit + stylelock sheet (docs/ICON-AUDIT.md, docs/art-sheets/ui-icons-stylelock.png, nothing live replaced), C1 guide v2 rules (shared/data/guideV2.json, shared/src/guideV2.ts; see NOTES GUIDE V2 RULES).
OWNER OPEN: approve the stylelock sheet; ONE icon family for HUD + tools + all 219 item icons (about 320 PixelLab generations, or a code pass to 2 px outlines) or two families?
C2 QUESTIONS (from the coder): traveller as a new step or an event inside step 5? Starter seeds for a skipper of steps 1-4? Should skipped steps count toward the percent bar (now they cap it at 92)? Gem gifts (all null)? Check the invented `needs` dependencies. Hooks: parseGuideV2/serializeGuideV2 in device storage, tickGuideV2 with the event names in the json, skip + skipForced (700 ms hold), dot via hasDoableStep.
Build and Worlds icons are still the old art until the sheet is approved (PC artist).

OWNER OPEN is now EMPTY: owner said 'do what you recommend for every question' (docs/OWNER-DECISIONS.md, memory owner-follow-recommendations). Unlocked: K1 slices 1-7, stick + dodge + blocky wiring, tutorial C2, icon family, one-world, small slices (Q26-30).

## CLOUD BATCH 2 (30 Nov late, branch ccr-ccd88d5a-9yz3c6, full vitest 3107/3107 + typecheck green)
MERGED: free-slot recipes (TC 7), K1 slices 1+2 (house bonus: menu variety + seat comfort, copies count half, gold-share gates 88%), K1 looks (service tags, tap fill, bottle shelf, runner, calm floor), block-world height reads + haze (voxel realm only), icon family (51 icons live + item-outline experiment not live), tutorial C2 (forced steps 1-4, guide card, highlight3d, traveller bonus, grantGuide), blocky characters (BLOCKY_CHARACTERS) + blocky mobs (BLOCKY_MOBS) wired.
PC TESTER FIRST: (1) a one-frame YELLOW wash at 1280x800 in the crypt/mine with the blocky mobs (docs/art-sheets/blocky-wired.png, middle) - find the cause; (2) blocky characters + mobs on a real phone, death/sit/wave poses, draw calls; (3) tutorial steps 1-4 on a phone (tavern has no dirt/stone blocks yet: they can only be skipped there until the realm exists); (4) service tag size on 360x780, tap tubes + bottle at higher zoom; (5) room block tones in a hotel with stacked blocks; (6) icons in the running game (hair and look icons weakest).
PC ARTIST: redo gear + tool ITEM icons (swords, steel pickaxe/axe, rods) with PixelLab against the lock sheet; the 2 px outline pass is only a bridge (docs/art-sheets/ui-icons-itempass.png); purse, help, account, colors, chair icons.
NEXT CODER (one at a time on shared/): K1 slice 3 tavern night, then 4 renown, 5 commission board, 6 weekly cravings (PLAN-TAVERN-DEEP, PLAN-NEXT-SLICES); pay popup '+N gems (+M menu)' and seat glow while placing decor; free-slot drink; senders for the tutorial events that have no 3D thing yet (rich_soil_spliced, tree_chopped, tavern_built, dish_stocked, prices_set, home_built, land_bought); stick + dodge + longer wind-ups (Q8-Q12).
CLIENT WORKER 1 Dec: seat comfort LINE on tap in build mode merged (build/seatLine.ts, toast covers the 'Rotate' label a bit on phone: move it above the item menu). The seat GLOW while placing decor is NOT in the tree (the worker said it existed; it did not merge): still to build (seatGlow3d + seatGlowPlan). Pay popup '(+N menu, +M seat)' exists (tavern/payNote3d.ts). Tutorial steps tavern_built, home_built, land_bought stay available:false until the 3D game has those actions.
MERGE 1 Dec (cloud): origin/main (K1 slice 3 night SAVE 48, renown SAVE 49, commissions SAVE 50, safe loading, seat glow) is merged into ccr-ccd88d5a-9yz3c6; SAVE_VERSION is now 50. So the NEXT list above that says 'K1 slice 3, then 4, 5' is DONE except cravings (slice 6) and recipes beyond free-slot; seat glow exists. Vitest: only the known timing flake (layout.test) and the safeLoad fuzz test time out under load (both pass alone). CLAUDE.md is over its 250-line limit (needs a trim by the PC manager).
OWNER 1 Dec: chat = ONLINE players only; NPC talk lines stay out of the chat (bubbles over heads only); no chat bar offline (docs/RESEARCH-CHAT-UI.md end, memory owner-feel-1dec). Top bar redesign: sign hangs on the right edge under the Menu (owner may flip).

## HANDOVER SNAPSHOT 2 Dec ~03:50 UTC (cloud, usage 72%): branch ccr-ccd88d5a-9yz3c6 is pushed and green at its last full run (3289 tests after stair blocks; later merges: run stick, research docs).
RUNNING worktree workers (their work is NOT on the branch until a manager cherry-picks their commit; each has its own worktree under .claude/worktrees/agent-<id>): toy blocks (aca94f5be15734df8, shared/ coder), UI panels+layers (a8c7c2324a86a64c1), UI wording/icons/tray/top-bar can removal (a643999434f7c6194), cloud tester (a0c33b9ec504bf59d, writes docs/PLAYTEST-1DEC.md), controls in rooms: always-on stick + world rotate (a97c29fb32f5597a9), inventory sheet snaps (a33c588bc4556c300), chat bar online-only (a03f9dfeb424282bd). If the session restarts: ListAgents, then SendMessage 'continue' to each running one; cherry-pick their final commits (conflicts are almost always docs/NEWS.md: keep both).
NEXT after those: top bar redesign slice 2 (hanging OPEN sign on the right edge, docs/RESEARCH-CHAT-UI.md), HUD zones (docs/RESEARCH-INVENTORY-HUD.md slices 3,4,7,8), controls backlog (docs/RESEARCH-CONTROLS-CAMERA.md section 7), tester findings (FIXLIST top).
OWNER 1 Dec: UI deserves a lot of attention; not fun yet; chat online-only; NPC lines no chat; sign to the side; many workers allowed.

