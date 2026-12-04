# RESEARCH: PHONE MAP, HUD ICONS, REWARD JUICE (researcher, 4 Dec 2026)

Owner feedback 4 Dec (phone, 360 x 780 and 412 x 915): the town map is too small and messy; the HUD icons (Worlds, Catalog, pickaxe,
Build) are ugly; icons overlap text; gems arriving should feel juicy. This study gives NUMBERS for the ui / three workers. It does not
repeat RESEARCH-DEEP-UI, RESEARCH-INVENTORY-HUD (drawer spring), RESEARCH-ICON-STYLE (outline), RESEARCH-CHAT-UI or the LF review;
it builds on them. Web sources at the end; where a source gave no number the number here is OUR pick (marked "pick").
Checked in the code on 4 Dec (grep, no browser): square/townMap3d.css, core/hud3d.css, fx/moneyFly3d.ts + moneyChips.ts.

## 0. WHAT THE CODE DOES TODAY (the gaps the numbers below close)
- TOWN MAP is a side panel (full width under 680 px), board min 200 px high. The 48 x 36 town on a ~344 px board = ~7 px per cell;
  after L2e (64 x 50) ~5.4 px per cell. Pins: 16 px dot (tavern 20 px) in a 44 px target; sign words 10-11 px on phones (11 px rule
  `.tw-label`), house hit boxes 44 px everywhere, a folding legend, a pulsing green You dot (14 px). With 11 stalls + fountain + board +
  tavern + hotel + 27 house targets + exits the board holds ~45 overlapping 44 px targets: that is the "messy".
- HUD CORNER: discs 52 px, the baked charm PNGs are 64 x 64 drawn at 36 CSS px WITH `image-rendering: pixelated` (hud3d.css 327 /
  336). On a 2.625 DPR phone that is 64 -> 94.5 device px by nearest neighbour: rows and columns double unevenly, so soft baked icons
  get jagged stair edges and a wobbly outline. This alone explains much of "ugly". Same issue noted for 20 / 24 px drink icons (F1).
- MONEY FLY (fx/moneyFly3d.ts): a "+N" chip flies 420-760 ms by distance, chips merge within 140 ms, max 4 in the air, the pill pulses
  per tier, clinks louder/lower for big sums. MISSING: the pill NUMBER jumps at once (no count-up), no per-coin burst, no pitch ladder
  across quick repeats, no haptic on landing (HF1), no rule for what to skip when it repeats.

## 1. THE TOWN MAP ON A PHONE

### 1.1 Shape: a full-screen SHEET, not a side panel
- Pick: on screens under 680 px the map is a FULL-SCREEN SHEET (100 dvw x 100 dvh minus safe areas) that slides up 220 ms
  (decelerate curve cubic-bezier(0.05, 0.7, 0.1, 1)), closes on Back / a 44 px X top-right / a downward flick. The world behind
  dims to 60 %. Reason: a map competes for attention with play; on a phone the map should BE the screen for the 3-5 s it is open
  (Pocket Camp opens its map as its own screen from a corner icon; Stardew mobile instead zooms the world out and lets you tap far).
- Board = the full sheet width minus 2 x 8 px; aspect locked to the town (64 x 50 -> 1.28 : 1), so at 360 px wide the board is
  ~344 x 269 px. That is still too small for 40+ targets, so the map needs TWO zoom levels (1.2).
- No legend on the board itself; the legend is a "?" chip (44 px) that opens a small card. Labels do the work a legend did.

### 1.2 Two levels of detail (the core declutter rule)
Maps that work on phones show LESS when zoomed out and condense pins into simple dots, revealing names only when zoomed in; a
selected / important place must never vanish without reason (MapHub, Pixso, Mapbox guides; the mobile AR labelling paper treats
it as: remove overlaps, choose detail per level, keep labels stable).
- LEVEL 0 "OVERVIEW" (opens here): whole town fits. Shows ONLY: You, Your tavern, Market (ONE pin for all 11 stalls = L2e), Fountain /
  board, exits, the active guide target. 6-8 pins, never more than 10. Houses: drawn as roofs, NOT tappable. District names as big
  soft words (14 px, 60 % opacity, no box) placed once per district.
- LEVEL 1 "DISTRICT" (a tap on a district or the Market pin, or pinch): zoom x2.2 to that district (300 ms ease), now each stall /
  house pin with its own word. Back = a "Whole town" pill (44 px) top-left, or pinch out.
- Pinch zoom is allowed inside the sheet between 1.0 and 3.0 with 2 snap points (1.0, 2.2); a double tap toggles them.
- Rule for workers: a pin may be drawn only if its 44 px target overlaps no other target by more than 25 % (pick). If it would, it is
  merged into its group pin at this level. Test it in the pure layout (shared townMap.ts): count overlaps per level per board width
  (344, 396, 600) = 0.

### 1.3 Pin hierarchy (size = importance, not type)
| Tier | What | Visible dot | Target | Label |
| A | You (avatar) | 18 px ring + heading wedge | none (not tappable) | none |
| A | Guide target / quest | 24 px, gold, 1 slow bob (3 px, 1.6 s) | 48 px | always, 14 px |
| B | Your tavern, Market, exits | 22 px icon-in-disc | 48 px | always, 13 px |
| C | Fountain, board, hotel | 18 px | 44 px | at level 1, or when room |
| D | Single stalls, named houses | 14 px | 44 px | level 1 only, 12 px |
- Pins are ICONS (same baked family as the HUD: mug for tavern, awning for market, arrow for exits), never bare coloured teardrops
  that only differ in colour (colour can mask a weak symbol: Game Developer icon rules).
- Text minimum on the map = 12 px (pick; matches LF11 body font 15 px for sentences). The current 10-11 px words go.
- Label chip: 1 line, max 14 characters on phones (cut to a short name: "Smithy" not "Old Garrick's Smithy"), placed right of the pin,
  then left, then below; placed only if the box is fully on the board and touches nothing (the existing TM5 rule, keep it).

### 1.4 You are here, route line, known places
- You: the dot sits on the board with a HEADING wedge (which way the camera faces) and the map opens CENTRED on You at level 1 when
  the town is bigger than the screen at level 0 (pick: centred if You is in the outer 20 % at level 0). Never rotate the map (a
  rotating map is hard to read: Game Developer "minimap rotation"); north = up, a small N mark.
- Tap a pin = TWO STEPS (itch / mobile pattern: preview then confirm): first tap selects it (pin grows 1.2x, a card at the bottom
  with name + one line + "Walk there" 48 px button + walk time "~9 s"); second tap on the same pin or the button = walk. Prevents
  mis-taps on a crowded board and replaces hover / long press names.
- Route line: after "Walk there" the map draws a dotted line (3 px dots every 8 px, gold, 70 % opacity) along the nav path for 600
  ms, then the sheet closes; IN the world a soft ground trail shows the next 6-8 cells and fades when you arrive (reuse guideTrail).
- Known places: unvisited stalls show as a faint grey "?" dot at level 1 (no name) until visited once; visited = full colour. Light
  fog, no black: it gives a small "fill the map" goal (Book-like) without hiding streets. Pick: no fog on streets, only on stall names.

### 1.5 Map art
- Parchment stays, but contrast first: check the board in GRAYSCALE (Dorfromantik team rule): roads light, roofs mid, walls dark,
  pins must be the darkest + brightest marks (dark rim 2 px + light fill). Houses at level 0 as flat roof shapes only, no per-house
  marks; washing lines, trees and stall clutter never on the map.
- Max 3 colours carry meaning: gold = guide / you go here, green = you, red = your tavern. Everything else parchment tones.

## 2. HUD ICONS ON A PHONE

### 2.1 Size and rendering
- Targets: 44 pt (Apple) / 48 dp (Material) minimum, at least 8 dp between targets (Material). Keep our 52 px discs, gap 6 -> 8 px
  (= LF2). The visible glyph may be smaller than the target (a 24 dp icon in a 48 dp target is Google's own example).
- Glyph inside a 52 px disc: 32-36 CSS px (62-69 % of the disc). Keep 36.
- RENDERING RULE (new, important): soft baked charms are NOT pixel art. Draw them with `image-rendering: auto` (smooth), and bake
  them at the DEVICE size: 36 CSS px x 3 DPR = 108 px; ship 108 px (or 128 px) PNGs with srcset 1x / 2x / 3x, or one 128 px PNG
  scaled DOWN. Never scale UP with nearest neighbour by a non-whole factor. `pixelated` stays only for true pixel sprites drawn at a
  whole multiple. (The 3 Dec R8 outline work is right; the blur / stair comes from the scaling.)

### 2.2 One metaphor per concept, readable at a glance
- NN/g: almost no icon is universal (home, print, search are the exceptions); show a LABEL where meaning is not obvious; if you
  cannot think of an icon in 5 s, the icon will not carry the meaning; never use one icon for two things, avoid near-matches.
- Our four corner concepts and the ONE metaphor each (pick, from the five games' patterns, our own drawings):
  | Concept | Metaphor | Silhouette rule |
  | Worlds / travel | a SIGNPOST with 2 arrow boards (not a globe: a globe says "internet / language" on phones) | two boards
    pointing opposite ways, readable as black fill at 24 px |
  | Catalog / shop | an open BOOK with a coin on the page (we have no web "cart"; a book = catalogue in a medieval world) |
  | Punch / pickaxe | ONE pickaxe, head up-left, handle down-right, 45 degrees | same pickaxe as the hand-held 3D tool (same-model rule) |
  | Build | a HAMMER over a block corner | hammer head reads at 24 px; not a wrench, not a trowel |
- SILHOUETTE TEST (checklist): render each icon as a solid black shape at 24 px: every corner icon must be named right by someone
  who has not seen it before (2 of 2 testers), and no two icons may share outline mass (overlay test: < 60 % overlap).
- Labels: the owner rules say no words under the corner discs. So: (a) a one-time label pill beside each corner disc the first 3
  sessions (fades after 2.5 s), (b) a long press (350 ms) shows the name, (c) aria-label always. Names: "Travel", "Catalog",
  "Punch", "Build".

### 2.3 Text and icons never overlap (owner: "icons overlap text")
- Every chip, card and toast that holds an icon + text is a FLEX ROW: icon box fixed (20 / 24 / 32 px), gap 6 px, text box
  min-width 0 with ellipsis. Never position an icon absolutely over a text box.
- Reserve lanes: banners / world cards end 72 px before the right edge (LF2) and 8 px above the hotbar; toasts stack in ONE lane
  (top-centre under the top bar), max 2 visible.
- Test rule for workers: a Playwright check at 360 x 780 and 412 x 915 that walks the visible HUD elements and fails when two
  bounding boxes with text or an icon overlap by more than 2 px (pick: generalise the existing e2e overlap checks).

### 2.4 Badges and dots
- Dot = 8 x 8 px (count badge 16 px high, min 16 px wide), top-right of the disc at 45 degrees on the disc rim, 2 px dark ring;
  never moves (eBay / Firefox Android). Counts cap at "9+" on our 52 px discs (pick; the web norm is 99+, too wide for us).
- Only TWO badge meanings in the whole HUD (red-dot blindness: Braze): RED dot = something waits for you to collect (ready station,
  reward, letter); GOLD ring glow = the guide points here (already: g2-glow). No other colours, no badge for "new in catalog".
- A dot clears the moment the thing is SEEN (panel opened), not when collected; max 2 dotted HUD buttons at a time, others queue.
- aria: the disc's label gets ", 2 ready".

## 3. REWARD JUICE: GEMS ARRIVING

### 3.1 The beat (sequence and times, for LF3 and every gem source)
Sources agree on the shape: burst at the source, coins travel on a curved path with ease-in-out, the counter starts counting when
the FIRST coin lands and keeps counting while the rest arrive (MarbleMaze: counter tween 1.0 s from the first landing), a sound per
landing. Our numbers (pick, inside the ranges the sources use):
1. t = 0: SOURCE POP. A small burst at the source (table, gem on the ground): 3-8 small gem sprites scatter 16-28 px in 120 ms
   (ease-out), one bright flash 60-80 ms (flash norm 50-100 ms).
2. t = 120-180 ms: FLY. Each gem flies on a quadratic curve (control point 30-60 px above the straight line, side by random
   +/- 20 %) to the pill, ease-in-out cubic; flight 420-760 ms by distance (keep moneyChips.flyMs), STAGGER 40 ms per gem.
3. Count of flying sprites, not 1 per gem (cap 8): 1-4 gems -> that many; 5-24 -> 4-5; 25-99 -> 6; 100+ -> 8 (each sprite wears the
   denomination look, existing chipLookOf). Keep the "+N" chip ONLY on the first sprite.
4. FIRST LANDING: pill scale 1.0 -> 1.18 (tier 1) / 1.25 (big) in 80 ms, back in 160 ms (ease-out back). Each further landing a
   smaller kick (1.06, 60 ms). A 10-20 ms haptic tick on the first landing only (3.4).
5. COUNT-UP starts on the first landing: duration by size of N: 300 ms for 1-9, 500 ms for 10-99, 700 ms for 100-999, 900 ms max
   (about 300 + 200 x floor(log10 N), capped). Ease-out (quart), integers only, tabular digits (font-variant-numeric:
   tabular-nums) so the pill does not wobble in width; if the pill must grow a digit, grow it at the START, not at the end.
6. Finish: the number lands exactly on the true total (the HUD truth from the API, never the animation's sum) with a 1-frame white
   brightening of the digits (80 ms).
Whole beat for a normal tavern payment (8 gems, 300 px): ~0.9-1.1 s, the player can act during all of it (no input lock, no
pointer events on the fx layer: already so).

### 3.2 Sound and pitch ladder
- One clink per landing, max 6 clinks per beat (more landings share). Pitch ladder ACROSS quick events: each new payment within
  1.2 s of the last one steps the clink up 1 semitone (x 1.0595), cap +7 semitones (a fifth), reset after 1.2 s quiet (Godot coin
  snippet / Game Developer pitch-shifting: semitone = 2^(1/12)). Within one beat, landings alternate +/- 1 semitone random so they
  do not machine-gun. Big sums (100+) end on a lower "purse" thump instead of more clinks.
- Volume of repeats: -2 dB per step on the ladder, so the sixth payment in a row is not the loudest.

### 3.3 Anti-fatigue: what to skip when it repeats
Juice that drowns the cause-and-effect link makes players feel LESS competent (CHI 2024 study, Kao et al.); celebrations should
escalate and vary, not repeat (PSU reward design). Rules (pick):
- MERGE: money within 140 ms joins one chip (exists); money within 600 ms of a beat still in flight adds to that beat's count-up and
  launches no new burst, only 1 extra sprite.
- RATE LIMIT: at most 1 full beat per 400 ms per source kind; more = "small" beat (no burst, 1 sprite, no haptic).
- HABITUATION: the 1st payment of a session and any payment >= 3x the median of the last 10 get the FULL beat; routine payments in
  a streak (5th+ within 30 s) drop to small beats; a streak ENDER (Last Round, perfect streak) gets one big beat. Never two big beats
  within 3 s.
- Off-screen source (gem picked up behind the camera): skip the fly, pulse only (exists: pulse()).
- While a panel covers the pill (catalog open) or the pill is hidden: queue nothing, set the number, one pulse when it shows again.

### 3.4 Haptics (HF1)
- Android: "less is more"; a key-click haptic should last 10-20 ms (the motor rings 20-50 ms longer); choose NO haptic over a buzzy
  one; frequent events get the subtlest effect; negative events slightly stronger; co-design with sound and visuals; keep the same
  effect for the same meaning. Web: navigator.vibrate only exists on Android Chrome; iOS Safari has none (fallback = nothing).
- Our table (ms, pick inside the guide): tick 12 (pickup, coin landing first, slot select), tap 18 (break block, serve hand-over),
  double 18-40-18 (level up, quest done, perfect pour), warn 30 (hit taken, guest leaves unhappy). Never > 40 ms per pulse except the
  existing perfect pour; max 1 haptic per 120 ms globally; Settings > Effects "Vibration on / off" (HF1).

### 3.5 Reduced motion
- prefers-reduced-motion (and our Settings switch): no flight, no burst, no scale kick, no shake; KEEP opacity / colour changes (WCAG
  2.3.3 does not count fades and colour as motion): the "+N" appears beside the pill and fades in 150 ms / out 400 ms, the number
  changes at once, the clink still plays (sound is not motion), haptic still plays if on.
- Information-carrying motion (pour gauge, patience rim) stays: it is essential.

## 4. CHECKLIST FOR THE UI WORKERS (tick before "done")
MAP
- [ ] Under 680 px the map is a full-screen sheet; slide 220 ms; close by X, Back and flick down.
- [ ] Level 0 shows <= 10 pins; level 1 per district; no two 44 px targets overlap > 25 % at 344 / 396 / 600 px boards (pure test).
- [ ] Map text >= 12 px; labels one line, <= 14 chars on phones, never overlapping (TM5 rule kept).
- [ ] Pin tiers A-D by size; pins are icons from the HUD family, not colour-only teardrops.
- [ ] You dot with heading wedge; north up; opens centred on You when needed.
- [ ] Two-step tap: select (card + walk time) then walk; route line 600 ms then close; world trail to the goal.
- [ ] Unvisited stalls grey "?" at level 1; grayscale contrast check passed (screenshot in the sheet).
HUD
- [ ] Baked charms: image-rendering auto, PNG >= 3x the CSS size (108-128 px), never an up-scale by a non-whole factor.
- [ ] One metaphor per concept (signpost, book, pickaxe, hammer); silhouette test at 24 px: 2 of 2 testers name each one.
- [ ] Discs 52 px, gap 8 px; first-sessions label pill + long-press name + aria-label.
- [ ] Icon + text always a flex row; Playwright overlap check at 360 x 780 and 412 x 915 is green.
- [ ] Badges: 8 px red dot (collect) or gold glow (guide) only; top-right on the rim; "9+" cap; clears when seen; max 2 at once.
JUICE
- [ ] Burst 120 ms -> fly 420-760 ms, stagger 40 ms, <= 8 sprites; count-up starts at the first landing, 300 / 500 / 700 / 900 ms
      by size, tabular digits, ends on the API truth.
- [ ] Pill kick 1.18-1.25 then 1.06 per later landing; clinks <= 6; pitch ladder +1 semitone per quick payment, cap +7, reset 1.2 s.
- [ ] Anti-fatigue: merge, 400 ms rate limit, full beat only for firsts / big / streak enders, never two big beats in 3 s.
- [ ] Haptics 12 / 18 / 18-40-18 / 30 ms, >= 120 ms apart, Settings switch.
- [ ] Reduced motion: fades + number + sound only; essential gauges keep moving.
- [ ] Seen on a real phone (or the 412 x 915 Playwright shot) before "done".

## 5. ROADMAP ROWS FILED (stage LOOK + FEEL, after LF20)
PM1 town map sheet + 2 levels (with L2e, TM5), PM2 map pins tiers + two-step tap + route line, PM3 known places, HI1 HUD charm
rendering fix (LF2), HI2 four corner metaphors + silhouette test, HI3 overlap test + flex-row rule, HI4 badge rule, RJ1 gem beat
(burst, sprites, count-up; extends LF3), RJ2 pitch ladder + anti-fatigue, RJ3 reduced-motion money path (HF1 owns haptics).

## SOURCES
- Map labels / declutter: MapHub "Simplify maps" (blog.maphub.net/simplify-maps); Pixso map UI tips (pixso.net/tips/map-ui-design);
  Mapbox "Map design for iOS" (docs.mapbox.com/ios/legacy/maps/guides/map-design-for-ios); mobile AR label declutter paper
  (arxiv.org/pdf/2102.07735v1.pdf); Adobe XD map UI tips (48 x 48 dp pins).
- Minimap rotation / orientation: gamedeveloper.com/design/minimap-rotation; "Where should we place the mini map"
  (gamedeveloper.com/disciplines/-where-should-we-place-the-mini-map-).
- Pocket Camp map from a corner icon: ludo.guide animal-crossing-pocket-camp/animal-map-and-location-cycling; Stardew mobile
  tap-to-move + zoom: wiki.stardewvalley.net/Mobile_Controls, onrpg Stardew Android review. Two-step mobile travel tap:
  itch.io/post/3282123.
- Dorfromantik grayscale value check: 80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design.
- Zach Gage GDC 2018 "Building games that can be understood at a glance" (three reads): gamedeveloper.com video write-up,
  gigazine.net 20180501-game-design-subway-legibility.
- Icon usability: nngroup.com/articles/icon-usability; Game Developer "icon design rules you should know"; Unity mobile UI best
  practices part 1.
- Touch targets: Material density / Android accessibility (48 dp, 8 dp spacing; support.google.com/accessibility/android/answer/7101858);
  Apple HIG 44 pt; WCAG 2.5.5 / 2.5.8.
- Badges: Firefox Acorn Android badges (8 x 8 / 16 x 16), eBay Playbook badge, Braze "Beware red dot blindness", Medium "Rules for
  dot-makers".
- Currency fly: MarbleMaze Bezier currency animations (sstyles93.github.io/blogs/mmgs_bezier: cap 10, ease-in-out cubic, counter
  starts at first landing, 1.0 s tween); Phaser animated scoring (joshmorony.com, ~800 ms); CoinZoom (github.com/leonard4/CoinZoom).
- Pitch: Game Developer "The power of pitch shifting" (semitone 1.06); vinzius Godot coin pickup (1.2 s reset + cap); Roblox devforum
  coin pitch thread (cap 1.15).
- Juice limits: CHI 2024 Kao, Ballou, Gerling et al. (too much juice lowers felt competence); psu.com reward design article;
  Pichlmair and Johansen game-feel survey (arxiv 2011.09201). Flash 50-100 ms: eastondev.com game feedback feel.
- Haptics: developer.android.com/develop/ui/views/haptics/haptics-principles (10-20 ms key click, less is more, no buzz);
  source.android.com haptics UX design (tick / click / heavy click, negative stronger).
- Reduced motion: w3.org/WAI/WCAG21/Understanding/animation-from-interactions; WCAG techniques C39, SCR40.
