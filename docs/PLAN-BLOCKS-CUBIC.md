# PLAN: BLOCKS THAT PLAY LIKE A BLOCK WORLD (cloud manager, 1 Dec 2026)

Owner, 1 Dec: "The blocks need to be more like Cubic Castles; they are still very weird to play with."
Patterns only (CLAUDE.md 1): an isometric voxel realm you build freely; our blocks, art and names stay original.
Sources: docs/RESEARCH-CUBIC-CASTLES.md, docs/PLAN-ONE-WORLD.md (owner 30 Nov: "the world more like Cubic Castles"), the /voxel.html prototype (client/src/voxel), NOTES "3D STICK IN ROOMS", NOTES stair blocks (STYLE slice 7).

## 1. Why our blocks feel weird today (checked in code, 1 Dec)
1. TWO block systems. The game's blocks live INSIDE furnished rooms (hotel, tavern, farm) as a per-cell STACK of at most 3 (BLOCK_STACK_MAX 3, shared/src/blocks.ts). The real block feel (free voxel world, place on any face, hop up, step off ledges, chunk meshes) exists only in the separate prototype /voxel.html, which has no save, no GameAPI and is not reachable from the game.
2. You place on CELLS, not on FACES. A tap picks a floor cell and the block goes on top of that cell's stack. Cubic-style building puts a block against the face you touch (side, top), so walls, overhangs and bridges are natural. We cannot build sideways or overhangs at all.
3. Height is capped at 3 and rooms are small and furnished; blocks fight furniture, door zones, seats and guest paths (many refusals: 'stack_full', door route, counter staff spot). Building feels like being told no.
4. Standing on blocks is new and partial: since 1 Dec the avatar rises onto stacks and walks stair ramps (STYLE slice 7), but every full block is climbable without stairs (NAV_STEP_MAX 1), guests/cat stay on level 0, there is no jump and no ledge drop feel.
5. The camera is fixed and blocks hide the avatar and the target (PLAN-BUILD-ORDER 4.1: no fade code in three/room, blocks).
6. Feel: every punch sounds the same 'hit', every break a 'pop' (PLAN-BUILD-ORDER 2.6); the place ghost shows a cube even for stairs; hold-to-place makes lines on cells only.

## 2. Direction (proposal): ONE block world = the REALM, rooms stay for the tavern
Follow PLAN-ONE-WORLD: the free block world is your REALM (an island you own), built from the /voxel.html engine brought into the real game on the GameAPI and the save. The tavern, hotel and cellar stay furnished ROOMS (Travellers Rest heart), entered through a building/door on the realm. Room blocks become a small decor feature (or are moved out of rooms, owner question 53).

## 3. Slices (each = rules in shared/ with tests, then 3D; SAVE bumps where noted)
B1 REALM ON THE SAVE (L, SAVE bump): shared/src/realm/ = a voxel grid per player (size per PLAN-ONE-WORLD: dig 8 / build 8, land that grows), place/punch/plant rules reuse blocks.ts data (hardness, drops, seeds multiply, room-drops magnet, no gems from placed blocks); GameAPI realm calls; the Worlds panel gets "My realm"; the voxel renderer (client/src/voxel: chunks, mesher, AO, atlas) moves into client/src/three/realm/ and draws from the API state.
B2 FACE PLACING + TARGET (M): a tap/hold picks the FACE under the finger (raycast on the chunk mesh); the ghost shows the exact block that will appear (stairs shape and facing too); out of reach = dim and dashed (VS 1 ghost already exists in rooms); drag = a line along the face plane; hold-to-break repeats on the block under the finger (BG5b rules).
B3 MOVING ON BLOCKS (M): auto hop 1 up, step off up to 3, wall slide (the voxel move.ts rules) under the joystick / WASD (1 Dec stick); a JUMP button (and Space) for a 1-block jump with a short arc (needed for parkour, ROADMAP K4) [OWNER 52]; ladders and stairs as climbable shapes.
B4 NOTHING HIDES YOU (M, = PLAN-BUILD-ORDER 4.1): blocks and builds between the camera and the avatar/target fade to a ghost (cut-away tube like the voxel prototype) so you always see what you build.
B5 FEEL (S-M, = PLAN-BUILD-ORDER 2.6 + crack stages): hit pitch rises per hit, a voice per material (wood, stone, soil, glass, leaf), crack overlay stages, chips that fly away from the hit face, a soft place 'thock', block drops pop and fly in (room drops rules).
B6 SHAPES AND BLOCKS THAT DO THINGS (M each, ROADMAP K2): slabs, posts, rails, doors, windows; then the decided toy blocks (song block, spring cushion, bell, lantern; Q28 never dice) and a start/finish pair for a parkour lane (PLAN-FUN-MINIGAMES 2.6).
B7 THE TAVERN BUILDING (M): place a door block + a front on the realm = the tavern entrance (PLAN-ONE-WORLD step 13); walking in loads the tavern room as today.

## 4. Order and owner questions
Order: B2 + B5 can start first INSIDE today's rooms (they help at once), then B1 (the big one), B3, B4, B6, B7. B1-B3 replace the "rooms only, max 3" rules in CLAUDE.md 5 BLOCKS, which is a FIXED decision: the owner decides first.
Owner questions (also in docs/OWNER-DECISIONS.md part I):
52. Blocks get their own free block world (your realm, like /voxel.html but saved and in the game): place on any side of a block, build higher than 3, walk and hop on blocks, a jump button; the tavern and hotel stay rooms you enter through a door? AANRADER: ja (this is PLAN-ONE-WORLD).
53. And blocks INSIDE the tavern/hotel rooms: keep them (max 3, as decor) or remove them from rooms once the realm exists? AANRADER: keep for now, decide after B1 is played.
54. First two quick wins now in the rooms: exact face/cell ghost incl. stairs + better block sounds and crack stages (B2-lite, B5)? AANRADER: ja.
</content>
</invoke>

## 5. RESEARCH (1 Dec 2026): docs/RESEARCH-BLOCK-FEEL.md
Sources and proposal numbers (search was thin; numbers marked [memory] there). The 5 changes that matter most:
1. B4 ships WITH B2, not after: blocks between camera and avatar AND target fade (cut-away tube); the #1 complaint in Cubic Castles and Dragon Quest Builders.
2. B2 picks the FACE under the finger; ghost = exact shape; hold 250 ms then drag = a line along that face plane. No crosshair mode.
3. B5 hold-to-break shows a ring or crack at once and stays short (try dirt 0.3 s, stone 1.0 s, never over 2 s common); per-material sound, rising pitch.
4. B3 ledge stop replaces a sneak button, plus a jump button and place-under-feet while airborne for towers.
5. B1 realm starts small and bounded (try 24 x 24, 16 up, 8 down) with a ready plot and a "build walls to the door" quest.
New owner questions: RESEARCH-BLOCK-FEEL section 5.
