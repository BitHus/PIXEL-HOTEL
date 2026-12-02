# RESEARCH: CONTROLS AND CAMERA ON A PHONE (1 Dec 2026, research worker)

Owner ask (1 Dec): "Research how those games do their CONTROLS and UI so ours feels smooth." Topic here: stick, tap-to-move, acting vs moving, buttons, camera turn, zoom, one hand, orientation, accessibility, complaints. Patterns only: no game's assets, names or layouts are copied.
Builds on docs/PLAN-CONTROLS-MOBS.md (part A, not repeated) and docs/RESEARCH-GAPS.md section 1. Owner feel note: docs/team/memory/owner-feel-1dec.md.

Marks: [S] a source below says it. [R] taken from an earlier repo research file (sourced there). [G] my guess or a number I propose (OWNER OPEN until tested). [M] from play memory, not sourced.

HONEST LIMITS: in this cloud session WebSearch worked but WebFetch could not reach wiki.stardewvalley.net, minecraft.wiki, terraria.wiki.gg, create.roblox.com, docs.luanti.org (host not allowed; allow them in the session network settings if a deeper pass is wanted). Reddit, Fandom and Google Play text were not reachable. So most facts below come from search snippets of the pages named, plus the repo's earlier research. No source found gives exact joystick pixel sizes or a dead-zone percentage: all numbers in the SPEC are [G] and must be tuned by the owner on a phone.

---------------------------------------------------------------------
## 1. PER GAME (short fact lists)

### Growtopia (mobile)
- Punch reach default 3 tiles; with the fist you tap a nearby tile or use a punch button; tapping the fist slot swaps fist and wrench [R, growtopiawiki.com/w/Fist, via RESEARCH-GAPS 1].
- Move is an on-screen pad/arrows plus a jump button, acting is a tap on a tile in reach [M]. No sourced complaint list found (searches only returned a beginner guide that confirms tap-to-punch and place, https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/ [S]).
- Lesson [G]: both "button hits what is in front" and "tap any tile in reach" exist side by side; thumbs are split (move left, act right).

### Pixel Worlds
- Phone: move ARROWS and a jump button at the bottom; TWO ways to hit: a punch button (in front) and the fist tool (tap any block in reach) [R, pixelworlds.wiki.gg/wiki/Game_Guide, age unknown]. Zoom has its own button [R].
- Complaints from itch.io-era comments: controls "too small and placed at the center of the screen", the left dpad "doesn't work as intended", no auto-rotate, stutters; a developer said controls were "our biggest complaint now" [S, https://www.pocketgamer.com/pixel-worlds/ and the itch.io posts the search returned; old builds, may be fixed].
- Lesson [G]: size and placement alone made controls the top complaint.

### Cubic Castles
- PC: WASD, Q/E turn the camera, Space jump (double jump, stomp), left click acts with a switch "pull blocks" vs "just interact" [R, wwgdb.com via RESEARCH-GAPS].
- Android: a Play review says the joystick cannot be adjusted and is hard to reach on wide screens [R, RESEARCH-GAPS]. A review lists the FIXED CAMERA as a drawback: "your ability to mine is heavily tied to what the camera can clearly show" [S, https://mmohuts.com/review/cubic-castles].
- Lesson [G]: (1) a stick that cannot move or resize is a complaint, so floating plus a size setting; (2) hidden blocks need rotation or a cut-away; we have both.

### Habbo (mobile app / Habbo Hotel Origins)
- Tap-to-walk in a fixed iso room; the room is not rotated by the player [M]. Search found no review about tap-to-move; mobile reviews mention freezes, crashes and glitches "when typing in chat, moving, or navigating rooms" [S, https://gamebrain.co/game/habbo-original-metaverse], and a review says Origins is built around desktop windows [S, https://rawg.io/reviews/657128].
- Lesson [G]: tap-to-walk is fine for a social room but chat and keyboard overlays must never block the view or the walk; stability on a phone beats features.

### Travellers Rest
- PC only: WASD or arrows plus keys for inventory, recipes, quests, use [S, https://www.magicgameworld.com/?p=54918]. Review summaries complain about slow progression, repetition and bugs, not controls [S, https://vaporlens.app/app/1139980/travellers_rest].
- Lesson [G]: keyboard-first with "use" on one key; the PC feel (WASD + E) must stay as good as the phone.

### Minecraft Pocket / Bedrock
- Touch has a circular joystick and a separate JUMP button on the right; the joystick can be hidden or made non-static so it "appears wherever you touch"; SPLIT CONTROLS give dedicated attack and place/use buttons with a crosshair [S, https://feedback.minecraft.net/hc/en-us/community/posts/4681918652045].
- Complaints: action buttons (attack, place, jump) "can accidentally slide off the button, moving the camera"; players cannot sprint, jump and hit at once because of button positions; many want split controls and the old D-pad back; a post asks for a toggle so place/attack buttons do not rotate the camera [S, same thread; https://feedback.minecraft.net/hc/en-us/community/posts/37857557686797-Toggle-camera-rotation-with-place-attack-buttons].
- Lesson [G]: a finger that starts on a button must stay that button's finger; offer aim-by-tap and buttons.

### Roblox mobile
- DynamicThumbstick = "a dynamic thumbstick appears where the user initially presses down"; the camera turns with a drag of another finger; developers report the stick zone can take almost the whole screen and swallow camera drags, and the standard fix is "a touch on the right half only turns the camera" [S, https://devforum.roblox.com/t/psa-removing-legacy-touch-controls/361681 and https://devforum.roblox.com/t/help-with-mobile-camera-rotation/3097456]. The thumbstick can cover game UI [S, https://devforum.roblox.com/t/mobile-navigation-thumbstick-covers-important-game-uis/205611].
- Lesson [G]: floating stick in a corner zone, camera on the other half, keep game UI out of the stick zone.

### Stardew Valley mobile
- Default tap-to-move with auto-attack; options: tap-to-move + joystick, + joystick and buttons (tap works everywhere except on the virtual controls), an invisible joystick (left half, "that spot becomes the center of the joystick") with one or two buttons on the right, and controls that only show when a weapon is held [S, https://wiki.stardewvalley.net/Mobile_Controls via search; https://toucharcade.com/2018/11/01/stardew-valley-mobile-controls-update/].
- Complaints: lag on swipe-to-move on Android in a later version, a request for customisable joystick position and transparency, a player who fell back to "tap to move" [S, https://forums.stardewvalley.net/threads/touch-control-delay-responsiveness-issue-on-android-v1-6-15-3.54450/].
- Lesson [G]: offer both models, pick the default per activity; input lag kills trust more than any layout.

### Terraria mobile
- Smart Cursor picks the tile for you but "can backfire unexpectedly, especially if the player has not realized it is active"; "auto-filling with blocks ... on mobile is quite unreliable"; an "Aim Only" mode prevents accidental destruction of structures; guides suggest turning it off for precise building [S, https://terraria.wiki.gg/wiki/Cursor_modes via search]. An App Store review says moving and placing blocks at once, and fighting, is too hard [S, https://apps.apple.com/my/app/id640364616].
- Lesson [G]: show the target before it is hit; never let an assist destroy things silently; keep a precise mode.

### Hay Day (tap-and-drag farm)
- Praised: "smooth and nonintrusive", tap a plot then run the finger across the field to harvest, zoom and pan [S, https://www.gamezebo.com/reviews/hay-day-review/, https://www.appgamer.com/hay-day/reviews/]. Swipes instead of repeated taps are liked [S, https://alternativeto.net/software/hay-day/about].
- Lesson [G]: one drag = a whole row of the same action (we have hold-and-slide line place/punch).

### Genshin-style joystick action game
- Touch drives movement, camera and combat; camera sensitivity is a setting; fine camera adjustment and bow aiming are weaker than on a controller; the community "often complains about the absence of a custom HUD option" [S, https://www.androidcentral.com/genshin-impact-review, https://www.touchtapplay.com/genshin-impact-mobile-controls-and-settings/ via search].
- Lesson [G]: a camera sensitivity slider and a custom HUD layout are expected on a phone.

### General guidance (not a game)
- Apple HIG: show the thumbstick "wherever the player's thumb lands" instead of a static spot [S, https://developer.apple.com/design/human-interface-guidelines/game-controls via search]. Touch targets at least 44 pt (Apple) and 48 dp (Material) [S, https://developer.apple.com/design/tips].
- Dead zone: use a SCALED RADIAL dead zone (rescale the rest of the range), not a clipped axial one, which loses the precision inside it [S, https://www.gamedeveloper.com/disciplines/doing-thumbstick-dead-zones-right]. A dead zone should not exceed the thumb [S, Godot Virtual Joystick DX page via search].
- Fixed stick = a reliable spot players get used to; floating stick = no covering of the play area and no hunt for it [S, https://www.construct.net/fr/tutorials/touch-stick-controllers-241].
- Rotation gesture: pinch is the safe default; rotation is less common; "consider a UI rotation handle if accidental rotation would be frustrating"; two-finger rotate and pinch tolerances may still confuse; near-miss presses on buttons leaked into camera rotation until the touch area was enlarged [S, https://cursa.app/en/page/touch-controls-for-mobile-games-input-patterns-and-feedback ; https://itch.io/devlog/635507/touch-cameracontroller.amp ; https://discussions.unity.com/t/twist-to-rotate/68831].
- Accessibility: adjustable size, spacing, position and transparency of all touch targets, preset layouts, 3 saved layouts (Prince of Persia: The Lost Crown), remappable actions [S, https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107 ; https://news.ubisoft.com/en-us/article/7HvHq2SIDTcXg6ap0v4QgD/prince-of-persia-the-lost-crown-mobile-accessibility-spotlight]. Resizing a button must resize its hit area, not only the icon [S, https://accessible.games/accessible-player-experiences/access-patterns/personal-interface/]. One-handed pattern: stick and actions on the same side, buttons within thumb reach above the stick [lower-authority blog, same search].

---------------------------------------------------------------------
## 2. COMPARISON TABLE

| Game | Move | Act | Stick type | Camera on touch | Jump/dodge | Known pain |
|---|---|---|---|---|---|---|
| Growtopia | pad/arrows [M] | tap tile + punch button [R] | pad | fixed 2D | jump [M] | none sourced |
| Pixel Worlds | arrows [R] | punch button + fist tap [R] | pad | fixed 2D, zoom button | jump button | too small, centre-placed, janky [S] |
| Cubic Castles | joystick [R] | tap/click block, mode switch [R] | FIXED, not adjustable [R] | fixed (Q/E on PC) | jump + double [R] | stick unreachable on wide screens, camera hides blocks [R,S] |
| Habbo | tap floor [M] | tap furni/avatar [M] | none | fixed iso | none | crashes, chat blocks view [S] |
| Travellers Rest | WASD (PC) [S] | E / click [S] | n/a | fixed | none | none about controls [S] |
| Minecraft BE | joystick, static or floating [S] | tap or split buttons [S] | both | drag to look | jump button right [S] | buttons slide, camera moves [S] |
| Roblox | dynamic thumbstick [S] | game's own buttons | FLOATING left zone [S] | drag on right half [S] | jump button right | stick zone eats camera drags, covers UI [S] |
| Stardew | tap-to-move default, optional stick (invisible, left half) [S] | auto + 1-2 right buttons [S] | floating/invisible [S] | none (2D) | none | swipe lag, no stick customise [S] |
| Terraria | joystick [S] | smart cursor / aim only [S] | fixed | none (2D) | jump button | smart cursor surprises, move+place hard [S] |
| Hay Day | tap + drag | tap + drag over plots [S] | none | pan + pinch [S] | none | none (praised) [S] |
| Genshin-like | left stick [S] | right buttons | floating left | right-half drag, sensitivity [S] | jump/dodge buttons | fine aim, no custom HUD [S] |

---------------------------------------------------------------------
## 3. TOP 12 PATTERNS THAT MAKE TOUCH CONTROLS FEEL SMOOTH

1. FLOATING STICK where the thumb lands, in a zone on one side (Apple HIG, Roblox, Stardew invisible stick) [S].
2. ONE FINGER = ONE JOB FOR ITS WHOLE LIFE: the stick finger never acts, a button finger never turns the camera, even if it slides off [S Minecraft complaint; G].
3. SCALED RADIAL dead zone, small (about 10-15% of the radius), and a stick base that FOLLOWS a thumb pulled past the ring so it never runs out of room [S dead-zone article; our dragBase already does it].
4. Movement is camera-relative and 8-way with a small angle snap so straight lines are easy to hold [G; we have 10 degrees].
5. Acting and moving never share a finger: left thumb moves, right thumb acts (Growtopia, Pixel Worlds, Genshin, Minecraft split) [S/R].
6. Show the target BEFORE the hit (outline, ring) and never let an assist destroy silently (Terraria) [S].
7. Buttons: few, big, at the screen edges where thumbs rest, hit areas bigger than the icon, spacing so a near miss does not hit the neighbour or fall through to the camera [S].
8. A tap on a THING walks there and uses it; a tap on empty floor either walks (tap mode) or does nothing (stick only): ONE rule, the same everywhere (Stardew offers it as a choice) [S].
9. Camera turns in QUARTER STEPS that ease and snap, because the world is blocky and placing needs a known view; free zoom by pinch; no accidental rotation [S rotation advice; G].
10. Pinch zoom is the primary two-finger gesture; rotate is gated (clear angle threshold, slow ease) so a zoom never twists the room [S].
11. Fast honest feedback: stick base and thumb drawn at once, target ring within one frame, no input lag (Stardew lag complaint); never block input with a toast or panel [S].
12. Let players tune it: stick size, side (left-handed), opacity, button size, camera sensitivity, a layout reset; sensible defaults first [S accessibility].

---------------------------------------------------------------------
## 4. THE 8 MOST COMMON COMPLAINTS AND HOW TO AVOID THEM

1. "Controls too small / badly placed / cannot be moved" (Pixel Worlds, Cubic Castles, Genshin HUD) -> floating stick, size + side + opacity settings, 48 px minimum hit areas, resizing changes the hit area.
2. "A button press slid off and the camera moved or I hit something else" (Minecraft) -> pointer capture per control; a finger that began on a control or the stick never becomes a camera or walk finger; larger touch areas.
3. "The assist did something I did not want" (Terraria Smart Cursor, Minecraft crosshair breaks) -> show the target ring first; punch toggle (we have it); no auto-destroy; a precise mode.
4. "Moving and acting at the same time is hard" (Terraria review, Minecraft sprint+jump+hit) -> two thumbs: left moves, right acts; actions near the right thumb's rest, not across the stick.
5. "The stick zone covers UI / eats my taps" (Roblox) -> stick zone only in the lower-left, nothing important inside it, an open panel wins over the stick.
6. "Camera hides things / rotates by accident / cannot rotate" (Cubic Castles, rotation devlogs) -> quarter-turn buttons, gated twist, wall cut-away, one finger never rotates the camera.
7. "Lag or janky input" (Stardew Android, Pixel Worlds) -> pointer events only, no heavy work per tap, stick vector read once per frame, 60 fps target on mid phones.
8. "Mode flips and I do not know why" (our owner: "sometimes a joystick, sometimes not") -> ONE model on touch in every orientation; the mode changes only by an explicit setting.

---------------------------------------------------------------------
## 5. CHECK OF THE CONTROLS WORKER'S CHOICES (always-on floating stick, two-finger twist + quarter-turn buttons)

CONFIRMED
- ALWAYS-ON FLOATING STICK on touch: matches Apple HIG, Roblox, Stardew's invisible stick, and the owner's "one consistent joystick" [S]. Always on in landscape AND portrait.
- QUARTER-TURN BUTTONS: good (rotation advice: give a handle or button so rotating is deliberate) [S]. Keep PC Z / C and right-drag.
- TWIST to rotate: acceptable ONLY with the guards below; twist vs pinch confusion and accidental rotation are the documented failure [S].

CORRECTIONS
1. Twist guard: start rotating only after the two fingers' angle changed by at least about 12 degrees AND the arc change is larger than the spread change; while rotating ignore zoom, while pinching ignore twist; lock the chosen gesture until both fingers lift [G]. Rotation follows the fingers; on release it eases to the nearest quarter (snapStep / springAngle exist).
2. The stick finger is never part of a twist or pinch (hooks.own already does this), so a twist needs two OTHER fingers; correct, keep it.
3. Stick direction latch: while the room eases through a quarter turn (about 0.25-0.35 s) keep the walk direction in the world frame of the turn's start, else the avatar curves under the thumb; re-read the screen vector after the turn [G]. (Genshin-like games re-read live; a latch is calmer for a blocky game.)
4. Turn buttons live outside the stick zone, big hit areas, pointer-captured; a slid-off finger rotates nothing.
5. Keep "Move with: Both" as the touch default in EVERY orientation. Today defaultMode returns Joystick in landscape and Both in portrait: that IS the owner's "sometimes a joystick, sometimes not". With Both, a tap on empty floor walks everywhere and the stick still never acts.
6. Remove the By-place trial (controlsStyle 'place', its Settings entry and the ?controls= flag) once Both is the default, or the owner gets a second hidden mode.

---------------------------------------------------------------------
## 6. SPEC FOR POCKETBARREL 3D (all numbers [G], OWNER OPEN, tuned on a phone)

STICK (core/moveMode.ts, core/stick3d.ts, core/stick3d.css)
- Floating, appears where the thumb lands. Zone: landscape left 45% of the width, below the top bar to the bottom; portrait left 55% of the width, lower 45% of the height (today 40%). The base stays at least 28 px from the screen edge (OS edge-swipe gestures eat the first pixels) [G].
- Size: base ring radius 56 CSS px (today 52), thumb radius 26; user scale 0.8 to 1.4 (it resizes the hit area too). The base follows the thumb past the ring (dragBase, keep).
- Dead zone: scaled radial 12% (today 18%) with a little hysteresis (start at 14%, stop at 10%) so a resting thumb does not flicker; angle snap 10 degrees (keep).
- Always on for touch. The faint resting ring shows only for the first 3 sessions or until the first stick use, then hides (Settings > Controls "Show stick hint").
- A mouse is never the stick; WASD / arrows move on PC (keep). A left-hand swap mirrors zone, buttons and corner stack.
- It never acts. A short tap by the stick thumb walks to the floor there (Both mode, keep).

CAMERA (core/input.ts, core/cameraRig.ts, core/isoCamera.ts)
- Fixed iso tilt, yaw in quarter steps. Two-finger TWIST with the guards of section 5; pinch zoom as today (ISO_ZOOM_MIN/MAX); a double tap on empty floor does nothing.
- Two quarter-turn buttons (left and right arrow, 48 px, round dark, frameless outline like the other HUD icons) in the corner stack on the right edge, above Build; touch only (PC has Z / C and right-drag).
- Follow as today; one finger never pans in play mode; build mode keeps panning.
- Settings: Camera turn speed (slow / normal), Twist to rotate On/Off (default On).

BUTTONS (run HUD files, core/hud.ts)
- Rooms: nothing new; acting = tap on the thing (target ring first; the 150 ms confirm ring exists). Hotbar bottom-centre as today.
- Runs (crypt, mine): ONE big ACTION button 64 px bottom-right on the right thumb's rest, DODGE 52 px to its upper-left (Q9/Q10 exist, wire them to the stick), potion and food 44 px above. Hit area 12 px larger than the drawn circle; pointer-captured.
- NO jump button now (one-block steps are automatic). If parkour comes: jump next to ACTION, never on the stick side.

DEFAULTS
- Touch: Move with = Both in every orientation. PC: keys + click floor (Both). Joystick-only and Tap-only stay in Settings.
- Punch toggle on (keep); Big tap targets on for touch (keep); every touch target at least 44 px.

REMOVE / SIMPLIFY
- the defaultMode orientation logic, the Controls by place trial (Q84) setting and flag, the dashed rest ring after first use, any HUD chip inside the stick zone, the light button in the top bar (owner 1 Dec), per-orientation special cases beyond the two zone numbers.

ACCESSIBILITY
- Settings > Controls: stick size (0.8-1.4), button size (0.8-1.4), opacity (30-100%), left/right swap, camera turn speed, Twist on/off, one-handed layout (stick and ACTION on one side), reset to defaults. Sizes change the HIT area. prefers-reduced-motion: a quarter turn snaps in 120 ms instead of easing [G]. Optional vibration on a turn or hit (Android navigator.vibrate only; iOS Safari has none) [G].

---------------------------------------------------------------------
## 7. RANKED SLICES (at most 10; tests first for pure maths)

1. ONE TOUCH MODEL (owner: "sometimes a joystick, sometimes not"). core/moveMode.ts: defaultMode returns 'both' on touch in every orientation; drop the 'place' controls style and ?controls= flag; update moveMode.test.ts and the Settings text. Smallest slice, biggest feel win.
2. STICK FEEL. core/moveMode.ts: STICK_R 56, STICK_DEAD 0.12 + a hysteresis helper stickVecH(prev, dx, dy), zone numbers and a 28 px edge inset in inStickZone; tests for dead zone, snap, hysteresis. core/stick3d.ts: the resting ring only the first sessions (flag in storage3d.ts).
3. TWIST GUARD. New pure core/twist.ts (angle delta, spread delta, lock, 12 degree threshold) + twist.test.ts; core/input.ts uses it for two non-owned pointers (pinch or twist, locked until both lift); a new hook twist(dRad) drives core/cameraRig.ts yaw like drag and snaps on release.
4. QUARTER-TURN BUTTONS. core/hud.ts + core/hudIcons.ts + core/hud3d.css: two 48 px touch-only buttons in the corner stack calling rig.turn(+1 / -1); core/freeArea.ts accounts for them.
5. DIRECTION LATCH WHILE TURNING. game/stickWalk3d.ts: while the rig eases a quarter (expose rig.turning()) use the ground direction frozen at the turn's start; pure latch logic + test in moveMode.ts.
6. FINGER OWNERSHIP FOR BUTTONS. core/input.ts + the run HUD: a pointer that began on a HUD control is owned by it (setPointerCapture), never a press, pan or twist; 6 px invisible padding; synthetic pointer-event test (core3d.test.ts style).
7. RUN CONTROLS (M1 leftover). The stick steers in crypt and mine on touch (runStickOn true), ACTION 64 px + DODGE 52 px + small potion/food, reuse stickScreenPoint; files: the run HUD under client/src/three/game and core/runCorner3d.ts; the ONE TARGET ring from PLAN-CONTROLS-MOBS A3.
8. CONTROLS SETTINGS. Settings tile (core/gameMenu3d.ts): stick size, button size, opacity, left/right swap, one-handed layout, Twist On/Off, camera turn speed; prefs in core/storage3d.ts; CSS variables read by core/stick3d.css and core/hud3d.css so sizes change hit areas.
9. TARGET RING BEFORE THE HIT. A cell ring on what a tap or ACTION will hit (blocks, plants, guests); punch toggle respected; files: game/itemUse3d.ts and the block input module; no rules change.
10. PHONE FEEL AUDIT. An e2e script (stick appears under the thumb within a frame, a slid-off button finger never moves the camera, a twist never zooms, a quarter turn never curves a walk) plus a phone test card for the owner (landscape and portrait, thumb reach on a wide phone, left-handed); baseline screenshots in docs/art-sheets/ref/phone-1dec/.

OWNER QUESTIONS (recommendations)
1. The same stick on touch in both orientations? REC YES (slice 1).
2. Twist ON by default with guards, plus buttons? REC YES.
3. Left-handed swap and size sliders in Settings? REC YES (slice 8).
4. Remove the Controls by place trial? REC YES.
5. A "stick only" option where an empty-floor tap does nothing? REC keep as an option, not the default.

---------------------------------------------------------------------
## SOURCES (WebSearch snippets unless stated; WebFetch could not reach the wiki hosts)
- Apple game controls https://developer.apple.com/design/human-interface-guidelines/game-controls ; touch size https://developer.apple.com/design/tips
- Dead zones https://www.gamedeveloper.com/disciplines/doing-thumbstick-dead-zones-right ; stick types https://www.construct.net/fr/tutorials/touch-stick-controllers-241 ; patterns https://cursa.app/en/page/touch-controls-for-mobile-games-input-patterns-and-feedback ; joystick feel https://bugnet.io/blog/how-to-fix-mobile-virtual-joystick-feeling-bad
- Stardew https://wiki.stardewvalley.net/Mobile_Controls , https://toucharcade.com/2018/11/01/stardew-valley-mobile-controls-update/ , https://forums.stardewvalley.net/threads/touch-control-delay-responsiveness-issue-on-android-v1-6-15-3.54450/
- Minecraft Bedrock feedback https://feedback.minecraft.net/hc/en-us/community/posts/4681918652045 , https://feedback.minecraft.net/hc/en-us/community/posts/37857557686797-Toggle-camera-rotation-with-place-attack-buttons
- Roblox https://devforum.roblox.com/t/psa-removing-legacy-touch-controls/361681 , https://devforum.roblox.com/t/help-with-mobile-camera-rotation/3097456 , https://devforum.roblox.com/t/mobile-navigation-thumbstick-covers-important-game-uis/205611
- Terraria https://terraria.wiki.gg/wiki/Cursor_modes , https://www.player.one/terraria-mobile-guide-learn-basic-controls-130618 , https://apps.apple.com/my/app/id640364616
- Hay Day https://www.gamezebo.com/reviews/hay-day-review/ , https://www.appgamer.com/hay-day/reviews/
- Genshin https://www.androidcentral.com/genshin-impact-review , https://www.touchtapplay.com/genshin-impact-mobile-controls-and-settings/
- Cubic Castles https://mmohuts.com/review/cubic-castles ; Pixel Worlds https://www.pocketgamer.com/pixel-worlds/ ; Habbo https://gamebrain.co/game/habbo-original-metaverse , https://rawg.io/reviews/657128 ; Travellers Rest https://www.magicgameworld.com/?p=54918 , https://vaporlens.app/app/1139980/travellers_rest ; Growtopia https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/
- Rotation / pinch https://itch.io/devlog/635507/touch-cameracontroller.amp , https://discussions.unity.com/t/twist-to-rotate/68831
- Accessibility https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107 , https://news.ubisoft.com/en-us/article/7HvHq2SIDTcXg6ap0v4QgD/prince-of-persia-the-lost-crown-mobile-accessibility-spotlight , https://accessible.games/accessible-player-experiences/access-patterns/personal-interface/
- In repo: docs/PLAN-CONTROLS-MOBS.md, docs/RESEARCH-GAPS.md section 1, docs/team/memory/owner-feel-1dec.md, client/src/three/core/{moveMode,stick3d,input,cameraRig}.ts.
