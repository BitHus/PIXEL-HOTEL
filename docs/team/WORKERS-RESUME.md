# WORKERS RESUME (both account shortcuts; the manager keeps this current)
Updated 30 Nov 2026 (account 1).

RULE: the game is 3D (docs/PLAN-3D.md). At startup relaunch only what is listed under RUNNING, after checking /myoffice that it is not still running; tell it to continue from the files in the tree. ONLY ONE tester / browser-heavy worker; coders, artists and other workers are not limited (owner 30 Nov). Sonnet by default, Opus only when needed. One coder at a time on shared/ and game/ logic.
UPDATE RULE: when you start or finish a worker, edit this file in the same turn.

## RUNNING
22:25 (owner: use the last 10% too): fish records per species + NEW RECORD + pickup filter, SAVE 47 (sonnet, shared/ slot); find-effects toggle into api/prefs (haiku). If this session ended: check the branch log, relaunch what is not merged. Earlier: CLOUD account 1 (30 Nov ~22:00, usage 72%), branch ccr-d08412c1-dixcpo. Subagents in worktrees (if this session stopped, they are gone: check the branch log; relaunch only what is not merged):
- DONE + merged: room ground drops + bag Drop button, SAVE 46 (shared/src/roomDrops.ts, NOTES ROOM DROPS); room break drops pull from punch range (ROOM_BREAK_MAGNET_PX 112). PC: the SERVER is SAVE 43, client now 46: bump the server before cloud saves go on.
- DONE + merged: find moment (ui/findMoment.ts; Settings 'Find effects', localStorage pb_find_effects: PC should move it into prefs), rarity in toasts; crypt rim materials shared (enemies 4-6 calls) + even wind-up hull (tester: check the red wind-up outline).
HANDOVER: the next session (other account) merges origin/ccr-d08412c1-dixcpo into its own branch first and continues from NEXT.

## STATE
LIVE = c24c3b3: dungeon + mine feel fixes (check exit 0 on a clean copy, 2892 tests) + voxel joystick at /voxel.html (not tried in a browser or on a phone). Server still SAVE 43 vs client 45 (cloud off). All studies done and filed (ROADMAP COMBO ROADMAP, FIXLIST FROM THE STUDIES). Blocky characters (client/src/three/people/blocky/, hooks in the figure.ts report: character.ts setLook -> blockyFigureOf / blockySkinnedFigure, BLOCKY_HIP_Y 0.47, thumbs3d CROPS; recommendation variant B) and 16 blocky monsters (client/src/three/mobs/, createMob; hooks in cryptMobs3d/mineMobs3d) are saved but NOT wired. Sheets: Desktop/PocketBarrel-styletest/blocky and blocky-mobs.

## NEXT (the loop: learn, understand, implement, check, repeat)
1. DONE in the cloud (branch ccr-d08412c1-dixcpo, FIXLIST top): RUN 3D-4 leftovers. PC: merge, check, then the one tester verifies (#5 judder by a rAF sampler, #10, #12, #14, #15, #16).
2. DONE in the cloud: quest-progress bug confirmed and fixed (quests.foldedHours; SAVE_VERSION left at 45, PC decides on a bump).
3. Owner OK on the sheets -> wire blocky characters, then monsters.
4. DONE (cloud): seed multiply built (PLAN-SEEDS-MULTIPLY BUILT; owner delegated the choices, memory seeds-multiply-choices).
5. Readability K0 DONE (cloud): target ghost, phone framing, hit bar, crypt light + rims; left: rim/shadow with the blocky characters, crypt draw calls ~92 (share rim materials).
7. DONE (cloud): room drops + Drop button, rarity everywhere, find moment. NEXT: fish records per species + NEW RECORD (K1 idea 5), pickup filter rare+ (13), find-effects pref into api/prefs, blocky characters (owner OK pending).
6. K1 tavern after the owner answers.

## OWNER OPEN
Blocky character variant (A/B/C) and monsters OK? Tavern questions (docs/PLAN-TAVERN-DEEP.md; manager recommends yes to all, but NO extra pay for the tavern night). Seed pack price = brake (up when plentiful)? Items earned in solo play: tradeable later or not? Voxel controls feedback. PLAN-CONTROLS-MOBS 6 questions; PLAN-ONE-WORLD questions; candy furniture values; Midwinter Lights on 15 Dec thin version or next year; server deploy SAVE 45.
