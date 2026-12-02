# RESEARCH: INVENTORY / HOTBAR SLIDE-UP + A CLEAN PHONE HUD (1 Dec 2026)

Owner asks (1 Dec): (1) "The INVENTORY should slide up smoothly from the bottom with a small handle bar, like in those games." (2) Top-centre holds the collapsed CHAT bar, so the OPEN/SHUT sign and other status things move to the SIDE edges; bottom = hotbar + the inventory handle. Patterns only: nothing here copies any game's art, names or exact layout.

Evidence key: [S] = seen in a source listed in section 9 (URL given); [P] = seen in our own phone screenshots / project research docs (docs/art-sheets/ref/phone-1dec, docs/RESEARCH-VISUAL.md, docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md); [G] = guess / from general memory of the games, NOT verified in this session. Many wiki hosts were blocked by the session network (terraria.wiki.gg, stardewvalleywiki.com, devforum.roblox.com, m3.material.io did not resolve), so their facts come only from search-result snippets. Treat every [G] as a hypothesis for the owner's phone test.

## 0. WHAT WE HAVE TODAY (read first: a drawer ALREADY exists)

The 1 Dec night HUD lead already built the slide-up (NOTES "3D DRAWERS", PLAN-BUILD-ORDER 2.19). This research says what to ADD and TUNE.
- client/src/three/core/drawer3d.ts: createDrawer({side, span, apply, changed, canOpen}), progress p 0..1 that follows the finger; release = snapOpen (a flick of >= 0.5 px/ms over the last 100 ms decides by direction, else the half-way mark); tap < 8 px / < 300 ms toggles; 200 ms ease `cubic-bezier(.2,.8,.3,1)`; reduced motion = no slide. TWO states only: closed or open.
- client/src/three/game/inventoryDrawer3d.ts (+ .css, model inventoryModel3d.ts, hooks in inventory3d.ts): the hotbar is the PEEK (6 slots + Bag button, about 329 px wide; [P] 7-tray-bar-circled.jpg shows it at 360 wide with the pill handle above it); handle = 88 x 22 px touch box with a 44 x 6 px grip on the hotbar's top edge; sheet height = inventorySpan = 60 % of the screen minus the hotbar (short screens < 500 px: all room under a 60 px top clear); tabs All / Blocks / Seeds / Food & drink / Furniture / Clothes / Other; Find field; dense 48 px grid (52 wide) with rank ring, count bottom-right, hotbar key top-left; info line with Hold / Hotbar / To bag / Card / Drop; "tap a hotbar slot" assign mode; tap on the shade, Esc or I closes; the hotbar rides up on the sheet's top edge.
- Gaps against the owner's picture: no HALF stop (only closed/open); the handle's touch box is 22 px high (below the 44 px rule); no drag from a grid item to a hotbar slot (only the assign mode); the shade is a full-screen tap-catcher; the stick ring hides while ANY side panel is open (hud3d.css RUN 3D-5 #2); no long-press info; no sort; no nested-scroll hand-off.
- ROADMAP: the line "bag as a bottom drawer (VS 12)" is the first slice; VS 9 and 10 (Hand as the first quick slot, quiet empty slots) are in the same line.

## 1. PER-GAME FACTS (hotbar / quick slots / bag on phones)

Specific dp/px numbers are rarely published; where a number appears it is OUR measurement [P] or marked [G].

| Game | Always-visible hotbar | Expand gesture | Open view | Complaints / notes |
|---|---|---|---|---|
| Growtopia | [G] a short row of quick slots at the bottom plus a backpack button. PC HUD seen: a hotbar with no boxed slots, icons on a thin tray split by a big up-arrow tab, selected item in a green outline [P] RESEARCH-VISUAL cc-2 / cc-5. | [G] tap the backpack / the up-arrow tab; [P] a "pull tab" at top centre on PC. | [G] a big grid popup with search and counts, drag onto slots; [P] never seen open (NOT SEEN list in RESEARCH-VISUAL). | App Store text says an update added "search bar, backpack size and more" [S] https://apps.apple.com/au/app/growtopia/id590495115 = capacity and search were asked for. |
| Pixel Worlds | [P] bottom quick bar; [G] slots equal to the unlocked ones; inventory button beside it. Store page only describes the game [S] https://apps.apple.com/app/id1163755850 | [G] a button, not a swipe. | [G] grid with tabs, drag to the quick bar, a drop / trash action. | [G] not verified; our own comparison is docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md. |
| Cubic Castles | [G] a hotbar of block / tool slots; blocks are the main thing carried. | [G] button + block palette. | [G] full palette by category. | [G] not verified. |
| Minecraft Pocket / Bedrock | [S] hotbar at the bottom, an inventory button next to it; bug reports: with custom touch controls the button by the hotbar could not open the inventory, and the button could not be moved left https://bugs.mojang.com/browse/MCPE-179608 . Touch controls are customisable (position, size, opacity) [S] https://sportskeeda.com/minecraft/how-get-customizable-touch-controls-minecraft-pocket-edition | [S] tap the inventory button: a full panel, not a slide-up. Tap an item in the hotbar and hold = drop [S] https://sportskeeda.com/minecraft/how-drop-items-minecraft-mobile | [G] centred panel with tabs and a grid; tap a stack then tap a slot (no drag needed). | [S] control layout is a recurring request (feedback.minecraft.net posts "Hotbar switcher cycler buttons", "bring back old invisible controls"). |
| Terraria mobile | [S] hotbar; Settings and Inventory buttons can be moved inside a pre-defined "controls" space on the Edit Interface screen (search snippet of https://terraria.wiki.gg/wiki/Game_controls). | [S] an Inventory button. | [S] mobile has Quick Stack (to nearby chests that hold the same item), Sort Inventory, Split Stack (choose how many); favourited items are skipped by quick stack / sort / trash; a trash slot exists https://terraria.wiki.gg/wiki/Favourite , https://terraria.wiki.gg/wiki/Trash_Slot | [S] Smart Cursor on mobile is "quite unreliable": a mode toggle nobody sees causes surprises https://terraria.wiki.gg/wiki/Smart_Cursor (relevant to our punch toggle). |
| Stardew Valley mobile | [G] a toolbar of 12 slots (24 / 36 with backpack upgrades, in 2 / 3 rows), a bottom strip. | [G] a button next to the toolbar opens the inventory page. | [G] a PAGE of the menu with tabs, a trash can and an organize button; tap-hold shows a tooltip. | [G] unverified (page https://stardewvalleywiki.com/Inventory did not load). |
| Roblox mobile | [S] the default hotbar shows only 3 items on mobile (a devforum thread asks how to fit more) https://devforum.roblox.com/t/how-to-make-mobile-have-more-than-3-items-in-the-hotbar/2725343 ; open-source backpack replacements exist because the default is thin https://devforum.roblox.com/t/satchel-open-source-modern-backpack-system/2451549 | [S] a backpack button opens the full list. | [G] grid sheet with search. | [S] the 3-slot phone limit is the complaint itself. |
| Habbo | [G] no hotbar: a bottom toolbar (navigator, catalog, inventory, chat); the inventory is a window with tabs and a place-it button. | button | [G] window over the live room. | [G] desktop-first. |
| Travellers Rest | [P] bottom hotbar of 10 parchment slots with key numbers, counts bottom-right, selected slot in corner brackets, xp line on its top edge (RESEARCH-VISUAL tr-3 / tr-4); a day dial top-left with an Open / Closed plate hanging under it [P]. | [P] keyboard / button; no touch version seen. | [G] backpack window. | not on touch. |
| Hay Day | [G] no hotbar: shop, silo and barn are pages; items go by tapping the thing that needs them. | n/a | [G] a list with an upgrade button. | [G] the lesson is "no hotbar at all". |
| Material Design (general sheet rules) | n/a | [S] standard sheet stays beside the main UI, modal sits above a scrim; the collapsed state shows a peek height and is the usual resting place; the drag handle's minimum touch size is 48 dp (Android docs mirror) https://super12138.github.io/material-components-android/components/BottomSheet.html , https://m1.material.io/components/bottom-sheets.html ; libraries use "detents" fit / half / full https://matraic.github.io/m3e/components/bottom-sheet.html , https://docs.expo.dev/versions/latest/sdk/ui/universal/bottomsheet/ | | |
| Apple sheets | n/a | [G; page text did not load] detents medium + large, a grabber, the content behind can stay interactive up to a chosen detent, swipe down dismisses. https://developer.apple.com/design/human-interface-guidelines/sheets | | |

Honest summary: the slide-up half-sheet with a grabber is a general mobile pattern (Material, iOS) more than a pattern of these sandbox games, most of which use a BUTTON that opens a popup or page. The owner's picture is best served by the sheet pattern with the hotbar as its peek, which our drawer already does.

## 2. THE 10 PATTERNS FOR A SMOOTH SLIDE-UP INVENTORY

1. ONE finger-following progress p (0..1), not two animations: translateY = (1 - p) x span; the hotbar rides on the sheet's top edge. We have this. Only transform and opacity animate (no layout).
2. Three resting places: peek (hotbar only, p = 0), HALF (about 45 % of the screen, the world still visible above, p = 0.5), FULL (p = 1, under the top bar). Material collapsed / half / expanded and iOS medium / large [S, section 1].
3. Velocity decides, position confirms: the release speed over the last ~100 ms picks the next snap point in the flick direction; a slow release picks the NEAREST point to the projected end (p + v x 140 ms / span). Never round to closed when the finger is slow in the middle.
4. Spring, not a fixed tween: 200 to 300 ms critically damped (or `cubic-bezier(.2,.8,.3,1)` 240 ms); the remaining distance sets the duration (short hop 160 ms, long 280 ms) so a flick feels continuous with the finger [G, common practice].
5. A visible, honest handle: a rounded bar 40 to 48 x 5 to 6 px at the sheet's top, with a touch box at least 44 px HIGH and 88 wide (Material says 48 dp [S]). A tap on it = next snap point.
6. Drag from anywhere that is not scrolling: the handle, the hotbar row (finger only) and the sheet's HEADER (tabs row) drag the sheet; the grid scrolls its own content, and only when it is at the top does a further downward drag hand over to the sheet (nested scroll hand-off). Otherwise a scroll in the grid closes the sheet by accident.
7. Non-blocking at HALF: the world above stays visible AND alive (taps pass through, the stick ring stays); only FULL dims the world (scrim 30 %) and takes the taps. [S: standard vs modal; G: iOS background interaction].
8. Direct manipulation inside the sheet: drag an item to a hotbar slot (visible right under the sheet), long-press 350 ms = item card, tap = select + action line. ALWAYS also a tap path (select, then tap a slot) for fingers that cannot drag (Minecraft: tap then tap [G]).
9. Clutter control: tabs, a Find field that does not pop the keyboard until tapped, Sort, stack counts always visible, rank rings, favourites that quick actions skip (Terraria: Quick Stack, Sort, Split Stack, Favourite, Trash [S]).
10. Reach: the sheet grows from the bottom edge, so the grid sits under the thumb; the handle and tabs are in the lower 40 % at HALF; destructive actions need a second tap and never sit next to the most-used one; honour safe-area insets, `overscroll-behavior: contain` on the grid, `touch-action: none` only on the handle.

## 3. PITFALLS (what goes wrong, and our guard)

- Sheet closes while you scroll the grid: hand-off rule (pattern 6); a drag that starts in the grid moves the sheet only when the grid is at scrollTop 0 and the move is downward.
- Handle too small / hit by the stick or a disc: keep-out box (section 8); nothing else within 12 px.
- Accidental open during play: only a FINGER drag that starts on the handle or the hotbar row, at least 8 px, mostly vertical (|dy| > 1.5 x |dx|); mouse drags keep moving slots (already so).
- Sheet covers what you need (world, orders strip, pour): FULL is a manage-your-stuff view; at HALF the avatar stays visible (the camera free area shrinks to the top part; cameraRig.frame takes the sheet height like the guide peek).
- Two layers at once (chat down + inventory up + a side panel): one-layer rule (section 6).
- Jitter at snap: do not resize the grid while the sheet moves; give the sheet its FULL height once and only translate it.
- A second finger on the stick while the sheet moves: pointer ids (the drawer already ignores other ids).
- Reduced motion: no slide (already so).
- Hidden mode toggles confuse (Terraria Smart Cursor [S]): any state the sheet sets (assign mode) shows a banner in the sheet and on the hotbar (we have "choosing").
- Keyboard over the sheet: Find focuses only on tap; lift above the keyboard via visualViewport.
- Drag ghost hides the target: lift the ghost 24 px above the fingertip, highlight the slot under the ghost's centre.
- Desktop: Esc / I close; the mouse drags the handle; no hover-only actions.

## 4. WHAT COVERS THE WORLD WHILE OPEN

| Game / pattern | Covered |
|---|---|
| Our drawer today | bottom 60 % + a full-screen 25 % shade that catches taps |
| Sheet pattern, standard | only the sheet; world interactive [S] |
| Sheet pattern, modal | sheet + scrim [S] |
| Minecraft Bedrock | centred panel over a dimmed world [G] |
| Habbo | a window over the live room [G] |
| Stardew | a full menu page, time pauses in single-player [G] |

Our choice: HALF = no shade, world alive, taps above the sheet pass through; FULL = 30 % shade, a tap on the shade goes to HALF first (never straight to closed).

## 5. COMMON COMPLAINTS

- Too few visible slots on phones (Roblox 3 slots) [S]. Ours 6 + Bag; a 7th slot would still fit at 360 (329 of 360 px used); owner choice.
- Controls cannot be moved or resized (Minecraft and Terraria both added layout editors) [S]. Ours: later a "HUD size Small / Normal / Large" pref, not a free editor.
- Unlabelled buttons beside the hotbar (Minecraft inventory button) [S].
- Backpack full / backpack upgrades (Growtopia "backpack size") and a missing search [S].
- Mode toggles that silently change what a tap does (Terraria Smart Cursor) [S]; our punch toggle is a visible pickaxe button.
- Accidental drops (hold a hotbar item = drop in Minecraft [S]); our Drop keeps its dialog.

## 6. ONE-LAYER RULE and how the sheet coexists

Layers, bottom to top: world, always-on HUD, inventory sheet, side panel (catalog, bar menu, workshop ...), modal (confirm, card), toast. At most ONE of {inventory sheet, side panel, chat sheet} is open:
- Opening a side panel closes the inventory sheet first (200 ms), and vice versa (panelShell already closes other panels; add the sheet to its list).
- The chat bar (top) is NOT modal: it slides DOWN over the top 40 %. Opening the inventory to HALF collapses chat to its bar. The orders strip lives under the chat bar and goes behind an open chat (an unread-orders dot shows on the chat bar).
- The joystick stays alive at PEEK and HALF (stick zone = left 40 %, the sheet at HALF is 560 px wide centred on landscape and full width on portrait, so on portrait the ring's area is covered at HALF: the ring hides, the zone keeps working ABOVE the sheet only). At FULL the stick ring and the right column hide (as for side panels today) and return on close.
- Item cards and the Drop dialog are modals ON TOP of the sheet and return to the same snap point.
- In a crypt or mine run only the run bag exists: the same drawer mechanics (side 'bottom') carry a run-bag sheet [owner to confirm]; Attack and Dodge discs stay.

## 7. POCKETBARREL SPEC: THE SLIDE-UP INVENTORY

7.1 Handle bar
- Visible grip 44 x 6 px, full radius, centred, 8 px above the hotbar row's top edge (today it sits on the edge; the 8 px lifts it clear of the slot outlines).
- Touch box 88 x 44 px (today 88 x 22), from 4 px below the hotbar's top edge to 40 px above it. It overlaps the hotbar row, so a press that starts on a slot stays a slot tap until it moves 8 px vertically.
- The grip turns accent while dragging; it bobs 3 px up once on first launch and after a level-up (never repeating, no timers that push).
- Keep-out: 88 x 44 centred plus 12 px; no disc, chip or toast inside.
- Accessible: role=button, aria-expanded, Enter / Space toggle, name "Bag".

7.2 Three snap points (p = 0, 0.5, 1)
- PEEK (p = 0): hotbar only.
- HALF (p = 0.5): sheet height = clamp(280, 44 % of the screen height, 360); shows the tab row, Find as an icon, 2 grid rows (5 columns at 360 wide, 6 at 412) and the info line; no shade; world alive.
- FULL (p = 1): height = screen height - 60 px top clear - hotbar row (the present inventorySpan); 5 to 6 columns x up to 6 rows; 30 % shade.
- Short screens (< 500 px, landscape): HALF = 50 % of the height, FULL as today; the grid is 8 columns x 2 rows at HALF, the sheet 560 px wide centred.
- Tap on the handle cycles PEEK -> HALF -> FULL -> PEEK; the Bag button and I key toggle PEEK <-> HALF (the common case); Esc steps down one point.
- Remember the last open point as a per-viewer pref (default HALF); never state that must persist.

7.3 Drag physics (pure functions in core/drawer3d.ts, tested)
- p follows the finger 1:1 inside 0..1, with a rubber band beyond (0.35 x overshoot, max 1.35).
- Release: v = releaseVelocity(samples) (existing, 100 ms window). Projected end p* = p + (toward-open v) x 140 ms / span. Snap = the snap point nearest to p*; a flick (|v| >= 0.5 px/ms, existing DRAWER_FLICK_PX_MS) moves at least ONE point in its direction; a very hard flick (|v| >= 1.6 px/ms) may skip one (PEEK -> FULL).
- Animation: a critically damped spring starting at the release velocity, duration = clamp(160, 120 + 0.35 x remaining px, 280) ms, driven by requestAnimationFrame so the finger's velocity carries over; reduced motion = 0. The present 200 ms CSS transition stays as the fallback for toggles.
- New pure helpers snapPoints(span) = [0, 0.5, 1], nextSnap(p, vy, points, side), rubber(p); tests beside drawer3d.test.ts: slow release picks nearest; flick moves one; hard flick skips; rubber stays in 0..1.35; tap cycles; reduced motion.

7.4 What the sheet contains
- Header row (also a drag zone): tabs as icon + count pills: All, Blocks, Seeds, Food, Items, Clothes (today's Furniture + Other merge into Items). Active tab = accent outline; the row scrolls sideways at 360, never wraps.
- Find: a field right of the tabs at FULL; a magnifier icon at HALF that expands on tap (no keyboard until tapped); searches name and rank word.
- Sort: a button next to Find: Rank / Newest / A-Z / Count (default Rank then name), a per-viewer pref.
- Grid: cells 48 px (52 wide), gap 6; icon, count bottom-right (when > 1), rank ring by RANK_COLORS, hotbar key top-left when assigned, a "new since last open" dot (cleared on view), a star for favourites (favourites are skipped by Drop-all and quick actions).
- Info line (existing): name coloured by rank, sub-line, actions Hold (blocks, seeds) / Place (furniture) / Hotbar / To bag / Card / Drop; at HALF it is the bottom row of the sheet.
- Empty state: "Your bag is empty." plus one hint line.
- A capacity line ("23 / 60") in the header's right end once the server owns capacity; hidden until then.

7.5 Drag to hotbar and long press
- Drag: press 150 ms (or move 8 px) on a cell lifts a ghost 24 px above the finger; the 6 hotbar slots highlight; release over a slot calls hooks.toHotbar(entry, slot); release elsewhere cancels. While an item drags the sheet does not move. Dragging a hotbar item up into the sheet returns it to the bag (hooks.toBag).
- Tap path kept: select, then Hotbar, then tap the slot (existing assign mode).
- Long press 350 ms on a cell = the item card (made from / used in / found in; hooks.card). A stack with count > 1 offers a quantity stepper on Drop (existing dialog) with a MAX button and a second ask for ranked stacks.
- No trash slot in v1: all items become tradeable later, so Drop is not deletion.

7.6 Camera and toasts
- cameraRig.frame (the free area) takes the sheet's current top edge at HALF so the avatar stays visible (same plumbing as the first-view free area).
- Toasts sit 8 px above the top of the hotbar / sheet stack.

## 8. THE CLEAN PHONE HUD: THUMB-ZONE MAP AND PROPOSAL

Mockup, drawn in code from boxes only: docs/art-sheets/hud-layout-mockup-bottom.png (script art-src/style/hud-layout-mockup.py). Screens: 360 x 640 tavern, 412 x 780 crypt run, 780 x 412 landscape crypt run.

8.1 Thumb zones, portrait, one hand [G, standard ergonomics; Material places primary actions low]:
- EASY: bottom 35 %, centre and the thumb's arc on the holding side (right-handed: lower right and lower middle).
- OK: lower left, the middle band.
- STRETCH: the top 30 %, the far top corner.
- Landscape with two thumbs: both lower corners are EASY (left thumb moves, right thumb acts); the top edge is a stretch.
So: all-the-time things go to the bottom corners (stick left, actions right) and the bottom centre (hotbar); glance-only status goes to the top and the side edges; rare things (Menu, chat) go to the top.

8.2 What each game puts where (only what we saw [P] or a source [S]; the rest [G])
- Growtopia PC [P]: top-left menu + chat icons with level star and xp bar; money small at the top; exit top-right; a pull tab top centre; hotbar bottom centre.
- Travellers Rest [P]: top-left clock / day dial + coins + an Open / Closed plate hanging under it (status on the LEFT edge, which is what the owner wants for our OPEN sign); hotbar bottom centre; two small square buttons bottom-right.
- Minecraft Bedrock touch [S / G]: stick lower left, jump and sneak lower right, hotbar bottom centre, pause and chat icons top centre, inventory button by the hotbar [S].
- Terraria mobile [S]: buttons live in a defined "controls" band the player can edit; settings and inventory are movable buttons.
- Roblox mobile [G]: thumbstick left, jump right, menu + chat top-left, hotbar bottom centre with 3 slots [S].
- Hay Day [G]: shop bottom-left, currencies top, xp top-left; no stick.
Shared across them: bottom-centre hotbar, status at the top corners and edges, chat as a tab at the top. [P / G mixed]

8.3 PocketBarrel proposal (edge e = 10 px + safe area; every target at least 44 px; no frames on the permanent HUD)

TOP ROW (a 56 px strip, never a solid bar)
- Top-left: the player chip (head + xp ring, 52 px; tap = Avatar).
- Top-centre: the COLLAPSED CHAT BAR (a pill, 40 px high: chat icon, chevron, the latest line, which fades after max(4 s, reading time)). Width = the free space between the chip and the right group: about 230 px at 360 wide, about 160 px at 412 (gems beside Menu), a fixed 300 px in landscape. Drag or tap = slides DOWN (existing chat drawer).
- Top-right: Menu (44 px) and the gem pill (96 x 32). At 360 wide the gem pill drops under Menu (y 62) so the chat bar keeps 230 px; at 412 and landscape it sits left of Menu.
- Second row under the chat bar: the ORDERS STRIP (tavern only; chips of open orders; moved up from the bottom-left, where it fights the joystick zone). It is narrower than the chat bar's width minus the gem pill at 360.

LEFT EDGE (status and rare things; glance only)
- Under the chip: the OPEN / SHUT sign (a small hanging sign, 58 x 34; tap = open / shut as now; HOLD = ring the bell as now). Under it the NIGHT CLOCK: moon icon + "5:40" as 14 px text (not a button), plus a thin ring around the sign while a night runs. A round BELL (34 px, hit box 44) appears beside the sign ONLY when a night can start (tap = ring) and vanishes while resting.
- Below that: the first-steps GUIDE chip (44 px). The guide card stays on this edge so it never meets the chat bar.
- Left middle: ROTATE pill (44 x 92; halves rotate a quarter left / right; two-finger twist also rotates; PC keys Z / C and right-drag; shown on touch only). Rare use, so it lives in the OK zone, not in the stick's zone.
- Bottom-left: the JOYSTICK. Stick zone = the left 40 % of the width, below 45 % of the height in portrait (below 25 % in landscape). Resting ring 104 px, centre 72 px above the hotbar's top edge and 70 px from the left edge. The floating stick (stick3d.ts) can start anywhere in the zone. Only toasts may enter the zone.

RIGHT EDGE (act and navigate; EASY zone for the right thumb)
- Column of four 52 px round buttons, 8 px gap, top to bottom Emote, Worlds, Shop (Catalog), Build; the column's bottom is 8 px above the hotbar row's top; right edge at x = w - 10 - 52. The Bag button stays in the hotbar. Hidden at FULL inventory and while a side panel is open (existing rule).
- In a crypt or mine run the column is replaced by the existing run corner stack (same place) and the ACTION DISCS stand to its left: ATTACK 64 px, right edge 14 px left of the stack, bottom at least 12 px above the handle keep-out's top; DODGE 52 px above ATTACK, shifted 8 px right in the thumb's arc, 12 px gap. The right thumb reaches both without leaving the corner.

BOTTOM (EASY zone; the player's own things)
- Hotbar: 6 slots + Bag in one row, about 329 px wide (pitch 47: slot 43 + 4 gap), centred, 10 px + safe area from the bottom.
- Handle (7.1), keep-out 88 x 44 + 12 px. It collides with nothing in the three layouts: at 360 the stick ring ends 124 px from the left and the discs start 220 px from the left, while the handle spans 136 to 224 px and the discs' bottom is above its top; at 412 the gaps are about 50 px wider; in landscape the handle spans 346 to 434 of 780, the stick ring ends at 132 and the discs start at 570.
- Toasts: one lane, centred, 8 px above the top of the hotbar / sheet stack, at most 2 lines, never over the handle: they sit between the stick ring and the right column (x 130 to 290 at 360 wide).
- Pour gauge, interaction rings and tap highlights are WORLD effects, not HUD.

LANDSCAPE 780 x 412 (two thumbs)
- Top row as above with the chat bar 300 px centred and gems left of Menu.
- Left: chip, sign, night clock, guide, rotate pill (about 45 % down); stick ring centre 78 px from the left, 72 px above the bottom edge.
- Right: the column of four from y = 100 to just above the hotbar row; in a run: stack + discs as in portrait (ATTACK at x 640 to 704, bottom 80 px above the bottom edge; DODGE above-left).
- Hotbar centred; the sheet at FULL covers all the height under the 56 px top row; at HALF it is 560 px wide centred, so both thumb corners stay free.

8.4 WHAT TO REMOVE / MOVE (checklist for the HUD lead)
- Remove from top-centre: the OPEN sign, the gem pill and anything else permanent (the chat bar owns it). The light button is already removed.
- Move: OPEN sign + night clock + bell to the left edge under the chip; the orders strip from the bottom-left to under the chat bar; toasts to the lane above the hotbar stack only.
- Merge: the Furniture and Other tabs into Items; the Bag button stays in the hotbar (not in the column).
- Hide at FULL or with a side panel open: right column, stick ring, rotate pill, sign (the sign stays at HALF).
- Keep: guide card + footsteps button, emote wheel, camera free-area rule, floating stick model, the punch toggle at the hotbar's left end INSIDE the row (never above it, so it never competes with the handle).

## 9. SOURCES (all accessed 1-2 Dec 2026; many hosts were blocked, see the key at the top)

- Growtopia App Store listing (search snippet): https://apps.apple.com/au/app/growtopia/id590495115
- Pixel Worlds App Store listing: https://apps.apple.com/app/id1163755850
- Minecraft Bedrock: https://minecraft.wiki/w/User:Draft/Controls_(Bedrock_Edition), https://bugs.mojang.com/browse/MCPE-179608, https://bugs-legacy.mojang.com/browse/MCPE-179590, https://sportskeeda.com/minecraft/how-drop-items-minecraft-mobile, https://sportskeeda.com/minecraft/how-get-customizable-touch-controls-minecraft-pocket-edition, https://feedback.minecraft.net/hc/en-us/community/posts/32717839554445-Hotbar-switcher-cycler-buttons, https://feedback.minecraft.net/hc/en-us/community/posts/44294384287885-Please-bring-back-old-invisible-controls
- Terraria wiki (snippets only): https://terraria.wiki.gg/wiki/Game_controls, https://terraria.wiki.gg/wiki/Hotbar, https://terraria.wiki.gg/wiki/Favourite, https://terraria.wiki.gg/wiki/Trash_Slot, https://terraria.wiki.gg/wiki/Smart_Cursor
- Stardew Valley wiki (named, not fetched): https://stardewvalleywiki.com/Inventory
- Roblox devforum (titles and snippets only): https://devforum.roblox.com/t/how-to-make-mobile-have-more-than-3-items-in-the-hotbar/2725343, https://devforum.roblox.com/t/satchel-open-source-modern-backpack-system/2451549
- Material bottom sheets: https://m1.material.io/components/bottom-sheets.html, https://material.io/components/sheets-bottom, https://super12138.github.io/material-components-android/components/BottomSheet.html, https://matraic.github.io/m3e/components/bottom-sheet.html, https://docs.expo.dev/versions/latest/sdk/ui/universal/bottomsheet/
- Apple HIG sheets (text did not load; content [G]): https://developer.apple.com/design/human-interface-guidelines/sheets
- Internal: docs/RESEARCH-VISUAL.md, docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md, docs/PLAN-3D-UI.md, docs/NOTES.md "3D DRAWERS" and "3D STICK IN ROOMS", docs/art-sheets/ref/phone-1dec/7-tray-bar-circled.jpg.

NOT DONE (honest): no Growtopia / Pixel Worlds / Cubic Castles / Habbo / Hay Day screenshots or videos were seen in this session; their rows are [G]. The owner's phone test should confirm the HALF snap and the new HUD zones before code.

## 10. RANKED SLICES (max 8; all client / UI, no SAVE change; coder = HUD lead)

1. HALF snap point: core/drawer3d.ts (snapPoints, nextSnap, rubber, spring) + drawer3d.test.ts; game/inventoryDrawer3d.ts (span at p 0.5, no shade at HALF, handle tap cycles, Bag button = PEEK <-> HALF). S/M; the biggest felt win.
2. Handle: 44 x 6 grip, 88 x 44 box, 8 px above the row, aria, first-run bob; one new core/hudZones3d.ts with the keep-out constants and a test (handle box vs stick ring vs discs vs column for 360x640, 412x780, 780x412). S.
3. Top and side status: chat bar owns top-centre; OPEN sign + night clock + bell on the left edge under the chip; gems under Menu below 400 wide; orders strip under the chat bar (three/core/hud3d.css, the top bar module in three/core/, tavern/tavernPanels.ts orders mount, core/chatDrawer3d.css offsets). M.
4. Right column and discs: column bottom = hotbar top - 8; discs raised above the handle keep-out; landscape arrangement (three/crypt/fightButtons3d.css, three/core/hud3d.css). S.
5. Drag to hotbar + long-press card + nested-scroll hand-off (game/inventoryDrawer3d.ts, game/inventory3d.ts hooks toHotbar / toBag / card). M.
6. Tabs and tools: All + Blocks / Seeds / Food / Items / Clothes, Sort, favourites, "new" dot, Find as an icon at HALF (game/inventoryModel3d.ts + test, inventoryDrawer3d.css). M.
7. One-layer rule: panelShell closes the sheet and vice versa; chat collapses when the sheet opens; camera free area follows the sheet at HALF (three/core cameraRig frame). S/M.
8. Rotate pill for touch + HUD size Small / Normal / Large pref (a --hud-scale of 0.85 / 1 / 1.15; Settings row in three/core/gameMenu3d.ts). S/M. The run-bag sheet for crypt and mine on the same mechanics comes after.
