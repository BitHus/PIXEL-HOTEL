# RESEARCH: WHAT MAKES BLOCK BUILDING FEEL GOOD (esp. on a phone)

Date: 1 Dec 2026. Supports docs/PLAN-BLOCKS-CUBIC.md (slices B1-B7). Patterns only; original names and art.
Does not repeat docs/RESEARCH-CUBIC-CASTLES.md (camera, realms, loop) or docs/PLAN-ONE-WORLD.md.

## 0. Source quality (read first)
Web search in this session was thin. Official pages (Mojang wiki, Cubic Castles wiki, Growtopia wiki) were
not readable or gave no numbers. Every number below is marked [memory] or is a PROPOSAL to try.
None is verified. Tune by feel.

Sources used (search results, summaries only):
- Minecraft Bedrock touch feedback (Mojang forum): https://feedback.minecraft.net/hc/en-us/community/posts/4681918652045 ,
  https://feedback.minecraft.net/hc/en-us/community/posts/360077603691-Quick-break ,
  https://feedback.minecraft.net/hc/en-us/community/posts/360077499512-Update-the-touch-controls-to-be-more-modern-and-easy-go-use
- Minecraft wiki: https://minecraft.gamepedia.com/Minecraft:_Pocket_Edition (auto-jump text);
  https://minecraft.wiki/w/User:Draft/Controls_(Bedrock_Edition) (draft, sneak/fly)
- Dragon Quest Builders 2 tips: https://www.gamesradar.com/dragon-quest-builders-2-tips ,
  https://gameranx.com/features/id/176756/article/dragon-quest-builders-2-10-tips-tricks-to-help-you-become-a-master-builder-beginners-guide/ ,
  https://www.pcgamer.com/dragon-quest-builders-2-guide-tips , https://kotaku.com/when-minecraft-meets-dragon-quest-1760540520
- Cubic Castles reviews: https://mmohuts.com/review/cubic-castles , https://mmos.com/review/cubic-castles ,
  https://gameslikefinder.com/review/cubic-castles/ , https://store.steampowered.com/app/317470
- Growtopia: https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/ ,
  https://en.wikipedia.org/wiki/Growtopia
- Roblox, Hytale, Trove: nothing usable found; only [memory].
- Our code: client/src/voxel (controls.ts, move.ts, target.ts, camera.ts, path.ts).

## 1. What we already have (client/src/voxel)
- move.ts: wall slide, auto hop 1 up (needs head room), step off up to MAX_DROP, lava and 2-high walls stop you, body 0.6 wide, 4 blocks/s.
- target.ts: ONE target in front of the avatar (punch = nearest block in reach; place = nearest free cell touching a block). The Action button acts on it. The face is the one toward the avatar.
- camera.ts: fixed iso (30 deg down, 45 deg plus quarter turns), eased follow, pinch/wheel zoom, a cut-away tube vector.
- So we are close to an avatar-aimed model with no crosshair. The gaps: face choice by finger, feedback, see-through, jump, ledge safety.

## 2. Findings per topic

### 2.1 Placing
- Minecraft touch: tap the spot to place. Players like swipe-and-tap. The crosshair split mode is disliked: you cannot move the crosshair and act at the same time (Mojang forum). Do not make aim and act fight for one thumb.
- Pointing at a block FACE builds outward from it. Holding place adds blocks in a line until you run out of blocks or space (DQB2 guides). This is the fast-wall pattern.
- DQB trick: aim down, jump, place under you to climb (GamesRadar). A self-built tower is a core move. It needs jump plus "place under feet".
- Ghost: Minecraft shows a face outline, DQB a cursor box [memory]. Both show WHICH block. Our B2 ghost of the exact shape is stronger.
- Undo: Minecraft, Cubic Castles and Growtopia have no undo in play [memory]. Fast breaking, and getting the block back, IS the undo.
- Reach: Minecraft about 4.5 blocks [memory]. Short reach keeps phone aiming easy.
- Standing on the edge: Minecraft needs sneak to bridge without falling [memory]. A phone has no easy sneak, so ledge safety should be automatic (2.3).

### 2.2 Breaking
- Bedrock mobile: HOLD to break. Players call it slow and ask for a quick-break option and a visible long-press indicator (forum "Quick break" and touch threads). One thread cites 800 ms as too slow.
- Lesson: a visible ring or crack on the held block is not optional. Without it, hold feels dead.
- Crack stages: Minecraft has 10 [memory]. Growtopia shows cracks and breaks in a few punches [memory, unverified count].
- Sound per material: Minecraft has break, step and place sounds per material [memory]. Our B5 matches.
- Drops pop out and are pulled in after a short delay [memory]. We already have this (ROOM DROPS). Cubic Castles pulls blocks with bare hands, no tool animation (see RESEARCH-CUBIC-CASTLES).
- Tool speed: soft materials fast, ore slow, tools multiply [memory]. We have hardness in blocks.ts.

### 2.3 Moving on blocks
- Minecraft touch: walking at a block one higher jumps by itself (wiki text). Players still ask for a jump button with hold-repeat, and for swapping jump and sneak (forum).
- Sneak on mobile is a toggle button and feels awkward (forum). Better: ledge safety by default while building [proposal].
- Step height: Minecraft step 0.6, jump about 1.25, fall damage from 3+ blocks [memory]. Our hop 1 / drop MAX_DROP is in the same safe range.
- Stairs and slabs are walked without jumping; ladders climb while you push toward them [memory].
- Cubic Castles: the fixed camera is loved for platforming but hides the avatar behind blocks and trees; no cut-away; "cannot look down" (mmos.com, Steam reviews).
- DQB: the camera is "the most awkward part", especially indoors; tip is to build tall upper floors to see in (Kotaku, GameSkinny). First person is used for tunnels (PC Gamer). A fixed iso camera needs a see-through fix, not more camera freedom.
- Fade/cut-away of things between camera and player is common in modern iso games [memory]. camera.ts already has the tube vector.

### 2.4 Size, limits, first builds, complaints
- Cubic Castles realm is small ("quite limited", about 4-5 deep per Steam reviewers). No official number found.
- Growtopia worlds are a bounded wide strip (about 100 x 60) [memory, unverified]; starter worlds are land under sky (Ubisoft news). Bounded worlds can be finished.
- First builds: a house box with a door, then a tower or bridge, then a farm [memory]. DQB teaches by giving you a room to build.
- Top complaints found: camera hides things (Cubic Castles, DQB); hold-to-break slow and unclear (Bedrock); crosshair blocks multitasking (Bedrock); buttons cannot move or swap (Bedrock); quest log and tutorial hard to find (Cubic Castles).

### 2.5 Mobile UI layout
- Bedrock: stick bottom-left, jump/sneak/action bottom-right, hotbar bottom-centre, inventory next to it [memory]. Players want movable buttons and a jump/sneak swap (forum). Offer a left-hand mirror early.
- Mode switch: a build/break toggle costs a tap per change. A tool-in-hand model (fist breaks, a block places) needs none. Our hotbar already works that way.
- Thumbs live in the bottom corners; keep the centre free to see the build [memory]. Our 3D HUD free-area rule agrees.
- DQB hold-place-and-slide for lines is the best fast-wall pattern (Gameranx); on touch it is a drag along a face plane.

## 3. APPLY TO POCKETBARREL (numbers are PROPOSALS to try)

B2 FACE PLACING + TARGET
- Pick the face under the finger by raycast. The avatar-facing target stays the stick-mode default. No crosshair mode.
- Ghost = the exact block (shape and facing). In reach: solid outline plus soft fill. Out of reach: dim, dashed. Try reach 4 blocks.
- Hold 250 ms on a face, then drag = a line along that face plane (one block per cell, stops at reach, an obstacle or an empty bag). Show a count chip "x5". Lock to the first face plane.
- Tap out of reach: walk closer, then act (BG5b today). Every refusal gets a one-line toast saying why.
- Undo: not in v1; fast breaking returns the block. Later maybe a 10 s "Undo line" chip after a drag-line.

B3 MOVING ON BLOCKS
- Keep hop 1 and drop 3. Add a jump button (above the Action button): apex about 1.25 blocks, air time about 0.45 s.
- LEDGE STOP while a block or fist is the tool and stick push is under about 40%: do not step off a drop of 2 or more; full push walks off. This replaces a sneak button. Try it first.
- Place under feet: airborne with a block selected, Action places under the avatar (tower trick).
- No fall damage; soft landing squash and thud. Falls over 6 blocks return you to the last stand spot.
- Stop auto-hop for 300 ms after a place, so you do not climb the wall you build.

B4 NOTHING HIDES YOU (ship WITH B2)
- Reuse the cut-away tube from camera.ts: blocks between camera and avatar fade to about 25% inside a radius of about 1.5 blocks; fade the layers above when under a roof. Draw an avatar outline through blocks.
- The same for the target: a ghost behind a block draws its outline through it.
- Keep the fixed angle and quarter turns. This is the fix Cubic Castles never shipped.

B5 FEEL
- A ring or first crack shows within about 80 ms of holding. Fist break times to TRY: dirt and leaf 0.3 s, wood 0.6 s, stone 1.0 s, ore 1.5 s; one crack stage per fifth. Never over 2 s for a common block.
- Pitch rises a little per hit. One voice per material (wood, stone, soil, glass, leaf), the same voice for a soft "thock" on place, step sounds per material.
- Chips fly from the HIT face; drops pop and fly in (ROOM DROPS delay).
- Settings: Quick break (x2 speed). A setting, never paid.

B1 REALM ON THE SAVE
- Start small and bounded, then grow. Try 24 x 24 land, 16 up, 8 down. Numbers live in config. Bounded realms look finished [memory].
- Starter kit: a ready 3 x 3 plot with a marked door cell, 20 common blocks, a quest "build walls to the door".
- Replace "max 3" only in the realm; rooms keep max 3 until the owner decides (Q53).

B6 SHAPES AND BLOCKS THAT DO THINGS
- Stairs and slabs are walked without jumping; ladders climb on push. A second tap on a hotbar block cycles shape (full, slab, stair).
- Toy blocks come after walking and breaking feel right.

B7 THE TAVERN BUILDING
- Door block plus front = entrance. Walk in with a 0.3 s fade, no loading screen if possible.

Mobile layout (all slices): stick bottom-left (mirror in Settings), Action right with Jump above it (both at least 56 px), hotbar bottom-centre with Bag at its right end, mode = what is in hand, no build/break toggle, HUD never covers the free area.

## 4. PITFALLS
- Crosshair modes: aim and act fight for one thumb.
- Silent, slow hold-to-break feels broken without a ring or crack.
- Avatar or target hidden behind blocks: the #1 complaint. Do not ship B2 without B4.
- Auto-hop climbing the wall you just placed.
- Placing inside the avatar: keep the bodyCells check; offer "under me" only when airborne.
- Falling off ledges with a phone thumb: ledge stop.
- A drag line that bends across two faces: lock the plane.
- Empty unbounded realm and no starter plot: new players stare at nothing.
- Button clutter: keep to stick, Action, Jump, hotbar.
- Place-and-break farming: placed blocks stay gem-free (CLAUDE.md K2).

## 5. OPEN QUESTIONS FOR THE OWNER (max 4)
1. Ledge safety: stop at edges while building (like auto-sneak) or a real sneak button? AANRADER: automatic stop, no button.
2. Blocks between camera and you fade out so you always see yourself and your target (Cubic Castles does not)? AANRADER: yes.
3. Realm start size: small and finished (24 x 24, grows) or big and open? AANRADER: small and growing.
4. A Quick break setting (x2 break speed) for phones: OK, or the same speed for all? AANRADER: OK as a setting.
