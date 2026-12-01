# RESEARCH DEEP UI: the five games' phone/PC UI, compared with our 3D HUD (ui researcher, 1 Dec 2026)

Owner (1 Dec): "Everything about the five games can be used here." Patterns only; our names, art, rules. Does NOT repeat RESEARCH-VISUAL.md (screenshots), RESEARCH-VISUAL-GAMEPLAY.md, PLAN-3D-UI.md (clean HUD, one menu, corner stack), STYLE-GUIDE-FIVE.md, the HUD drawers note (inventory = bottom drawer, chat = top drawer, two-sided trade window) or FIXLIST "UI PASS 1 Dec".

## 0. Honesty about sources
Web fetches were BLOCKED (growtopiawiki.com, growtopia.fandom.com, treyexgaming.com, pocketgamer.com do not resolve in this session; they need to be allowed in the network settings). Five web searches returned thin results: no page described any of the five games' phone layouts in detail. So most lines below are [memory] (the researcher's own knowledge, NOT verified: treat as a lead, ask the owner who plays them). Lines with a link are from a search snippet.
- [GT search] Growtopia: the wrench starts a trade from a player's name menu; /trade also works; same world only; max 4 stacks per trade; 200 per item cap; on mobile fist and wrench share one hotbar slot (tap to flip); the top-right menu has Exit World, Hide UI, Options. ([Trading](https://growtopiawiki.com/w/Trading), [Menu](https://growtopia.fandom.com/wiki/Menu), snippets only.)
- [PW search] Pixel Worlds: the wrench is an inventory item (X on PC); main menu = switch world, settings, recipes, shop; PC keys I inventory, O chat ([controls](https://www.magicgameworld.com/?p=98195), [guide](https://grindnstrat.com/?p=5751)); Quest menu red mark, daily gems ([Treyex via VISUAL-GAMEPLAY](https://www.treyexgaming.com/pixel-worlds-beginner-guide/)).
- [Habbo search] Navigator = leftmost icon of the bottom-right tray, 5 tabs; Catalogue in sections; inventory Furni/Pets tabs with a "sellable only" filter; P2P trade was removed in the 2020 client ([navigator](https://habbox.com/guides/habbo2020/navigator), [inventory](https://habbox.com/guides/habbo2020/inventory-builders-club), [FAQ](https://habbox.com/guides/habbo2020/faqs)).
- Cubic Castles: nothing found about its UI (store listings only: trading, messaging, buy blocks/clothes/realms) ([App Store](https://apps.apple.com/app/id898651223)). Travellers Rest: nothing UI-specific found; Super Jump (in VISUAL-GAMEPLAY) says menus are hidden and prompts missing.

## 1. FINDINGS PER GAME

### 1.1 Growtopia (phone)
- HUD [memory]: the world fills the screen. Top: small gem count + player/level badge at the left, a menu button top-right. Bottom-left a virtual D-pad (left/right/jump), bottom-right the punch zone; the quick-slot row is the backpack's first slots. A chat bubble button opens a scrolling log with a text field over the bottom third; chat is also floating text above heads. Pinch zooms.
- Inventory [memory]: the backpack button opens a big grid of icons with counts on the corner; tap = pick to the quick slot, a trash/drop button asks how many with a stepper. Capacity grows by upgrade (a sink).
- Wrench/inspect [memory + search]: the wrench in hand turns a tap on a block into its edit form (door ID, sign text, lock access) and a tap on a player into a small card: name, trade, friend, report. Pattern = ONE tool that makes every tap "inspect" instead of "act".
- Trade [search + memory]: two columns (yours / theirs), up to 4 stacks, each side picks items and an amount, presses Accept; both must accept; any change resets the accepts. That reset is the anti-scam core. Scams still happen by confusing look-alike items [memory].
- Money [memory]: gems top-left; big popups for rewards. Notifications: coloured floating text over the avatar and a short banner; a daily-reset popup.
- Praised [memory]: instant tap-to-act, thumb-sized buttons. Hated [memory]: crowded small-phone screen, accidental punch/place, scams, store popups.

### 1.2 Pixel Worlds (phone)
- HUD [memory + search]: slimmer than Growtopia. Top strip: avatar badge with xp bar, gems and coins, a menu button; a right column of a few round buttons (Quests with a RED MARK, Social, chat, emotes); bottom: a hotbar of about 8 slots with an inventory button at its end that opens a bottom sheet grid with tabs (blocks, backgrounds, items, clothes). Chat is a faded log bottom-left, tap to type.
- Wrench [search]: an inventory item; opens the edit panel of a block or the player card.
- Navigation [search + memory]: a world list screen with search, popular, recent and portal codes; the main menu has recipes and shop.
- Onboarding [search]: short tutorial, then "create your world with a free lock". Praised: tidy HUD, pixel look. Hated: begging, griefing, thin tutorial [Pocket Gamer via VISUAL-GAMEPLAY].

### 1.3 Cubic Castles (phone) [memory only, unverified]
- Chunky 3D HUD: thumbstick left, jump/act right, quick-slot bar bottom-centre, a big chat button, a backpack with a tab row (blocks / items / clothes). The realm (world) menu is a list with name, owner, player count and a thumbnail plus a visit button. Build mode is a toggle that puts a block palette bar over the bottom. Trade is a two-sided window; rarity colour on slot borders. Praised: kid-readable big buttons, the realm browser. Hated: ad popups, cluttered shop.

### 1.4 Travellers Rest (PC) [search + memory]
- Hotkey menus (I inventory with tabs), a placement ghost on a grid, tooltips with name, description and value, a management panel (menu, prices, staff), a reputation bar; machines show a ready icon in the world. [Super Jump] weak tutorial and hidden menus are the main UI complaints; a stock/menu list with plain On/Off per item is liked [memory].

### 1.5 Habbo (PC) [search + memory]
- Bottom tray: navigator, catalogue, inventory, messenger/friends. Chat input is ONE line at the bottom; bubbles stack and float above heads and push older ones up. Click an avatar = a small card (wave, gift/trade, report). Catalogue = left section tree, right grid, preview and Buy. Praised: instant social (click a face, chat), room tools. Hated: windows that pile up and cover the room [memory], trade scams [Vaporlens via VISUAL-GAMEPLAY].

## 2. BEST PATTERNS
| Pattern | From | Why it works on a phone | Do we have it? |
|---|---|---|---|
| Bottom drawer: peek row = quick slots, drag up = full tabbed grid | PW, GT, CC | One surface for slot and bag; thumb stays low | Planned (drawers note); no code on this branch |
| Top chat drawer: one-line peek, pull down for log + input | owner, Habbo | Chat owns no corner; latest line always readable | Planned |
| Two-sided trade, any change clears both accepts | GT | Stops swap scams | shared/src/trade.ts merged (rules); no UI |
| Slot: count in the corner, rank colour on the border | all | Reads without text | Yes (RANK_COLORS) |
| Quantity stepper, not typing | GT | One thumb | Drop stepper exists; reuse in trade |
| Wrench = inspect; player card on tap | GT, PW | A tap gets a small card, not a panel | Partly: itemCard, no player card |
| Ready mark on a button | PW | Replaces a tutorial | Yes (dots) |
| World list: search, recent, owner, count, thumbnail | PW, CC | Fast hop; the thumbnail sells a visit | Worlds panel exists; thumbnails unchecked |
| Hide UI in the menu | GT | Clean screenshot | Not yet |
| Build palette bar replaces hotbar in build mode | CC | Mode is obvious | Build is a corner disc + panel |
| Floating text over avatars, not log panels | GT, Habbo | The room stays the screen | chatBubbles.ts exists |
| Tooltip: name, rank, one use line, value | TR | Learn by hover / long press | itemCard.ts exists, not on long press |
| Windows never pile up | Habbo (complaint) | The top Habbo gripe | One panel at a time: yes |

## 3. OUR 3D HUD TODAY (read: three/core/hud.ts 213 lines, gameMenu3d.ts 176, freeArea.ts 29)
- Top bar 48 px: player chip (head + xp ring), OPEN sign, gem pill, gold pill (only if gold), Menu. Guide line under it; FREE_TOP 104 px.
- Corner stack bottom-right: Worlds, Catalog, Build, 52 px discs, STACK_H 168, it eats the bottom-right of the free area on phones. Hotbar + Bag at the bottom, orders strip bottom-left, FREE_BOTTOM 84.
- ONE menu: 3x3 tiles 96 x 88 plus a Settings page. No drawer code yet (ui/chatPanel.ts and ui/hotbar.ts are the old panels).
- Gaps vs the five: (1) the bag is a side panel that fights the corner stack (patched by hiding the stack); (2) no player card, no wrench pattern; (3) no long-press tip in the bag; (4) the persistent rank-up toast covers panels (FIXLIST open 1); (5) Build is one more disc, no palette bar; (6) no Hide UI; (7) money is one pill with no gain feedback; (8) world list thumbnails/search not seen.

## 4. BUILD FOR POCKETBARREL (sizes: S under a day, M a few days, L a week)
EUI1 BAG DRAWER: peek = hotbar (as now); the Bag handle or a drag up = 60% sheet, tabs Blocks / Seeds / Food / Gear / Clothes, search chip; drag down or tap outside closes; replaces the bag side panel. 44 px slots, count bottom-right, rank border. Files: new three/core/bagDrawer.ts (+ css), ui/hotbar.ts, freeArea.ts. M-L.
EUI2 CHAT DRAWER: one-line peek under the top bar (fades after 6 s, hidden when empty); pull down = log + input + 8-phrase wheel. Files: new three/core/chatDrawer.ts, retire the ui/chatPanel.ts mount, FREE_TOP grows only while open. M.
EUI3 PLAYER CARD: tap a guest/visitor avatar = a small card above it (name, title, Wave, Trade, Mute, Report); no panel. Trade/Report greyed until online. Files: new ui/playerCard.ts, game/tapForgive hook. S-M.
EUI4 TRADE WINDOW UI: two columns (you / them), 4 slots each, amount stepper, Lock then Accept, any change clears both locks (rules in shared/src/trade.ts); a solo dummy partner for testing. Files: new ui/tradeWindow.ts + css. M. Moves items only with Wave 5.
EUI5 LONG-PRESS ITEM TIP: hold a slot 350 ms (PC hover) = card with name, rank, one use line, base value, where it is used. Files: ui/itemCard.ts, hotbar/bag. S.
EUI6 HIDE UI: a Menu tile; everything fades, a tap or Esc brings it back. Files: gameMenu3d.ts, hud.ts. S.
EUI7 BUILD PALETTE BAR: Build swaps the hotbar for a palette bar (recent 6, drag up = catalog); the Build disc becomes "Done". Files: build/, hud.ts corner stack, freeArea.ts. M. Owner Q1.
EUI8 TOAST LANE: one lane above the hotbar; panels and drawers end above it while an action toast shows (FIXLIST UI PASS open 1); max 2 stacked. Files: ui/toast.ts, ui/layout.ts. S, quick win.
EUI9 MONEY FEEDBACK: a +N chip flies into the gem pill where the coin fx lands; the pill pulses once. Files: hud.ts, three/fx. S.
EUI10 WORLDS LIST v2: cards with thumbnail (room postcard), owner, guests now, stars; search + Recent / Mine / Visited tabs. Files: the worlds panel, a postcard capture helper. M. Local data now, online later.
EUI11 HAND SETTING: Settings "Hand: Right / Left" mirrors the corner stack and the stick side; keep every always-on button in the lower 60%, top bar only glance info. Files: hud3d.css, stick3d.css, freeArea.ts (mirror flag). S-M. Owner Q2.
EUI12 EMPTY-STATE HINTS: every empty bag tab, empty tap and empty list says what to do in one line with the action button (the Travellers Rest hidden-menu lesson). Files: ui panels. S.

## 5. Owner questions (max 3)
1. Build mode: swap the hotbar for a palette bar (EUI7, Cubic Castles style), or keep the Build disc and panel?
2. Left-handed mirror (EUI11): a setting now, or later?
3. Please check my [memory] lines (Growtopia, Pixel Worlds, Cubic Castles phone layouts) and tell me what is wrong; or allow growtopiawiki.com, growtopia.fandom.com and treyexgaming.com in the session network so I can fetch them.
