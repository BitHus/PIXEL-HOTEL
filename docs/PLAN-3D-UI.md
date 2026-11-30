# PLAN 3D UI: a clean HUD (ui, 30 Nov 2026)

Owner (30 Nov): "the ui also needs rework, like the turning buttons are not needed. I want a clean ui like Pixel Worlds and Growtopia."
Owner (30 Nov, later): "the art could also be redone, the buttons don't make sense what they are from a distance, except the world (button) of course."
Manager decided: the camera TURN buttons go; the camera keeps ONE fixed angle (Z / C may stay as a hidden desktop key, nothing on screen).
This is a PLAN only. No code was changed for it. It covers three.html (client/src/three/); the 2D game is frozen and keeps its UI.
Rule kept: we copy the PATTERN of those games (world fills the screen, slim edges, one menu), never their art, names, icons or pixel layout (CLAUDE.md: original only).

Screenshots (live https://pocketbarrel.com, fresh storage, through the character maker, one Playwright tab, 30 Nov): C:\Users\ajren\PIXEL-HOTEL\ui-plan-shots\
- p01-charmaker.png, p02-now.png (tavern, 360x780), p03-more.png (More menu open), p04-bag.png, p05-catalog.png, p06-worlds.png, p08-build.png (build mode)
- d01-tavern.png, d02-more.png, d03-catalog.png (1280x800)
- icons-now-4x.png (the 12 HUD/menu icons at 4x), icons-now-1x.png (true size on the dark disc)
Note: the task asked for 360x780; the measurements below are 360x780 and 1280x800.

## 1. INVENTORY: every on-screen control today

### Always on screen (tavern, 360x780 / 1280x800)
| # | Control | Where (phone / desktop, CSS px) | File |
|---|---|---|---|
| 1 | Gems counter "Gems 100" (text, no icon; gold only when > 0) | top-left 16,12 | core/hud.ts setGold |
| 2 | Level "Lv 1" + xp bar | top-left under gems 16,46 | game/progress3d.ts (hud3d-stats) |
| 3 | Worlds (globe) | right column, 1st, 48 px (desktop 53 px) | core/hud.ts |
| 4 | Catalog (market stall) | column 2nd | core/hud.ts |
| 5 | Build (B) (crossed hammer + mallet) | column 3rd | build/build3d.ts (hud.addButton) |
| 6 | OPEN / SHUT sign (text in a ring; tavern only) | column 4th | core/hud.ts |
| 7 | Turn left (Z) glyph | column 5th | core/hud.ts |
| 8 | Turn right (C) glyph | column 6th | core/hud.ts |
| 9 | Avatar (tiny elf figure) | column 7th | charMaker/avatar3d.ts (addBeforeMore) |
| 10 | Dungeon: the crypt (stone arch + torch) | column 8th | three/main.ts line ~294 |
| 11 | Quests (scroll + red seal, red dot) | column 9th | game/progress3d.ts |
| 12 | More (three dots on a plank, red dot) | column 10th, ends at y 522 on a 780 phone | core/hud.ts |
| 13 | Hotbar 6 slots | bottom centre 11,728 338x44 | game/inventory3d.ts (ui/hotbar.ts) |
| 14 | Bag (I) (backpack) | right end of the hotbar | game/inventory3d.ts |
| 15 | First-steps guide card (text, dots, x/21, X = Skip 44 px) | top-left under the stats, 340 px wide on phone | game/progress3d.ts (ui/firstTenGuide.ts) |
| 16 | Orders strip (chips per open order, Grab all / Serve all) | phone bottom-left above the hotbar; desktop bottom centre 557,642 | tavern/tavernPanels.ts (ui/ordersStrip.ts) |
| 17 | Toasts | above the hotbar, left of the column (RUN 3D-2 #3) | core/hud.ts createToast, progress3d.css |
| 18 | Guide pointer (arrow + brackets on a HUD button or world thing) | anywhere | game/progress3d.ts |

Ten round buttons in one column = 10 x 52 px = the whole right edge of a phone down to y 522 (p02-now.png). That column is the main reason the screen feels busy.

### More menu (popup to the left of More; p03-more.png, d02-more.png)
Packs, Workshop, Book (dot), Skills (dot), First steps (replay), Day / Night, Pixel look (with hint line), Sound on/off, Effects slider, Music slider.
Files: core/hud.ts (Day / Night, Pixel look), game/progress3d.ts (Packs, Workshop, Book, Skills, First steps via addToMore), audio/audio3d.ts mountSettings (Sound, sliders).
Seen: a world hint tooltip ("Hold anywhere to pour") draws over the menu's First steps row (p03-more.png).

### Panels (all through ui/panelShell.ts, one open at a time)
Catalog (tabs: furniture, kitchen, home, blocks, seeds, clothes, Packs; search, sort, "I can afford"), Bag, Worlds (cards: Tavern, Hotel, Farm, Lakeside, Mine (level 3), Crypt), Avatar (3D pickers), Quests, Book, Skills, Workshop, tavern panels (Serve / Menu, Taps, Brewing, Cooking, Food stash). On a phone the catalog tab rows sit over the gems line (p05-catalog.png).

### Mode HUDs (seen in code; not screenshotted this run)
- Build mode: the Build button turns orange, grid on; ui/placeBar.ts (three glyphs: tick, rotate, cross) and ui/itemMenu.ts (rotate, tick, pick up) float in the room (build/build3d.ts). RUN 3D-1 #12: unlabeled.
- Crypt: crypt/cryptHud3d.ts: floor line, hp bar, run bag, coins + gems counters, Potion (Q), Food (E), Abandon; damage floats.
- Mine: mine/mineHud3d.ts: depth, hp bar, run bar (bag, gems, potion), Rope up (replaces Leave), portal arrow.
- Lakeside: game/lakePlay3d.ts: fishing bar (ui/fishBar.ts) and its disabled "Hold!" button while waiting.
- Character maker: charMaker/charMaker3d.ts: turn-avatar arrows (these turn the PREVIEW, not the camera: they stay), Surprise me, name field, word tabs, tiles, swatches, Next / Back / Open my tavern.

### Hidden inputs that belong to the camera turn (core/input.ts, core/cameraRig.ts)
Two-finger twist / sideways slide turns, right-button drag turns, a quick one-finger sideways swipe turns, Z / C turn. Because a quick swipe turns, hold-to-walk waits 300 ms (PLAN-3D.md: "Hold-walk starts after 300 ms (a quick swipe turns), not at once as in 2D").

## 2. WHAT MAKES THE GROWTOPIA / PIXEL WORLDS HUD FEEL CLEAN (the pattern only)
1. The world IS the screen. No column, no bars that frame it; the HUD is a thin rim.
2. ONE slim top strip: who you are (level), your money (one currency with its icon, tap it to shop), and one menu button in the corner.
3. ONE bottom quick bar: a handful of slots you use with your thumb, the inventory button at its end. What you hold decides what a tap does (punch, place, plant); there are no mode buttons for that.
4. Few corner buttons (2 to 4), each a strong icon. Everything else lives in ONE menu that opens as one clean centred popup of big labelled tiles, and closes with one tap outside.
5. You act by tapping the world, not by buttons: punch/build/use = tap the thing. Context appears only while it matters (a run's hp bar, an exit prompt).
6. Chat (later for us) is one small bubble button in a bottom corner; messages float, they do not take a panel.
7. Fixed camera angle: nothing to turn, so nothing to explain.
8. Visual rhythm: every corner button has the same size, the same disc, one bold object per icon, a distinct colour per button. You find a button by colour and silhouette, not by reading.

## 3. NEW LAYOUT FOR POCKETBARREL 3D

### Decisions per control
| Control today | New | Why |
|---|---|---|
| Turn left / right | GONE (Z / C hidden on desktop, off by default; manager) | fixed angle |
| Two-finger twist, right drag, quick swipe turn | GONE (input.ts) | same; frees the swipe, so HOLD-WALK STARTS AT ONCE like 2D (feel win) |
| Gems "Gems 100" | TOP BAR pill: gem icon + number, tap = Shop (Catalog) | money top, tap to shop |
| Lv + xp | TOP BAR, left: player chip (round portrait of your own 3D head with an xp ring + "Lv 3") ; tap = Avatar panel | who you are, one tap to your look |
| Avatar button | MERGED into the player chip | |
| OPEN / SHUT sign | TOP BAR, small hanging-sign pill next to the gems, tavern only | a status, not a tool |
| Worlds | CORNER button (bottom-right stack) | the good icon, often used |
| Catalog | CORNER button "Shop" (bottom-right stack); also the gem pill | primary gem sink, the guide uses it |
| Build | CORNER button (bottom-right stack) | a mode you enter often |
| Dungeon | GONE from the HUD: the Crypt card in Worlds (it is there already, with the key fee) | one way to travel |
| Quests | INTO the MENU (its red dot shows on the Menu button); the quest/guide card stays as the on-screen tracker | |
| More menu (dropdown list) | REPLACED by ONE MENU popup: centred Lantern Dark panel, 3 x 3 grid of big labelled tiles | the Growtopia/PW menu pattern |
| Day / Night, Pixel look, Sound, sliders | INTO a Settings tile (a page inside the menu) | settings out of the play menu |
| Hotbar + Bag | STAYS bottom centre (6 slots + Bag), unchanged size | quick bar pattern |
| Orders strip | STAYS, bottom-left above the hotbar (desktop: bottom centre above the hotbar, as now) | tavern context |
| First-steps card | STAYS, but COMPACT: one line + x/N under the top bar, taps to expand | the long card covered the room (RUN 3D-1 #4) |
| Toasts | one place: centred just under the top bar on desktop; above the hotbar on a phone (as now, no column to dodge) | |
| Build place bar / item menu | LABELLED pills: "Place", "Turn", "Cancel" / "Turn", "Move", "Pick up" (3D CSS only; 2D frozen) | RUN 3D-1 #12 |
| Crypt / mine HUD | same top bar look (hp bar where the player chip is, depth/floor, one money counter); Potion / Food / Leave as corner buttons bottom-right | one language in every place |

Count of always-visible controls in the tavern: 13 today (10 column + hotbar + bag + stats) -> 8 (player chip, gem pill, OPEN pill, Menu, Worlds, Shop, Build, hotbar+bag).

### The ONE MENU (Menu button, M on desktop, Escape or a tap outside closes)
```
+-----------------------------+
|  Menu                   (X) |
|  [Quests] [Skills ] [Book ] |
|  [Packs ] [Workshop][Avatar]|
|  [Worlds] [First   ][Setti- |
|           [steps   ][ngs   ]|
+-----------------------------+
```
Tiles 96 x 88 px on a phone (icon 32 + label), dots on Quests / Skills / Book. Settings opens a page in the same popup: Sound, Effects, Music (44 px tall sliders, already done in hud3d.css), Day / Night, Pixel look, Big tap targets, Replay first steps. Worlds is repeated in the menu for discoverability.

### Phone mockup (360 x 780)
```
+------------------------------------+
|(@)Lv 3 ===    [OPEN] [<>  240] [=] |  top bar 48 px, frameless outline text, round dark buttons
| > Pour a drink for the guest  3/21 |  compact guide line (tap = expand)
|                                    |
|                                    |
|                                    |
|          the 3D room               |
|          (fills everything)        |
|                                    |
|                                    |
|                                    |
|                              (Wld)|  corner stack, bottom-right,
|                              (Shp)|  thumb reach, 52 px each
| (mug)(mug) Grab all          (Bld)|  orders strip bottom-left
| [1][2][3][4][5][6]          [Bag] |  hotbar + bag
+------------------------------------+
  (@) = your head + xp ring, tap = Avatar   <> = gem icon, tap = Shop   [=] = Menu (dot when something waits)
```

### Desktop mockup (1280 x 800)
```
+--------------------------------------------------------------------------------------+
|(@) Lv 3 =======                                         [OPEN]  [<> 240]   [=] Menu  |
| > Pour a drink for the guest  3/21                                                    |
|                                                                                        |
|                                                                                        |
|                              the 3D room fills the screen                              |
|                                                                                        |
|                                                                                        |
|                                                                                 (Wld)  |
|                                   (mug)(mug) Grab all                           (Shp)  |
|                          [1][2][3][4][5][6] [Bag]                               (Bld)  |
+--------------------------------------------------------------------------------------+
 keys: B build, I bag, M menu, Esc close, 1-6 slots; Z / C hidden (off unless the manager keeps them)
```

### Rules for the new layout
- Touch targets 44 px or more (corner buttons 52, top-bar pills 44 tall); font always var(--font); panels via ui/panelShell.ts; buys via ui/confirmBuy.ts; texts at reading pace.
- Panels open below the top bar and end above the hotbar; they never cover the top bar (fixes the tab rows over the gems, p05-catalog.png).
- The first-view "free area" (cameraRig.frame, the rectangle passed from three/main.ts) becomes: below the top bar + guide line, above the hotbar, left of the 52 px corner stack only in its bottom third. The GUIDE PEEK uses the same rectangle.
- The guide pointer finds buttons by aria-label (progress3d.ts `button()`): keep the labels "Worlds", "Catalog", "Build", "Quests", "Skills"...; a target inside the menu falls back to the Menu button (today it falls back to "More").
- Fixed angle: the near walls are always the cut-away ones; wall items go on the two back walls only (no auto turn needed any more).

## 4. ICON ART (owner, 30 Nov: "the buttons don't make sense what they are from a distance, except the world")

### Why the Worlds globe works (icons-now-4x.png)
- ONE object with ONE closed, round silhouette that fills the disc; nothing thin sticks out.
- Its colour is its own: cool blue and green among warm browns, high contrast on the dark disc.
- A big light highlight and dark outline: it reads as a ball at 1x.
- Everyone knows the object, and it matches the action (go somewhere else).

### Judgement of the current icons at arm's length (32 px on a 48 px dark disc, icons-now-1x.png)
| Icon | Reads? | Problem |
|---|---|---|
| Worlds (globe) | YES | keep |
| Catalog (market stall) | weak | a whole scene: awning stripes + goods + counter; turns into red/brown noise |
| Build (hammer + mallet) | so-so | two crossed tools, thin handles; also looks like the Workshop |
| OPEN sign | yes (text) | fine; text is allowed for this status |
| Turn left / right | n/a | removed |
| Avatar (tiny elf) | NO | a full figure at 32 px = a green smudge |
| Dungeon (arch + torch) | NO | grey thin ring on dark, a hole in a hole |
| Quests (scroll + seal) | so-so | pale wide shape, the seal is the only cue |
| More (three dots on a plank) | NO | looks like a sign; nobody reads it as "menu" |
| Bag (backpack) | weak | brown on dark brown, low contrast, same hue as Catalog/Build/More |
| Packs (sack + gem) | weak | same sack family as the Bag |
| Workshop (anvil) | yes | strong dark silhouette |
| Book (red book) | yes | |
| Skills (star + 3 gems) | weak | a busy cluster |

Main faults: too many warm-brown icons (Catalog, Build, More, Bag, Packs all orange-brown), scenes instead of one object, thin parts.

### New icon set: style rules (one family)
- ONE object per icon, a closed bold silhouette that fills 80% of a 32 x 32 canvas; no thin lines under 2 px; no scenes.
- 2 px dark warm outline at 32 px (Endesga #181425 / #3e2731), 3 to 4 colours per icon + one highlight, light from the top-left; Endesga 32 only.
- Each HUD button its OWN hue so you find it by colour: Worlds blue-green, Shop red, Build orange/steel, Menu cream, Bag leather-brown with a bright gold buckle.
- Shown at 32 px (1x art) inside the 52 px disc; 24 px is the smallest use (menu labels row, chips).
- Labels: NO label under the corner buttons (the hover/long-press name is enough, and the first steps point at them); ALWAYS a label under every menu tile.

### Per button: the object
| Button | New icon |
|---|---|
| Worlds | keep the globe |
| Shop (catalog) | a fat red-and-cream striped awning only (3 wide stripes, scalloped edge) with one gem hanging under it; no counter, no goods |
| Build | ONE big hammer, diagonal, steel head over a wooden handle, a small plank behind it |
| Menu | three thick cream bars on a dark plank (the common menu sign, chunky) |
| Gem pill | the existing gem icon (gem.png), unchanged |
| Player chip | NOT an icon: a live render of the player's own 3D head (charMaker/thumbs3d.ts already makes 3D pictures) inside an xp ring |
| OPEN / SHUT | a small hanging wooden sign with lit green "OPEN" / dim red "SHUT" pixel letters |
| Bag | a backpack front view, lighter leather, big gold buckle and flap, darker straps |
| Menu tiles (labelled): Quests | an unrolled scroll with a big red wax seal, stood upright (narrower, taller) |
| Skills | one gold star badge (no gems) |
| Book | keep the red book |
| Workshop | keep the anvil |
| Packs | a wrapped parcel / small chest with a gem on the lid (not a sack: the sack is the Bag) |
| Avatar | a tunic on a hanger (the look), the head render stays on the chip |
| First steps | a boot print / footsteps |
| Settings | a cog |
| Crypt run: Potion / Food / Leave | red flask / bread loaf / a door with an arrow out |

### How to make them (recommendation)
- RECOMMENDED: PixelLab SHEET method (docs/PLAN-PIXELLAB-ART.md ICONS-2/3: create_image_pro_flash sheet, about 6 generations per sheet of 16; plain text prompt with "bold dark brown outline", NO style image, it overrides the subject), 2 sheets = about 12 generations for 16 icons (used 1644 of 2000; the owner's budget rule says ask above the day's cap). Then slice and snap to Endesga 32 (tools/pixellab-icon-slice.mjs), hand-fix outline and silhouettes in Aseprite, and drop each PNG as client/src/assets/ui/icons/<name>.png: ui/pixelIcons.ts already lets a PNG win over the code map of the same name, so NO code change for the swap.
- Aseprite only (no generations): works, slower, best for the 4 corner icons if PixelLab is not wanted.
- Code-drawn 16 x 16 maps (ui/pixelIcons*.ts): stay as the fallback only; too small for the bold look.
- Done by the artist (one PixelLab worker at a time), checked on the dark disc at 1x in a phone shot.

## 5. FILES TO CHANGE
- client/src/three/core/hud.ts + core/hud3d.css: top bar (player chip slot, gem pill, OPEN pill, Menu), corner stack (Worlds, Shop, Build), no turn buttons, addToMore -> addToMenu.
- NEW client/src/three/core/gameMenu3d.ts + gameMenu3d.css: the one menu popup (tile grid + Settings page).
- client/src/three/core/input.ts: remove twist / right-drag / swipe turning; hold-walk starts at once; Z / C behind a hidden flag.
- client/src/three/core/cameraRig.ts: turn() kept internal (fixed yaw), wall cut-away for one view.
- client/src/three/main.ts: wiring (no Dungeon button, free-area rectangle for frame and guide peek, toast host).
- client/src/three/game/progress3d.ts + progress3d.css: level/xp into the player chip, Quests/Skills/Book/Packs/Workshop/First steps as menu tiles, dots on Menu, compact guide line, pointer fallback "Menu".
- client/src/three/charMaker/avatar3d.ts: Avatar button -> player chip (head render from charMaker/thumbs3d.ts).
- client/src/three/audio/audio3d.ts: mountSettings into the Settings page.
- client/src/three/game/catalog3d.ts: the gem pill opens the Shop.
- client/src/three/game/inventory3d.ts: hotbar position unchanged; new bag icon only.
- client/src/three/tavern/tavernPanels.ts: orders strip offsets (no column).
- client/src/three/build/build3d.ts + build3d.css: labelled place bar / item menu (3D-scoped CSS; ui/placeBar.ts and ui/itemMenu.ts get an optional label, 2D unchanged).
- client/src/three/crypt/cryptHud3d.ts, crypt3d.css, mine/mineHud3d.ts, mine3d.css: same top bar + corner buttons.
- client/src/assets/ui/icons/*.png: new icons (artist).
- docs/PLAN-3D.md CAMERA section (fixed angle), docs/NOTES.md "3D MODULE LAYOUT" (HUD part), e2e specs that click the turn buttons or "More".

## 6. ORDER OF WORK (small slices, each shippable with npm run check green)
1. FIXED CAMERA: remove the two turn buttons and all turn gestures (input.ts, hud.ts), Z / C behind a hidden flag, hold-walk at once. Check build (wall items) and walls in all rooms at the one angle.
2. ONE MENU: gameMenu3d.ts replaces the More dropdown (tiles + Settings page); Quests moves in; guide pointer fallback "Menu"; dots on Menu.
3. TOP BAR: player chip (head + xp ring + Lv, tap = Avatar), gem pill (tap = Shop), OPEN pill; Avatar and Dungeon buttons leave the column.
4. CORNER STACK: Worlds / Shop / Build bottom-right; free-area rectangle, guide peek, toasts and orders strip re-placed; panels start under the top bar.
5. COMPACT GUIDE LINE + labelled build bars.
6. RUN HUDS: crypt and mine in the same top bar / corner language (one money counter: owner call, RUN 3D-2 #4).
7. ICONS (artist, parallel from slice 2): new PNGs dropped in by name; phone shot of the HUD at 1x for the owner.
Each slice: Playwright shots at 360x780 and 1280x800 (fresh save through the character maker), e2e updated for removed buttons.

## 7. FIXLIST ITEMS THE REWORK MAKES OBSOLETE (docs/FIXLIST.md)
- RUN 3D-1 #7 (panel tabs and toasts over the gold/level HUD, top toasts clipped) and RUN 3D-2 #3 (toasts dodge the column): replaced by the top bar + panel rule (panels start under the top bar) and the one toast place. Re-check, do not patch further.
- RUN 3D-1 #10 (pointer over the More menu) and #14 (red dots on Quests / More): the More dropdown and the Quests column button are gone; dots live on the Menu button and tiles.
- RUN 3D-1 #13 (More sliders 16 px, "Pixel look" unexplained): moves into the Settings page (sliders already 44 px).
- RUN 3D-1 #12 (placing bar three unlabeled glyphs): replaced by the labelled pills (slice 5).
- RUN 3D-2 #4 (crypt two money counters): handled in slice 6 (owner call on "coins").
- PARTLY: RUN 3D-1 #3 (first view framing) and #4 (guide peek under the card): the free-area rectangle changes in slice 4 and must be re-tuned, the fix idea stays. RUN 3D-1 #11 (pond off the right edge at the lake) gets easier without the column; re-check.
- The more-menu overlap seen this run (a world hint tooltip "Hold anywhere to pour" over the First steps row, p03-more.png) goes with the dropdown.

## 8. QUESTIONS (DECIDED by the manager 30 Nov, owner delegated; may revisit)
DECIDED: 1 = keep BOTH the gem pill and the Shop corner button (easier for new players). 2 = corner stack bottom-right (thumb reach; built in slice 4). 3 = no PixelLab: the code-drawn icon set (art-src/ui-icons/draw-icons.mjs, live 6983355) stays; Aseprite hand-fixes only if a tester finds an icon unreadable.

1. The gem pill opens the Shop AND a Shop corner button stays (easy for new players). Or only the gem pill, like those games (cleaner, one fewer button)?
2. Corner stack bottom-right (thumb reach, proposed) or top-right under the menu (as today's column)?
3. Icons: about 12 PixelLab generations for the new set (2 sheets, then hand-fixed), OK? Or Aseprite only?
