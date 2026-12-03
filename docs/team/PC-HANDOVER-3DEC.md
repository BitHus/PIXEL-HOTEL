# PC HANDOVER 3 DEC (18:00) — the cloud manager prepared this; do it top to bottom
Written by the cloud manager (branch ccr-d08412c1-dixcpo). Everything below is already on main unless marked RUNNING. SAVE_VERSION is still 53 (no bump today), so a client-only deploy is safe unless a later merge bumps it (check `grep SAVE_VERSION shared/src/config/player.ts`).

## 1. AUTO DEPLOY secrets (5 min, owner) — FIRST
docs/OPS.md "AUTO DEPLOY": make the deploy key, add it on the VPS, add 3 GitHub secrets (POCKETBARREL_HOST, POCKETBARREL_SSH_KEY, POCKETBARREL_KNOWN_HOSTS), then Actions > "Deploy to pocketbarrel.com" > Run workflow (server: auto). Green + site 200 + health = done; then delete the PINNED line in CLAUDE.md, docs/STATUS.md, docs/team/WORKERS-RESUME.md.
If it fails: paste the failing step's log to the PC session; meanwhile deploy by hand: `git pull && npm run check && POCKETBARREL_HOST=<ip> tools/deploy.sh origin/main`.

## 1b. Cloud network: allow the research sites (owner, on the PC only; the phone app cannot do it, and the cloud approval card was refused twice)
claude.ai (browser on the PC) > this project's cloud environment "Default" > Edit > Network access: keep Limited, add every host under docs/team/PC-RESEARCH-QUEUE.md "HOSTS" to Allowed domains (keep "Allow package managers" ticked), save. Docs: https://code.claude.com/docs/en/cloud-environments#network-access. After this, cloud researchers can read the wikis too and the PC research queue can also be worked from the phone.

## 2. Deploy today's main to pocketbarrel.com (if step 1 is not done)
pocketbarrel.com is still on ebccb5f8 (2 Dec). Today on main: update letter (Quill), bag badges / hotbar row / Sort / ready dot, toy blocks, tester fixes (first view, roof fade, target depth), Midwinter Lights (starts 15 Dec, preview ?season=midwinter), castle square CS1 (flag off, ?square=1), furniture R4, realm water 3D + bucket + fish any water. Plus whatever the running workers land (see STATUS line 3).

## 3. Look on a REAL phone (owner, 10 min) — the cloud can only test headless
- Login: does Quill's letter appear and read nicely?
- ?season=midwinter: snow, lanterns, the Midwinter card in the Menu.
- ?square=1: walk to the Seed Barrow, buy a seed. Does the square feel like a market?
- Realm: water, a forged bucket (scoop/pour), fishing in a pond. Spring cushion bounce (toy blocks).
- Tell the manager what feels wrong; the cloud fixes it.

## 4. Deeper research (PC only: the cloud network blocks wikis, Steam, Reddit) — full list + hosts: docs/team/PC-RESEARCH-QUEUE.md
Cloud researchers work from search snippets. On the PC a researcher can read the real wiki pages. Worth it for: docs/RESEARCH-NEXT-BUILDS-3DEC.md (dyes, pond stocking, tool tiers, market stalls, nameplates; RUNNING in the cloud) — check its [inferred] claims against fandom wikis / Steam guides and correct the doc.
Optional: allow the hosts for cloud research in the environment network settings (only from the PC; the cloud cannot change it).

## 5. Merge anything the cloud left on branches
`git fetch --all && git branch -r | grep -E "cloud/|ccr-"` — everything finished is already merged into ccr-d08412c1-dixcpo and main; a branch newer than main = still in progress, leave it to the cloud manager.

## 6. Open with the owner (none urgent)
- L6 picks were made by the manager (crown green, lava-free door zone, Jump/Punch stay, Midwinter numbers as built). Veto if you disagree.
- Castle square: when 4+ stalls are open the manager proposes turning the flag on and shrinking the menu shop to packs (CQ5: after the tester + your 10 minutes).
- 14 Dec: Midwinter letter (the manager adds it; on the PC just deploy).

## PC CHECKS FROM THE CLOUD BATCH (3 Dec night, branch ccr-c8d3634d-c3gm0p; nothing below was seen in a browser)
Do first: merge the branch, `npm run check`, push main, deploy (server first, docs/OPS.md). Then ONE tester pass at 412x915 + 360x780 and one real phone:
1. GROUND DECALS (ST3-4, realm): look, z-fight (0.012 above the top face), cut-away fade, winter snow, draw calls per chunk on a phone, hitch when planting/harvesting (all decal chunks rebuild on a plant change).
2. EVENT PENNANT (ST3-13): unfurl / fold, clear of the compass, chips in the Menu popup, night start / cravings week / Midwinter fire; Midwinter re-announces on every page load (persist the key if wanted).
3. ERRAND BOX (GP3-13): the asker doll at square cell (8,10) may overlap a stall or prop; tap box; panel look; thank-you toast; the regular-lite appears the day after.
4. BAIT (GP3-9): chip row above the hotbar at the lake AND in the realm (freeArea placement), count drops after a cast, refused bait is silent in the realm, rank floor rare+ is the worker's choice (owner to confirm).
5. CAVE GUARDIAN + LODES (GP3-8): glow strength, 1.6x guardian, phase tint, tap pick on the bigger mob (enemyAt uses a fixed height), 3x hp / phases / reward are untuned proposals (owner question: first mine boss OK?), reward repeats each visit (no once-only save field).
6. COMPANION ROWS (GP3-7): lime partner line in rooms and realm, seed card line 'Grows 20% faster beside X', all 8 pairs gain exactly 1.25x (gate).
7. SLOT GRAMMAR (ST3-5): bag + hotbar row only; rank pip top-right may clash with the NEW ribbon; state hearts moved top-left; catalog, trade, board, chips still the old slots.
8. WG12 LANDMARKS: toast "Found: ..." in the realm; no art, no marker; gen 2 sites differ from PLAN-WORLD-GAMEPLAY (mill in orchard, stones in birchwood/heath): owner or lead to confirm; gift value limit 80 gems is the worker's number.
9. PAIRINGS (GP3-10) toast + chalkboard line; LOOP ARROWS (GP3-12) toast after leaving the realm; CHAIN PITCH (GP3-6) listen at 5 fast breaks; SPLICE CLUE (GP3-4) and LINEAGE (GP3-11) lines in the splice dialog / item card; hoe ghost outlines; weekly market line on the cravings chalkboard (I5).
10. NOT BUILT yet: GP3-3 bench hints (needs the SH7 workbench first), chain pitch ring + pour/harvest chain, bag glow for untried splice pairs, GP3-12 compass glow, errand regular-lite check in a real tavern day.

### PC CHECKS, second cloud round (3 Dec ~03:00, same branch; also unseen in a browser)
11. UNDO LINE (W-B7): 'Undo N' chip above the hotbar in rooms + realm; the 6 s window is client-only (server must check lastAt later); a room chip stays up after walking into the realm; place + undo cannot farm quests (checked: nothing counts block_place).
12. BASIC TERRAIN GROW (W-B8): dirt/soil 30 s ... brick 45 s (OWNER OPEN numbers); value per hour of block material at a full farm is up to 3x (farm) / 2x (realm) the old 2 min grow, still 0 gems and capped by punching; ripe-count helper exists but no tag is drawn yet (worker running); new terrain hardness (path/heath 2, cobble 5).
13. WILD PATCHES (G6): placeholder blob markers, punch to pick, regrow 3 h (a proposal: gate says <= half of mixed gems/h), season kinds by UTC month, no art/sound/minimap.
14. LANTERN HUNT (DC15): glimmer height (world2.top + 1), bobbing diamond within 9 blocks, found lamp has no light.
15. GUIDE TAIL (2.3): 3 new steps quests / board / craving at 94-98%; hint text 'It opens at renown rank 1' is the worker's wording.
16. YOUR BESTS card (2.16b): Mug Tower + Barrel Bowling only (darts keeps no best); cheer on a new best.
17. TESTER 3 DEC C low findings 2-6 were fixed by workers but not re-looked at: pennant clear of guide chip, bait chip row (3 visible + scroll), errand toast 5 lines (check ob3.css clamp), market line wording, letter envelope hidden in square/lake.

18. CASTLE SQUARE IS ON FOR EVERY SAVE (3 Dec late): open pocketbarrel.com on the phone with a hard reload: do you land on the square? Does the guide point to Worlds then Your tavern? ?stats on the square plain and ?season=midwinter: tris under 90k? Big town map (L2b) comes next.
