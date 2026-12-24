# UI and feel reference

> UIR-11 (18 Nov): frame style section 3 is superseded. Panels are dark night panels (.ui-panel, via panelShell), the HUD is frameless outline text (.ui-hud), tabs are lantern tabs (stepped rounded top, candle cap on the open one), rows are flat 44 px lines with a divider, buttons are soft pills, parchment only for Book pages, the confirm slip and chat bubbles. The old .frame (oak + iron plates) no longer exists. See docs/NOTES.md UIR Lantern Dark.

> WOOD AND BRASS (24 Dec 2026, owner likes the wood backgrounds and the buttons of the design sheet): Lantern Dark is now oak, brass and leather instead of night blue. Tokens in ui/skin.css (--btn-gold, --btn-oak, --btn-red, --btn-off, --btn-down-sh, --tab-on, --bar-well, --paper), the one frame and the plank header in ui/panelFamily.css, paper cards and bars at the end of ui/lantern.css. Art: art-src/ui-painted (node art-src/ui-painted/build.mjs) to client/src/assets/ui/painted. Gold = the one thing to do; oak = the rest; ash = not now; red = giving something up. The picked common thing lies on paper, a rare one keeps the dark plate (its shining name needs it). Pixel item icons, baked 3D menu charms and the gem counter stay.

Read this before any step that adds or changes UI, menus, buttons, panels or the HUD.
It describes the look and feel we want. It is a description, not a template: never copy
another game's art, icons, frames, fonts or layout pixel for pixel. Our UI is original and
uses our palette (shared/palette.ts) and our pixel font.

The owner's reference games are Travellers Rest (cozy top-down tavern game, the main
reference for look and HUD) and Habbo Hotel (rooms, furniture and the item info panel).

**UI polish step (owner's decision, after step 9c).** The UI was dull, not compact enough on a
phone and had bugs. The rules below marked "(polish)" are the owner's decisions from that step
and replace what stood here before. The owner's style reference for it is a commercial pixel
game: we only take general traits from it (layered frames, dense slots, tabs on the panel edge,
name plates, small ornaments). Never copy it, its art or its exact layout, and never put
screenshots of it in the repo.

## 1. The one rule: the world first

- The room fills the whole screen. There are no solid bars or panels that permanently cover
  part of the room. All HUD elements float on top of the world, at the screen edges.
- The middle of the screen is for playing. Nothing permanent sits there. Popups (item menu,
  place bar) appear next to the thing they belong to and disappear when done.
- Few things on screen at once. If a button is not needed right now, it is hidden or lives
  in a panel.

## 2. Screen layout (fixed places, use them in every step)

```
+--------------------------------------------------------------+
| [INFO PANEL]                                    [quest/msg]  |
|  gold, room name                                             |
|                                                       [Map]  |
|                                                   [Catalog]  |
|                                                     [Build]  |
|                    the room (full screen)         [Dungeon]  |
|                                                      [More]  |
|                                                              |
|          (popups appear next to their item)                  |
|                                                              |
|           [ hotbar: 6 slots, centered ][Bag]                 |
+--------------------------------------------------------------+
```

- **Top-left: info panel (polish).** One compact panel of two short lines, about half its old
  height: the coin and the gold on line 1; the room name, the level and a thin xp bar on line 2
  (the xp numbers are in the tooltip). In the dungeon and the mine the hp bar and the lantern
  bar come under it. Everything general about the game state goes here, not in separate labels.
- **Top-right: messages.** Short notices (a sale, a level up, "not enough gold") appear here
  and fade after a few seconds. In Travellers Rest the top of the screen also shows what
  customers want; our shop can use the same spot for customer requests later.
- **Right edge, stacked vertically: icon buttons (polish).** Square buttons, icons only, about
  48 px on a phone. Always visible: Quest (while a quest is going), Map, Catalog, Build and Dungeon
  (owner's decision after step 9d: the Catalog is its own button again, and the Bag left the
  column, see the hotbar below).
  Everything else (Workshop, Book, Room, Avatar, Chat, Settings) sits behind one "More"
  button that opens a small grid of icons with labels; a tap elsewhere closes it. On a wide
  screen (900 px and up) all buttons stand in the column and there is no More button. New
  screens get a button here (in the More grid unless they are needed all the time).
- **Look around (owner 19 Nov).** A toggle in the More grid (eye icon, label Look around, room-only; lit while on). The camera is always locked on the avatar in play mode and a drag never pans; while Look around is on a one-finger drag pans the room (clamped) and no drag walks. Walking, a room change or tapping it again turns it off and the camera eases back. No camera option in Settings.
- **Quest button** (after step 8): at the top of the right-edge column, a scroll icon. It is
  there only while a quest (first-run hint) is going. It is selected while the quest shows and
  blinks warm when the quest card is closed, so the player always knows where to find it. A tap
  shows or hides the quest card: "Quest n of 3", the task, "tap to hide". On a wide screen the
  card opens to the left of the button with a small tail; on a phone it sits under the info
  panel, so it never covers the gold or the room switcher. It hides while a panel is open. It
  pops in and out like a panel (scale 0.95 <-> 1 with a fade, about 120 ms, smooth, from its own
  corner: no jump in position or size; no animation with prefers-reduced-motion).
- **Dungeon** (step 9): a Dungeon button (an arched door) right after Build, with a small badge
  for the key cost (10) or 'free'. In the dungeon the right column keeps only Chat and Settings;
  the info panel shows the floor, an hp bar and the level with its xp bar (the level and xp bar
  show in the rooms too); the run bag (12 slots, 6 per row on a phone, the run gold, the potion
  button) takes the hotbar's place. The exit choice, the death and leave summaries and the
  Resume panel are centered panels like "Buy this?".
- **Workshop** (step 9): one button (an anvil) with two tabs, Crafting and Blacksmith, so the
  column stays short.
- **Travel / Map** (step 9b; the Lakeside card came in step 9f): with the places Hotel, Shop, Farm, Lakeside and Mine plus the Dungeon,
  the Hotel/Shop switcher under the info panel is replaced by one Map button (a small folded
  map icon) at the top of the right column, under the quest button. It opens a travel panel
  with a card per place (icon, name, and a short status: "3 crops ripe", "2 items for sale",
  "Mine opens at level 3", "Dungeon: 10 gold"). Tap a card to go there. The Dungeon button can
  stay in the column as a shortcut. Locked places show greyed out with the reason.
  Step 9d: while customers wait at the till, the Map button carries a small "n waiting" badge
  and the Shop card shows the same badge.
- **Farm** (step 9b): in play mode the hotbar holds seeds too. A ripe plot shows a small
  bouncing marker so the player sees it from far away. The Cooking panel (K1) opens from a
  STOVE in the tavern, not from the farm (see the Kitchen note below). In the dungeon the run HUD gets a food button next to the
  potion button, with a count.
- **Mine** (step 9c): the lantern bar sits in the info panel where the dungeon shows the floor;
  the run bag shows ore stacks. The Workshop gets a third tab, Forge, with smelting on the left
  and the gear upgrade tree (sword, armor, pickaxe; since step 9f also axe and fishing rod;
  current tier highlighted, next tier with its cost) on the right.
- **Lakeside** (step 9f). A card on the Map ("n of 8 trees standing"). Outdoors like the farm
  (grass, no shade). In play mode a tap on a tree walks there and swings; every further tap is
  one swing (a short shake of the tree, a small reach of the avatar, a "hit" sound); a felled
  tree leaves a stump, and what it gave floats up in its rank colour (sparkle for ultra rare and
  legendary). A tap on a stump says when it grows back. A tap on the water walks to the nearest
  shore or pier spot and casts: a bobber with a line to the rod, and the **fishing bar** appears
  above the hotbar (it pushes the toasts up). The bar is a framed panel: a line of text on top
  ("Waiting for a bite...", "Bite! Tap now!", "Keep the box on the fish!") with a ✗ to stop; in the
  reel a **track** (water blue, a green catch box, a fish icon swimming back and forth), a thin
  **catch bar** under it, and a big **Hold!** button. The catch bar's and the track's border take
  the fish's rank colour. Holding (the button, the track or Space) pushes the box right, a tap on
  the room kicks it, it falls back left by itself; the box goes brighter while the fish is in it.
  Everything reacts on the press and the release, not on a click. A "!" shows over the bobber on a
  bite (and the Tap! button flashes). The Book has a **Fish tab** (fish icon): cards with the
  biggest catch and the size range. Inspired by the reel bars of Stardew Valley and Pixel Worlds
  (general idea only).
- **Ranks (step 9e).** Every item has one of four ranks with a colour (config RANK_COLORS:
  common grey-brown, rare blue, ultra rare purple, legendary gold). Wherever an item is shown,
  its slot border and its name use that colour (common keeps the plain wooden border; gold names
  get a dark outline so they read on parchment). In the dungeon a drop above common floats up in
  its rank colour, and ultra rare and legendary drops get a short sparkle (four small stars).
- **The Book (step 9e).** A panel in the More grid (open-book icon, key J). Icon tabs Materials,
  Furniture, Food and crops, Enemies. A header section shows the tab's name, "n / N found", the
  whole book in percent and the four rewards (25 / 50 / 75 / 100%: a coin and the gold; a reward
  that is ready is a warm button). Below it a grid of cards (2 columns on a phone, 3 on a wide
  screen): never seen = a grey silhouette and "???"; seen = the icon in colour, the name in its
  rank colour, the rank, "Found: n" (enemies: "Kills: n") and where it comes from; enemy cards
  list their four drops (not found yet: grey "???"). A small "New!" plate marks what was first
  seen since the Book was last opened, and a red dot sits on the Book button (and on More while
  the Book is in its grid) until the Book is opened.
- **Spending gold asks first** (after step 8): buying in the Catalog and upgrading a room open a
  small centered "Buy this?" panel (picture, name, price, Cancel / Buy for N).
- **Bottom-center: the hotbar.** One row of 44 px slots in a frame, centered, 2 px apart (polish:
  a bit smaller than before). The **Bag button** is attached to the hotbar's right end, inside
  the same frame and as tall as a slot (owner's decision after step 9d); it hides with the hotbar
  (while placing, in the dungeon). Icons only, no text. The selected slot is warm orange. Every stack
  shows its count, small, in the slot's bottom-right corner (light digits with a dark outline);
  seeds show it from 1. On desktop the slots are numbered
  and the number keys 1 to 9 and 0 select them.
- **Settings** also holds the device settings (atmosphere step): Sound on / off, a Volume
  slider, and Lighting on / off (for slow phones). They are saved on the device, not in the save.
- **Debug tools** (x/y/zoom label, Blockers) live in Settings behind a "Debug" toggle, off by
  default. They are never visible to a normal player.

On a phone (checked at 360 x 740): the hotbar stays one row, the right column stays, the info
panel stays small. Nothing overlaps the hotbar or leaves the screen.

**Where panels go (polish).** A panel always ends above the hotbar (or the run bag) and scrolls
inside; its last row is never cut off by the hotbar. A panel never half-covers the info panel:
on a wide screen it sits at the right, fully clear of it; on a phone it starts under the info
panel and spans from the left edge to the button column, so the gold stays readable while
shopping. The bag is a bottom sheet just above the hotbar on a phone.

**Logo splash (every page load).** The owner's logo (client/src/assets/logo.gif; never redrawn)
in the middle of a dark warm screen (palette #3e2731) that covers the game while it loads. It
pops in (0.8 -> 1 with a small bounce), stays, then the logo and the background fade out (times
SPLASH_* in config); with prefers-reduced-motion it only fades. Pixelated, at a whole multiple of
its size: x1 on a phone, x2 when it fits with 16 px to spare (ui/splash.ts splashBox; on a
fractional devicePixelRatio it rounds to whole device px per art px). A tap or a key skips it at
once (that tap or key does nothing else), and the element is removed. Character creation and the
room's camera intro start only after it. The logo is also the favicon and sits small (128 px) at
the top of the Settings panel.

## 3. Visual style of UI elements

Rewritten in the UI polish step (owner's decision). Still pixel art: square corners, no
gradients, no blur, palette colours only (Endesga 32), all drawn in CSS / code.

- **Layered frames, one style for everything.** A dark wooden outer frame (1 px darkest-brown
  outline, wood with a light top-left edge and a dark bottom-right edge, small nails in the
  corners, a lighter inner bevel), a parchment panel inside it with a subtle texture (a few
  palette-colour specks), and inside that darker inset sections for each part (the bag: the
  hotbar row section, the grid section). Never one flat area. A 2 px hard pixel shadow sits
  under panels and buttons. Big panels have a small wedge in every corner. Defined once in CSS
  (`.frame`, `.inset`) and reused everywhere.
- **Dense slots.** Light cream slots on a darker tray, so they stand out (owner's examples). 2 px
  between slots, a dark edge, the icon filling most of the slot
  (about 36 px in a 44 px slot), a small count bottom-right. Slots stay 44 px or more wherever
  they are tapped.
- **Buttons.** Small raised wooden buttons. Pressed: 2 px down and the shadow gone. The open /
  selected button stays pressed and turns warm orange. A disabled button is flat and darker with
  dark text. A button always fits its text (at 360 px too) and never shrinks under it.
- **Tabs** sit on top of the panel's edge as small icon tabs; the open tab is raised, warm
  orange and shows its label.
- **Name plates.** Small dark-brown bars with light text for titles and names (the panel
  title, the avatar's name). A picker's value ("Hair 2  Ponytail") sits on a light plate with a
  small square arrow button left and right of it.
- **Ornaments.** A divider line with small diamonds between sections; the corner wedges and
  nails of the frames. Nothing bigger.
- **Strip below a panel.** Secondary actions (the bag's Sort and Stack) sit in a slim strip
  just below the panel, not inside it. Gold is shown once, in the info panel.
- **Close button.** About 36 px to look at, 44 px to hit, on the panel's top-right corner.
- **Contrast.** Text is dark brown on parchment or tan, or cream on a dark plate. No light
  orange (or other pale) text on beige, also not for disabled or secondary text. Red only for
  "you cannot afford this" and missing ingredients.
- **Numbers.** The letter font's 5 and 2 looked like S and 8, so every digit uses a second
  pixel font with clear digits (Jersey 15, SIL OFL, hosted locally). Check every new number.
- **Things you cannot afford** are dimmed with the price in red; the confirm panel shows the
  same and its Buy button is greyed out.
- **Warm colours from the palette.** Parchment and tan for panels, wood browns for frames, warm
  orange for what is selected, red-brown and green as accents. No pure white, no pure black, no
  modern blue or grey UI.
- **Icons instead of words** wherever possible (hotbar, side buttons, tabs). Words in panels,
  tooltips and the More grid.
- **Pixel font everywhere**, hosted locally. No rounded modern corners, no default browser
  buttons or inputs. Inputs (chat, price) use the same inset look.
- **Motion.** Panels open with a short pop (scale 0.95 to 1, about 120 ms). Nothing moves when
  the device asks for reduced motion.
- **Speech bubbles:** (step 9d: customers talk in the same bubbles; a reaction line shows the
  face icon before the words) light cream fill, 1 px dark outline, a small tail pointing at the
  speaker, pixel font. Short, and they fade after a few seconds.
- **Sizes:** every touch target is at least 44 px. Overall the UI is smaller, denser and
  crisper than before the polish step.

## 4. Interaction patterns

- **Two modes: play and build.** Play mode is the default: a tap on the floor, a rug or any
  item that is not sittable walks there (the item is ignored), and a tap on a sittable item
  walks there and sits. There is no item menu in play mode. Build mode is switched on with the
  Build button (hammer) or the B key on desktop, and automatically when placing starts from the
  hotbar or the bag. In build mode taps never walk; a tap or long press on an item opens its
  menu. While build mode is on, the Build button is highlighted and a thin warm border runs
  around the screen edge, so the mode is always clear. Tapping Build again, or Escape, returns
  to play mode and closes any menu.

- **The build grid and floor paint (BG1).** While a furniture ghost is out or the paint bar is
  open, a faint cream grid (alpha 0.22) shows the cells on the floor, under the items; the ghost
  snaps to cells (wall items keep their free 4 px steps). Settings has "Build grid: on/off", and
  the paint bar has a # button for the same setting. Painting: Room panel -> Floor -> "Paint
  cells" closes the panel and opens the paint bar at the hotbar's place (the hotbar hides): the
  unlocked floors as swatches (the room's own floor erases paint), a # toggle and Done (Escape
  also ends it). One finger: a tap paints that cell, a drag paints a rectangle (green preview);
  two fingers pan and zoom.

- **Hotbar + Bag (inventory).** The hotbar shows a few chosen items. The Bag button opens the
  full inventory panel, laid out like this (polish):

  ```
     [tab Furniture][tab]                 <- icon tabs on the top edge; the open one shows its name
  +-------------------------------------+
  | [[1][2][3][4][5][6]]  hotbar section |
  |  ------------ <> -----------------   <- divider with diamonds
  | [[ ][ ][ ][ ][ ][ ][ ][ ][ ]]        |
  | [[ ][ ][ ][ ][ ][ ][ ][ ][ ]]  grid section
  +-------------------------------------+
                      [Sort][Stack]       <- slim strip below the panel
  ```

  - The hotbar is repeated as the top section of the panel, a dark wooden bar with a small
    diamond at each end, so items move between hotbar and
    bag by dragging (or tap one, then tap the target slot on a phone).
  - Every item is an icon with a count in the bottom-right corner. The grid shows the filled
    rows plus one empty row, not all 36 slots, so the panel stays small.
  - No gold in the bag: the info panel already shows it.
  - Sort and Stack (merge equal items) sit in the strip below the panel.
  - The panel covers only part of the screen; the room stays visible around it. On a phone it
    is a bottom sheet with 6 columns and the same parts.
  - Tap a furniture item to start placing it (the panel closes). Materials cannot be placed.
- **Catalog (polish).** A grid of item cards (2 columns on a phone, 3 on a wide screen): a big
  icon, the name and the price. A tap on a card opens "Buy this?", which has the details. No
  repeated "Hotel or shop" line: a small tag shows only when the item cannot go in the room
  the player is in. Seeds are the same cards; Buy 1 and Buy 5 are in the confirm panel.
  The Packs tab (BG8) has one wide card per pack (picture, gem price, every possible item as a rank-coloured chip with the odds in percent, an Open button that greys with "Need N more gems") and a "Your spares" card; the confirm panel there is priced in gems (BuyQuestion.currency).
- **Kitchen (step K1).** Tap a stove in play mode: the avatar walks next to it, then a ready batch is collected (popup + toast
  "3 x Roasted turnip are in your bag.") or the Stove panel opens (panelShell, title "Stove", a close x). Empty stove: a "Dishes
  in this batch" row with - and + (1 to 4, the number on the Cook buttons follows it, capped by the crops in the bag) and one
  card per recipe (icon, name, what it does and "Ready in 20 s.", the crops with have/need, short ones red, a Cook button greyed
  out without crops). Cooking: "3 x Roasted turnip", a progress bar and "Cooking: ready in 20 s. It cooks while the game is
  closed too." (counts down every second). Ready: "Ready!" and a Collect button. The farm has no cooking pot and its Map card
  never mentions cooking. The lunch box says "Cook on a stove in your tavern."
- **Brewing panel (step 9t C).** Tap a brewing barrel in play mode: the avatar walks next to it (BARREL_REACH_PX), then a ready brew is
  collected (popup + toast "6 x Root ale are in your bag. Put them on the menu at the bar.") or the Brewing barrel panel opens
  (panelShell, title "Brewing barrel", a close x). Empty: one card per recipe in drinks.json (icon, rank-coloured name with what you own,
  "6 mugs, 10 min. One mug is worth 9 gold.", the crops as "Turnip 1/2" with missing ones grey and struck through, a Brew button greyed
  out without crops). Brewing: "6 mugs of Root ale", a progress bar and "Brewing: ready in 4 min. It brews while the game is closed too."
  (counts down every second). Ready: "Ready!" and Collect. One brew per barrel; a second barrel brews at the same time.
- **Menu panel (step 9t C).** Tap the bar (the counter) in play mode with no guest or coins on it (the avatar also walks behind the bar, as
  before): the Bar panel with two icon tabs on its edge, Serve and Menu. It opens on Serve when an order waits, else on Menu.
  Serve: one row per open order (item icon and name, "Waiting at a table." / "Waiting a long time!", a Serve button; "On the way" when queued);
  none: a short explanation. Menu: a row for every drink and dish you own or have set: icon, name with stock, "Worth n gold." (or "Out of
  stock: it is off the menu until you have more."), a price stepper (- / price / +, 44 px buttons, 10% of the baseValue per tap, 1 to 3 x),
  the price hint (one of the four faces and a line: very cheap, fair, a bit high, too high), "Guests paid: 9, 9, 10" and an On/Off switch
  (dishes start Off, drinks On). Off or out of stock rows are dimmed. An empty menu shows how to fill it: brew a drink, cook a dish.
- **Taps panel and the register (step T1).** The bar carries two small pieces drawn from boxes: the REGISTER (gold box with a grey till) and the TAP STAND (grey stand with
  two spouts over the bar). A tap on the register opens the Bar panel exactly like a tap on the bar (and the avatar walks behind it); collected coins fly from the table into the
  register (up to three small coins), then the gold counts up as before. A tap on the tap stand opens the **Taps panel** (panelShell, title "Taps", a close x): a short hint ("Load a tap
  with a brewed drink: guests can only order a drink that is on a tap."), then one card per tap ("Tap 1: Root ale", an orange level bar, "7 of 12 mugs left." or "Tap is empty. A guest who
  wants this drink waits until you load it."). Controls on a card: chips to choose the drink (an empty tap lists every brewed drink in the bag with its count), a - / "5 mugs" / + stepper,
  Load, Fill (as many as fit), and Unload 1 / Unload all (only with mugs on the tap). A tap that holds a drink loads only that drink. The Menu tab of the Bar panel starts with the tap levels
  ("Root ale 7/12 | ...", or the same hint when nothing is loaded) and a Taps button; a drink row reads "Root ale (7 on tap)" and "Not on a tap: load it to serve it." Pour: the avatar stands behind the
  bar level with the stand, a mug fills under a thin stream for 0.8 s (a hiss, then a clink when the full mug is lifted); empty tap: the toast "Tap is empty: Root ale is not on a tap. The order waits."
  (taps text in ui/tapsPanel.ts). The **kitchen zone** is a faint orange tint under the build grid (it shows when the grid does: while placing or painting); the Room panel of the tavern says
  "Kitchen 3 x 3 cells (staff only)" and explains the prep table bonus. The Stove panel shows "Dishes in this batch 4 + 2" and a line about prep tables; a running batch shows "6 x Roasted turnip".
- **List panels (polish).** Workshop, Cooking, the shelf panel and the Map use the Map's card as
  the model: an icon, a title, one short line, and one action on the right.
- **Placing furniture** (our own pattern, built in step 4b): the item appears as a ghost,
  green if it fits and red if not. Building is fast (owner's decision after step 9e): tap a
  spot and the item lands there, or drag the ghost and let go. A small bar above a new item
  still has ✓ Place, ↻ Rotate and ✗ Cancel. A placed item is moved by dragging it (letting go
  puts it down; it goes back when it does not fit), or by tapping it and then tapping where it
  should go. There is no Move button and no ✓ for moving. Placed furniture comes out of the inventory; Pick up
  puts it back.
- **Item info, Habbo style (build mode):** tap a placed item and a small menu appears next to
  it (Rotate, Pick up), with a small card showing the item's name. Later the card can also show its value or rarity. The item is selected now: a tap on a free spot moves it there, a tap on the item again lets it go.
- **Panels** (Bag, Catalog, Workshop, Settings and the rest) open as one panel at a time in the
  same frame style, with a close button (✗) on the top-right corner. Opening one closes the
  other. Where they sit: section 2.
- **Reading pace for every text** (after step 7b): toasts, messages and chat bubbles stay on
  screen for at least 4 s plus 0.35 s per word (TEXT_MIN_MS, TEXT_MS_PER_WORD, shared readingMs)
  and then fade out slowly (TEXT_FADE_MS). A tap on a toast hides it. Important first-run hints
  never time out: they stay until the player taps them, with a small "tap to continue ▸" arrow.
- **Character creation** (after step 7b): the avatar preview is always in view while choosing.
  Phone: fixed at the top, about 35% of the screen height, turning slowly and updating the moment
  a choice is tapped. Under it one compact panel: the name, tabs Body (skin), Hair (style +
  colour), Top (style + colour), Bottoms (style + colour), Shoes, only one tab open at a time,
  and a Done button always visible at the bottom. Desktop: the same, with the preview on the
  left and the panel on the right. The Avatar panel uses the same tabs. Polish: the tabs are
  icon tabs on the panel's edge, a style picker is a name plate between two small arrow
  buttons, and the avatar's name sits on a name plate.
- **Feedback for every action:** a small sound later, and now at least a visual: a pop when
  something is placed, a shake when something is refused, a floating "+12 gold" for a sale.

## 5. The world's look (for art and placeholders)

From the Travellers Rest reference screenshots the owner liked:
- Rooms feel full and lived-in: many small props (candles, bottles, books, plants, banners),
  rugs under tables, things on the walls.
- Floors have a clear but quiet pattern (planks, checkered stone) that never fights with
  the furniture.
- The back wall is tall and shows things hung on it (shelves, banners, windows, a clock).
  Our wall band is 64 px; wall items (step 7) should make that space feel used.
- Warm light: candles and lamps feel like the light source.
- Characters read clearly against the floor: a darker outline and a small shadow under the
  feet.

## 6. What to avoid

- Text-heavy buttons spread over the screen.
- Lists of every item type (that was a temporary debug tool).
- Panels that stay open and cover the room.
- Mixing styles (a modern rounded button next to a pixel frame).
- Copying another game's sprites, frames, icons or exact layout.

## Declutter rule (18 Nov)
Side column on every size: Catalog, Build, Dungeon, Worlds, More (owner 19 Nov: Worlds is always visible, never in More; sideButtons.ts COLUMN_LABELS); all else in the More grid (extras with data-more-label). The OPEN/CLOSED sign hangs from the top screen edge on a rope (declutter.css section 6, .top-left::before runs up behind the info panel); the board sits under the info panel on desktop and phone. Info panel: gold, gems, 3 px xp bar. The hotbar is never hidden or faded. See docs/PLAN-UI-DECLUTTER.md.

## Close button (19 Nov)
One close style for every panel: the round dark-disc X art (ui/close.css), 45 px hit box, no text glyph. Keep titles clear of the top-right 40 px.

## Tutorial card and Packs (19 Nov)
First-steps card, hint chip and guide pointer are styled in client/src/ui/guideCard.css (loaded after declutter.css): dark chip with a stepped 2 px frame (the 24 px PixelLab 9-slice is too heavy for a one-line chip), quest icon, text, tiny progress dots, step count (hidden on phone), 44 px Skip. Pointer ring and arrow are inline crispEdges SVG (guidePointer.ts), no glow. Packs: first button of the More grid (data-more-label Packs, gem badge) and a gem-badged Packs tab; the button fires window event 'catalog-tab' (detail 'packs') after opening the Catalog. Pack card order: head (icon, name, gem price), full-width Buy, contents with rank odds. packsCards.css.

## GUIDE HIGHLIGHT RULE (owner 9 Dec, wins over the R16 corner brackets above)
- The control the guide means calls attention ITSELF: a soft breathing gold glow that follows its OWN shape (filter: drop-shadow traces the disc, pill, pin or card; 1.6 s, a 5% swell, the wide hotbar only glows). Never a square frame, corner brackets, box-shadow box, extra ring or arrow laid over a control. One file: client/src/ui/guideGlow.css (.g2-hl, .g2-glow, .guide-self); guarded by client/src/ui/guideGlow.test.ts.
- ONE signal at a time: a glowing control gets no arrow, bounce or pulsing dot next to it (the guide disc's ready rim is steady). World targets in 3D: a breathing round floor ring or breathing box, no arrow above; a target off screen: the edge arrow alone. The first-guest order card glows, no arrow over it.
- Stuck (#ui.g2-stuck): the same glow, wider and faster. Reduced motion: a steady soft glow, nothing moves.

## 3D HUD (30 Nov, docs/PLAN-3D-UI.md; three.html only, the 2D layout above stays for 2D)
- The room fills the screen; the HUD is a thin rim, no strips, no frames. Fixed camera angle: nothing to turn, no turn buttons.
- TOP BAR: left the player chip (your own 3D head in a round dark disc with a green xp ring, then "Lv N"; tap = Avatar). Right: the OPEN / SHUT sign (tavern only), the gem pill (gem icon + number; tap = Catalog), a gold pill only while there is gold, the Menu disc. All 44 px or more.
- Under the top bar: the first-steps guide as ONE compact line + x/N (tap expands). Panels start under the top bar (and under the guide line) and end above the hotbar.
- ONE MENU (Menu button or M): a centred popup with a 3 x 3 grid of big labelled tiles (Quests, Skills, Book, Packs, Workshop, Avatar, Worlds, First steps, Settings); Settings is a page inside it (Day / Night, Pixel look, Sound, sliders). A red dot on a tile shows on the Menu button. Tap outside, X or Escape closes it.
- CORNER STACK bottom-right: Worlds, Catalog, Build as 52 px dark discs with one bold icon each, no word under them (tooltip / aria-label names them; the guide points at them). Phone: above the hotbar; wide screen: in the corner.
- Hotbar + Bag bottom centre (unchanged). Orders strip bottom-left on a phone (ends left of the stack), bottom centre on a wide screen. Toasts: under the top bar on a wide screen, above the hotbar left of the stack on a phone.
- Runs (crypt, mine): hp bar where the player chip is, floor / depth next to it; Potion, Food, Leave / Rope up / Abandon as corner discs bottom-right; the run bag pill and the run money stay bottom centre.
- Icons: one place, three/core/hudIcons.ts (role -> icon name); a PNG of that name in client/src/assets/ui/icons/ wins. 32 px on the disc, whole pixels.

## Tile hub (4 Dec, UI-HUB; first user: the 3D Catalog)
For any list that keeps growing (catalog, stalls, event goods, menus): open on a HUB of picture tiles instead of a tab row.
- PARTS (client/src/ui/tileHub.ts, look in ui/hubTiles.css; no rules inside): `hubGrid()` + `hubTile({ name, sub, pictures, tint, accent?, isNew?, corner?, onPick })`, `hubCrumbs(steps, back)`, `hubInfoBar()`, `fitHubColumns(body, hubColumns)`. Put `.tile-hub` in the panel body and the bar in the panel strip (`.panel-strip.hub-strip`).
- TILES: 2 per row under 440 px of body, 3 from 440, 4 from 640 (shared hubColumns). A tile = a tinted picture card (80 px; 1 big + up to 2 small EXISTING item icons, 32 px art at 1x / 2x only; pack covers and floor swatches have their own shapes), the NAME as an ink pill on the card's lower edge, one small line under it (count '7 things', or a price pill). Tint = `.hub-tint-<key>` (one Endesga wash per category; no glow, no sunburst, no shadow oval: D6).
- ONE ACCENT TILE per page: candle frame, spans the row, picture left and words right (featured set or the season's stall). Never a real-money tile.
- NEW RIBBON: a diagonal corner ribbon from data (`since` day, shared hubIsNew: HUB_NEW_DAYS, gone once the player opened the tile). A marker of what was added; never a countdown, never 'limited'.
- CORNER BUTTON: a 28 px disc (44 px hit) laid over the tile's corner as a SIBLING button (never a button inside a button). Packs use '?' = what is inside and the odds, before any buying.
- SUB-PAGE: a sticky row with the Back chip (40 px pill, 44 hit) and the path ('Catalog > Furniture > Seats'; earlier steps are buttons), then sub-tiles or the item cards.
- INFO BAR at the panel's foot: a tap on a thing only PICKS it (candle ring); the bar shows its picture, name in rank colour, ONE line, price pill, 'You have N (M placed)' / 'Need N more', with Back and the ONE primary action (Buy) beside it (under the words on a phone, beside them from 520 px). Buy still opens confirmBuy. With nothing picked the bar names where you are and has no buttons.
- KEYS: Escape = one step back (picked thing, then one level; at the first page the panel closes). The last open category is kept per session (sessionStorage). Reduced motion = no slide.
- DATA: the tree is data (shared/data/shopHub.json), built by a pure module (shared/src/shopHub.ts): every thing in exactly one leaf (first match in tree order, an automatic 'More' tile catches the rest), empty tiles hide, counts per tile.
- Class names: `hub-*` / `tile-hub` (a class string with the word "shop" and a space fails texts.test).
## The buying card (22 Dec, R21-GT-3)
- ONE ORDER everywhere: picture, name (rank colour), rank + kind + bound or tradeable, what it is, where it goes, price, what you have, button. A new thing to buy passes `facts` (ui/buyFacts.ts: kindLine, haveText) and `cls: 'buy-sheet'` to confirmBuy; another price than money = `otherPrice`.
- TILES keep the short form in the same places: picture, name, price, 'Have N (M placed)', button. What you have is never a badge over the picture.
- WHAT YOU HAVE = bag + your rooms (GameAPI.getPlacedCounts); blocks laid on Your land are not counted.
## World marker family (4 Dec, owner: "rommelig, te groot of lelijk"; three.html; rules core/worldMarks.ts, look core/worldMarks.css)
Everything that floats over a thing in the 3D world is ONE family. Picture: docs/art-sheets/markers-4dec-family-sheet.png.
- ONE mark per thing, the highest tier wins: guide > ready > busy > info. The guide mark REPLACES a station's mark; nothing is ever stacked.
- Looks (CSS px, fixed at every zoom): BUSY = 20 px thin ring (3 px stroke) that fills clockwise from the top, an ink rim and a dim track, the middle stays open, 50% faded when the avatar is over 5 cells away. READY = 20 px gold disc with an ink tick. LOW = 10 px filled amber dot; EMPTY = 10 px HOLLOW amber dot + '0'. ORDER = 22 px cream disc with the 16 px item icon; the tray holds it = gold rim inside + a small corner tick. GUIDE = 20 x 24 px gold pin.
- Show only what is useful: an idle station and a fine tap show NOTHING. A count shows only when it is <= 2, empty, or the avatar stands at the piece (within 2 cells, or pours there).
- Colours (Endesga): ink #181425 outline 1.5 px on every mark, busy and plain cream #ead4aa, ready and guide gold #feae34, low and empty amber #f77622. No dark filled plate, no glow, no card. Colour is never the only cue: fill amount, tick, hollow or filled, a digit, the pin shape.
- Motion: ready = ONE pulse of 520 ms, then still; guide = a slow 3 px bob; everything else is still. Reduced motion = nothing moves.
- Touch: the visible mark is small, its touch box is an invisible 44 px square (tap forgiveness: a tap in it counts as a tap on the thing). The layer itself takes no pointer events.
- Never under the HUD: a mark that would overlap the top bar, the corner stack or the compass moves at most 22 px out of the way, else it is not drawn. Hidden under an open panel, the bag and chat drawers, and outside the tavern rooms.
- A new floating mark anywhere (realm, lake, town) uses these tokens (MARK in core/worldMarks.ts) and looks; do not add a new shape or a card.
