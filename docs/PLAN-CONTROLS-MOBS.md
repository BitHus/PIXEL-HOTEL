# PLAN CONTROLS + MOBS (draft 30 Nov 2026, for the owner)

Status: PROPOSAL. Nothing built. Owner answers win over this file. Numbers marked OWNER OPEN are proposals.
Owner, 30 Nov: "there needs to be a mob variety, maybe we should do the walking and block placing separate, keyboard for walking on pc and a joystick on mobile horizon mode? look how other games do it" / "the walking and block placing and fighting will get in the way if not on pc".
Why now: RUN 3D-3 (docs/FIXLIST.md) found fights are stand-and-trade (300 ms tells cannot be dodged), the mine hold-dig runs away, and one finger means walk + place + punch + fight at once.

## PART A: CONTROLS

### A1. What other games do (short)
- Growtopia / Pixel Worlds (2D block worlds, from play memory, not re-checked online): left side moves (arrow pads or a stick), a jump button, and a tap on a tile IN REACH punches or places with the selected item. Moving and acting are already two thumbs.
- Cubic Castles (isometric block realm): on-screen move + jump, tap a block to pull it. Camera hiding blocks is its top complaint (we already plan the cut-away).
- Minecraft Bedrock touch: "Joystick & tap" vs "split controls" (crosshair + break/place buttons). Players say tap is better to aim, buttons are better to control WHICH action happens; crosshair mode causes accidental breaks. Lesson: buttons decide the action, the tap decides the target.
- Terraria mobile: two sticks; Smart Cursor picks the tile for you (yellow box shows the target); Auto Select picks the right tool. Lesson: show the target cell before it is hit.
- Roblox mobile: Dynamic Thumbstick = a floating stick anywhere in the lower-left corner + a jump button bottom-right; custom buttons go near jump. Lesson: a floating stick in a corner zone, actions under the right thumb.
- Stardew Valley mobile: default is tap-to-move + auto-attack; options add a floating left stick (left half of the screen) + ONE right button (tap = use tool, hold = action), and buttons only while a weapon is held. Reviewers: stick + buttons are better in combat, tap is nicer for farm chores. Lesson: offer both, pick the default per activity.
- Diablo Immortal: left stick moves, right attack button auto-targets the nearest enemy, skills next to it. Archero: stick moves, the hero fires automatically ONLY when standing still. Soul Knight: stick + fire button with auto-aim. Lesson: on a phone the game aims, the player times.
- Hades on handheld: stick moves, buttons attack / dash; the DASH (with a moment of safety) is what makes tells fair.
- Landscape: Diablo Immortal, Soul Knight, Archero-likes with two thumbs run in landscape; cozy games (Stardew) allow both. A browser cannot force landscape on iPhone (Android only in fullscreen).

### A2. The core rule (answers the owner)
ON A PHONE, MOVING NEVER SHARES A FINGER WITH ACTING.
- LEFT THUMB = MOVE ONLY. A floating joystick: it appears where the thumb lands in the lower-left zone (about 40% of the width, above nothing else), drag = walk that way, release = stop. It never punches, places, picks or hits.
- RIGHT THUMB = ACT ONLY. A tap on the world or a button acts; it never starts a walk on the floor (one exception below: "walk to and use" a thing).
- PC: KEYBOARD MOVES (WASD or arrows), THE MOUSE ACTS. Same split, two hands.
- Directions are SCREEN directions (up on the stick = up on screen), the camera angle is fixed, so this never changes.
- Movement is free 8-way with wall sliding (a new pure rule in shared/: moveStep(pos, dir, dtMs, grid)), not A*. A* stays for tap-to-walk and NPCs.

### A3. Phone layout (landscape)
- Left: floating stick zone. Right, bottom: ONE big ACTION button (context: Punch / Hit / Use / Pour) and small buttons around it (Dodge in fights; Potion and Food in runs). Hotbar bottom-centre as today, Bag at its end.
- The ACTION button and the target: the game shows ONE TARGET at all times (yellow outline on a cell, a ring under an enemy or thing): the nearest valid target IN REACH in the direction you face (Terraria smart cursor, Diablo auto-target). Action = act on it. A tap on something in reach makes that the target and acts at once.
- Portrait: KEEP IT. Rooms and the tavern stay comfy one-handed: the stick sits lower-left above the hotbar, tap-to-walk is ON by default. Crypt and mine show a one-time "Turn your phone for best play" hint, never a block.

### A4. How each action works under the rule
| Action | Phone (right thumb) | PC (mouse + keys) |
|---|---|---|
| Walk | left stick only | WASD / arrows; click on empty floor still walks (option, default on) |
| Punch a block | tap the block in reach, hold = repeat at its cooldown; or ACTION hits the outlined block in front | left click on a block in reach, hold = repeat |
| Place a block | select it in the hotbar, tap a free cell in reach (ghost cell shown); hold + slide = line | same with the mouse |
| Plant / splice | seed selected, tap the soil, block or young plant in reach | same |
| Use a thing (stove, register, guest, seat, door) | tap it: if far, the avatar WALKS TO IT and uses it (a tap on a THING is never a floor walk, so no conflict); ACTION = nearest usable thing in reach | click it, or E = nearest |
| Pour | hold the ACTION button (or anywhere on the RIGHT half; the stick zone never pours) | hold E / Space or the mouse |
| Fight | ACTION = one swing at the ringed enemy (nearest in front, in reach); tap an enemy = lock it as target and swing if in reach (out of reach: the ring shows, no walk) | left click an enemy = swing; Space = dodge |
| Dodge | Dodge button: a short roll in the stick direction with a moment of safety | Space (or Shift) |
| Potion / food | small buttons | Q / F |
| Out of reach | the target cell shakes red + a tiny "Too far": you walk with the stick yourself | same |
- Reach: BLOCK_REACH as today. Fights: melee reach about 1.5 blocks (OWNER OPEN).
- Mine hold-dig (fixes FIXLIST 3D-3 #3): the held target is the WORLD CELL under the finger; it only changes when the finger moves, never because the camera moved. With the stick you walk, the right thumb holds the next block.
- Diagonal block (FIXLIST 3D-3 #8): allowed if in reach; else the red "Too far" shake.
- PUNCH TOGGLE (OB-4) stays: off = taps never break blocks.
- No JUMP for now: one-block steps are walked up by themselves (PLAN-ONE-WORLD rule 5). A jump button only if parkour comes later.

### A5. Tap-to-walk stays as an option
- FOR RUNS REPLACED (3 Dec) by TWO THUMBS (docs/PLAN-PHONE-CONTROLS-RUNS.md, trial ?controls=thumbs): in runs a floor tap never walks on touch; rooms keep this section.
- Settings > Controls: "Move with": Joystick / Tap to walk / Both. Defaults: phone landscape = Joystick; phone portrait = Both (stick + tap floor); PC = keys + click floor.
- With Joystick only, a tap on EMPTY floor does nothing (a small cell ring, no walk). Taps on things still walk-and-use.
- Hold-to-walk on the floor (OA-1) only exists with Tap to walk on.

### A6. Fights (crypt and mine), what changes in the rules
- dungeon step(run, inputs, dt, rng) gets inputs.move (a direction or none), inputs.attack (target id or "auto"), inputs.dodge. Still 100 ms ticks, deterministic.
- Hits: one hit per press stays the default; holding ACTION repeats at the weapon cooldown (OWNER OPEN, see Q4). No auto-attack while walking (not Archero).
- Dodge: roll about 1.5 blocks in 250 ms, safe for its first 200 ms, cooldown 800 ms (OWNER OPEN).
- Enemy wind-ups get longer, shown by a RED GROUND MARK (circle, lane or cone) and an enemy flash, and drawn through walls (silhouette). See tell tiers in B2.
- Draw the avatar between the last two ticks (fixes the 10 Hz judder, FIXLIST 3D-3 #5).

### A7. Changes to CLAUDE.md (when approved)
- Section 6 MOVEMENT: add "Joystick / keys: free 8-way moveStep in shared/, screen-relative, wall sliding; tap-to-walk A* stays as an option".
- INPUT: replace "any other tap walks" with the split: phone left zone = stick only; right side = act only; a tap on empty floor walks only when Tap to walk is on; a tap on a thing walks-and-uses. Pour: hold the Action button or the right half (never the stick zone). Add the ONE TARGET outline and the Action button. Remove "a hold OR a drag steers the walk" in the dungeon (the stick steers). Hold-dig keeps the world cell.
- Section 10 DUNGEON: "Tap the floor = walk; tap an enemy = walk next to it and hit" becomes "stick or keys walk; Action / click hits the targeted enemy in reach; Dodge". Wind-up 300 ms becomes per-mob tells (B2). Add the dodge.
- CONTEXT_BUTTON_ENABLED (off since OB-1) is replaced by the Action button in landscape.

## PART B: MOB VARIETY

### B1. Archetypes that make simple crawlers fun
Chaser (Hades thugs, Gungeon bullet kin teach dodging) / ranged shooter that keeps distance / charger with a long, obvious tell and a punish window / splitter / exploder (Hades Elysium chariots, Gungeon) / shielded "hit me from the side" / summoner (kill first) / erratic flyer / ambusher (mimic) / ELITE versions of the same (glow, more hp, faster tells) / a mini-boss in a set room. The rule from every source: the player must SEE what is coming, and the counter must be obvious once seen.

### B2. Tell tiers (owner: "some are easy and some are not")
| Tier | Wind-up | Who |
|---|---|---|
| Easy | 900 ms | slimes, first-floor foes |
| Medium | 650 ms | skeletons, archers, worms |
| Hard | 450 ms | bats, elites, boss phase 2 |
Today every enemy has 300 ms: too short to react (FIXLIST 3D-3 #2). All OWNER OPEN.

### B3. Crypt roster (10, original names; all numbers OWNER OPEN)
| Mob | Type | Behaviour + tell | Counter | Floor | Extends |
|---|---|---|---|---|---|
| Bog Slime | chaser | slow hop, swells green 900 ms, then a short lunge | step back, hit after the lunge | 1+ | slime |
| Twin Ooze | splitter | big slime; on death splits into 2 small ones (half hp each) | back off, finish the small ones one by one | 1 (late room) + | slime |
| Rattlebones | chaser | walks straight at you, raises its blade 650 ms, red cone | dodge sideways or step out | 2+ | skeleton |
| Ash Bowman | ranged | keeps 4-5 blocks away, aims 700 ms with a red line on the floor, slow arrow | sidestep the line, rush it (weak up close), use pillars | 2+ | skeleton (new arrow in step) |
| Tomb Ram | charger | paws the floor 1000 ms, a red lane shows; charges straight; hits a wall = dazed 1.5 s | step out of the lane, then hit it while dazed | 2+ | new |
| Wickling | exploder | a walking candle; next to you its flame grows 1200 ms, red circle, then bursts | walk away, or kill it first (1 hit) | 2+ | new |
| Lid Warden | shield | holds a coffin lid, front hits do nothing; lowers it to swing 700 ms | hit its side or back, or right after its swing | 3 | skeleton |
| Gloom Bat | flyer | zigzags, dives with a short 450 ms screech | dodge the dive, hit it as it turns | 2+ | bat |
| Bell Keeper | summoner | stays back, rings a bell 1500 ms to raise 2 small bones (max 4) | run to it first; the bell stops when hit | 3 | new |
| Mimic | ambusher | a chest that wakes (700 ms); tell for sharp eyes: the lid twitches once when you come near | step back when it wakes, hit after its bite | 2+ | mimic |
- ELITE ("ember-touched"): any mob above, orange glow outline, x2 hp, Hard tells, better drop. Max 1 per room, from floor 2 (OWNER OPEN).
- MINI-BOSS: the Gravewarden in the vault room of floor 2: a big Lid Warden that also charges like the Tomb Ram.
- BOSS Bone King (floor 3): phase 1 slam (red ring 900 ms) + calls 2 Rattlebones; phase 2 (half hp) charges (lane 650 ms) and slams faster.
- Round 1 (today: one floor, slimes only) becomes: Bog Slime + Twin Ooze + 1 Wickling in the last room, so the first run already has 3 kinds, all easy.

### B4. Mine roster (5 cave critters)
| Mob | Type | Behaviour + tell | Counter | Depth | Extends |
|---|---|---|---|---|---|
| Cave Slime | chaser | as Bog Slime, grey-blue | as Bog Slime | 1+ | slime |
| Cave Bat | flyer | as Gloom Bat, sleeps on the ceiling until you dig close | as Gloom Bat | 2+ | bat |
| Pebble Mite | ambusher | looks like an ore glint in a wall; dig next to it and it jumps out (600 ms rattle) | step back when the stone rattles | 3+ | new |
| Rock Worm | burrower | moves inside blocks; cracks show where it pops out (900 ms), bites, sinks back | step off the cracks, hit it while it is out | 5+ | new |
| Glint Beetle | fleeing treasure | harmless, runs away carrying gems/ore; drops them if caught; escapes into a hole after 8 s | chase it with the stick: the fun reward mob | 1+ (rare) | new |
- Depth 7+: elites as in the crypt. The cave-in tiles stay as the mine's other danger.

### B5. Proposed numbers (all OWNER OPEN; slime today = 8 hp, hit 2-3)
| Mob | hp | hit | speed px/s | xp |
|---|---|---|---|---|
| Bog / Cave Slime | 8 | 2-3 | 40 | 3 |
| Twin Ooze (+2 small) | 12 (+5 +5) | 3 | 36 / 50 | 5 |
| Rattlebones | 12 | 3-5 | 64 | 5 |
| Ash Bowman | 8 | 3-4 | 56 | 6 |
| Tomb Ram | 18 | 5-7 | 40 / 180 charge | 8 |
| Wickling | 3 | 6-8 burst | 70 | 4 |
| Lid Warden | 16 | 4-6 | 48 | 9 |
| Gloom / Cave Bat | 6 | 2-4 | 92 | 4 |
| Bell Keeper | 10 | 0 | 40 | 9 |
| Pebble Mite | 6 | 2-3 | 70 | 3 |
| Rock Worm | 10 | 3-5 | burrow | 6 |
| Glint Beetle | 4 | 0 | 100 | 2 + loot |
Balance check: npm run simulate:dungeon must stay inside the current death-rate and gold targets before any of this ships.

### B6. Build order (one step at a time)
1. M1 controls core: moveStep + stick + keys + Action button + ONE TARGET, in rooms and runs; tap-to-walk option.
2. M2 fair fights: tell tiers + red ground marks + dodge + interpolated drawing (no new mobs yet).
3. M3 crypt round 1 mobs: Twin Ooze, Wickling. M4: Rattlebones, Ash Bowman (projectiles in step), Tomb Ram, Gloom Bat, Mimic twitch.
4. M5: Lid Warden, Bell Keeper, elites, Gravewarden, Bone King phases. M6: mine critters.
Each new mob: data in config ENEMIES (+ a behaviour id), rules + tests in shared/src/dungeon, a 3D model, its tell drawn.

## SOURCES
- Minecraft Bedrock feedback on split controls vs tap: https://feedback.minecraft.net/hc/en-us/community/posts/4681918652045 and https://feedback.minecraft.net/hc/en-us/community/posts/5592830780813-Combine-crosshair-and-touch-mode-into-one ; bug MCPE-160401 https://bugs.mojang.com/browse/MCPE-160401
- Terraria cursor modes and controls: https://terraria.wiki.gg/wiki/Cursor_modes , https://terraria.wiki.gg/wiki/Game_controls , https://www.player.one/terraria-mobile-guide-learn-basic-controls-130618
- Roblox touch controls: https://devforum.roblox.com/t/psa-removing-legacy-touch-controls/361681 , https://create.roblox.com/docs/ui/cross-platform-design
- Stardew Valley mobile controls: https://wiki.stardewvalley.net/Mobile_Controls , https://www.androidauthority.com/stardew-valley-review-964575/
- Diablo Immortal controls: https://www.denofgeek.com/games/diablo-immortal-control-options-supported-controllers-mouse-keyboard , https://diabloimmortal.wiki.fextralife.com/Controls
- Archero stop-to-shoot: https://www.pocketgamer.com/archero/how-to-play-archero-the-latest-free-mobile-rogueli ; Soul Knight auto-aim: https://apps.apple.com/us/app/soul-knight/id1184159988
- Telegraphing: https://gamedeveloper.com/design/enemy-attacks-and-telegraphing ; Hades readability: https://nex-3.com/blog/hades-ii-has-a-legibility-problem/ ; Gungeon enemies: https://enterthegungeon.wiki.gg/wiki/Veteran_Shotgun_Kin , https://gameranx.com/features/id/47565/article/fiends-and-foes-in-enter-the-gungeon
- Luanti touch controls (a block game on phones): https://docs.luanti.org/for-players/controls/
- In-repo: docs/FIXLIST.md RUN 3D-3, docs/RESEARCH-CUBIC-CASTLES.md, docs/PLAN-ONE-WORLD.md, shared/src/config/dungeon.ts.
- Not verified online (no source found): Growtopia, Pixel Worlds and Cubic Castles touch layouts (from play memory and our Cubic Castles research).

## OWNER QUESTIONS (each with a recommendation)
1. Phone: left floating stick = move only, right side = act only, in ALL places (rooms, realm, crypt, mine)? REC: YES, default in landscape; portrait stays supported with stick + tap-to-walk.
2. With the stick on, does a tap on EMPTY floor still walk? REC: NO in phone landscape, YES in portrait and on PC (Settings > Controls can change it). A tap on a THING (stove, guest, door) always walks there and uses it.
3. Add a DODGE roll (button / Space) with a moment of safety, plus longer tells (900 / 650 / 450 ms) with red ground marks? REC: YES, both, before any new mob.
4. Attack: the Action button auto-targets the nearest enemy in front; HOLD repeats at the cooldown (today: one hit per tap)? REC: YES to auto-target, YES to hold-repeat (no auto-attack while walking).
5. No jump button for now (one-block steps are automatic)? REC: YES, no jump until parkour is a real feature.
6. The mob roster: 10 crypt + 5 mine as above, first slice = Twin Ooze + Wickling in round 1? REC: YES; names, numbers and elites are yours to change.
