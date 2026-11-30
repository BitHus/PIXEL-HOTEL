# WORKERS RESUME (both account shortcuts; the manager keeps this current)
Updated 30 Nov 2026 (account 1).

RULE: the game is 3D (docs/PLAN-3D.md). At startup relaunch only what is listed under RUNNING, after checking /myoffice that it is not still running; tell it to continue from the files in the tree. ONLY ONE tester / browser-heavy worker; coders, artists and other workers are not limited (owner 30 Nov). Sonnet by default, Opus only when needed. One coder at a time on shared/ and game/ logic.
UPDATE RULE: when you start or finish a worker, edit this file in the same turn.

## RUNNING
CLOUD session 30 Nov (branch ccr-d08412c1-dixcpo), 4 subagents in their own worktrees: seed multiply PROPOSAL (sonnet, docs/PLAN-SEEDS-MULTIPLY.md), tray hidden in runs (haiku), guests bunched at the door after a run (sonnet), K0 target ghost + phone framing (sonnet). The cloud manager merges them into the branch.

## STATE
LIVE = c24c3b3: dungeon + mine feel fixes (check exit 0 on a clean copy, 2892 tests) + voxel joystick at /voxel.html (not tried in a browser or on a phone). Server still SAVE 43 vs client 45 (cloud off). All studies done and filed (ROADMAP COMBO ROADMAP, FIXLIST FROM THE STUDIES). Blocky characters (client/src/three/people/blocky/, hooks in the figure.ts report: character.ts setLook -> blockyFigureOf / blockySkinnedFigure, BLOCKY_HIP_Y 0.47, thumbs3d CROPS; recommendation variant B) and 16 blocky monsters (client/src/three/mobs/, createMob; hooks in cryptMobs3d/mineMobs3d) are saved but NOT wired. Sheets: Desktop/PocketBarrel-styletest/blocky and blocky-mobs.

## NEXT (the loop: learn, understand, implement, check, repeat)
1. DONE in the cloud (branch ccr-d08412c1-dixcpo, FIXLIST top): RUN 3D-4 leftovers. PC: merge, check, then the one tester verifies (#5 judder by a rAF sampler, #10, #12, #14, #15, #16).
2. DONE in the cloud: quest-progress bug confirmed and fixed (quests.foldedHours; SAVE_VERSION left at 45, PC decides on a bump).
3. Owner OK on the sheets -> wire blocky characters, then monsters.
4. Coder (shared/): seed multiply fix (balance tests).
5. Readability items in ROADMAP K0 (target ghost, phone framing, crypt light).
6. K1 tavern after the owner answers.

## OWNER OPEN
Blocky character variant (A/B/C) and monsters OK? Tavern questions (docs/PLAN-TAVERN-DEEP.md; manager recommends yes to all, but NO extra pay for the tavern night). Seed pack price = brake (up when plentiful)? Items earned in solo play: tradeable later or not? Voxel controls feedback. PLAN-CONTROLS-MOBS 6 questions; PLAN-ONE-WORLD questions; candy furniture values; Midwinter Lights on 15 Dec thin version or next year; server deploy SAVE 45.
