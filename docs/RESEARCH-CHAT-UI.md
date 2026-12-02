# RESEARCH: A SMOOTH CHAT THAT SLIDES OUT FROM THE TOP CENTRE (1 Dec 2026)

Owner ask (1 Dec): "A smooth CHAT that you can slide out like in Growtopia: small, at the very top in the middle, expanding smoothly." Follow-up: the top centre belongs to the chat; the OPEN/SHUT sign, gem pill, Menu and night chip move to the sides.
Patterns only; our names, art, code. Facts are marked [S] (a source URL was read in this session) or [G] (guess / memory / design judgement). Web search for game-UI detail was thin: most mobile chat UIs are not documented in text, so many per-game lines are [G] and should be checked by looking at the live games (owner has them on the phone). Roblox DevForum and Mojang bug pages were reachable through search snippets only; devforum.roblox.com could not be fetched (not in the session's allowed hosts).

## 1. WHAT WE HAVE TODAY (code, [S] = read in the repo)
- `client/src/three/core/chatBus.ts`: one stream of `ChatLine { kind: say | emote | guest | system | rare, who?, text }`, log kept to 100 lines, typed text goes through the O3 filter (`shared/src/net/chatFilter.ts`: 120 chars, no links / e-mail / phones / @handles, EN+NL block list) and an outbox (local: bubble over your avatar; later the lobby socket). [S]
- `client/src/three/core/chatDrawer3d.ts` + `chatDrawer3d.css` + `drawer3d.ts` (2.19, owner 1 Dec "the chat you slide DOWN"): a one-line PEEK sits UNDER the top bar at the LEFT (`top: max(--hud3d-top-h + 2px, --ft-bottom + 2px)`, left 8 px, width min(480, 100vw - 16)); it shows a chat tab (icon + chevron) and the latest line, which fades after max(4 s, readingMs). Drag the peek down, tap it or press Enter: a Lantern Dark sheet (height `chatSpan(h)` = 40 % of the screen, 120..360 px) slides down with the log (line colours: say cream, emote slate italic, guest peach, system gold, rare pink), an input (44 px, 16 px font, `enterkeyhint=send`), Send, and a phrase-wheel button. Not modal. Escape, drag up or the tab closes. z-index 10 (above the speech bubble 9, under the emote wheel 30). [S]
- Gaps vs the owner's ask: the peek is under the bar and left-aligned, not top-centre; no unread count or dot; no tabs; no keyboard handling beyond the browser default (the sheet is top-anchored so it is mostly safe, but the 40 % height ignores a shrunken visual viewport in landscape); the peek hides when empty, so a new player does not know the chat exists; no report / mute entry on a line; no rule that it closes when a game panel opens (only `canOpen()`); `FREE_TOP = 104` in `core/freeArea.ts` assumes the top bar plus the guide line. [S]
- Phone screenshots `docs/art-sheets/ref/phone-1dec/*.jpg` (read: 3-red-arrow-right-column.jpg): the top row is player chip + "Lv 2", then OPEN sign, a can pill, gem pill, Menu (red dot); the first-steps chip hangs under the chip; a small speech-bubble button with a chevron sits mid-left over the floor (the older chat button). The top row is already crowded at 360 wide, which is why the owner wants the centre for chat and the rest at the edges. [S]

## 2. PER-GAME FACTS
Honest status: only a few lines below are confirmed from a text source. The rest is memory of the apps ([G]).

**Growtopia (mobile)**
- Chat is a text log in a corner of the screen; the option list (Menu > Options) has a chat filter that censors bad language, a switch that hides Broadcasts from chat and one that shows only friends' chat. [S] https://growtopia.fandom.com/wiki/Menu
- A chat button toggles the log; the latest lines show as translucent text in the corner and fade; opening shows more history over the world. Small bubble icon beside the hotbar. [G] No text source found for the exact gesture; the owner describes it as "slides out, small at the very top".
- Message styling: names in colour, system/broadcast lines in a different colour, a speech bubble over the head for the last line. [G]
- Complaints: spam of "selling / buying" broadcasts filling the log, scammers; the log covers the world when open. [G]

**Pixel Worlds**: PC keys I = inventory, O = chat. [S] (cited in docs/RESEARCH-DEEP-UI.md: https://www.magicgameworld.com/?p=98195). Mobile: a chat button; world chat and global chat as channels; chat overlay over the world. [G] (search found nothing on Pixel Worlds mobile chat.)

**Habbo**: one chat line at the bottom; type and press Enter; bubbles float over avatars and push older ones up; since V22 (May 2008) private chat became tabbed instant messaging (the Console). Speech-bubble outline colour follows the avatar's shirt colour. [S] https://help.origins.habbo.com/hc/en-us/articles/19491057022621-How-do-I-chat , https://habbo.fandom.com/wiki/Habbo_Console , https://habborator.org/tips/index.html . Filter replaces bad words, number strings and links; report and ignore exist; the 2012 chat shutdown after the Channel 4 report [S] docs/RESEARCH-HABBO.md.

**Cubic Castles**: bubbles over heads plus a log; a chat box at the bottom-left. [G]

**Roblox mobile**: the chat window is top-left with a chat bubble icon (opens/closes); the window fades its background after a few seconds of inactivity and comes back on tap; an unread/notification indicator appears next to the chat icon; bubble chat floats over heads. [S via search snippets] https://devforum.roblox.com/t/on-mobile-indicator-bubble-for-chat-messages-is-broken/2668265 , https://devforum.roblox.com/t/text-chat-appears-invisible-after-the-chat-box-fades-out-and-the-chat-box-is-tapped-back-into-on-mobile/3310252 , https://devforum.roblox.com/t/chat-on-mobile-is-too-tall-and-prevents-users-from-speaking/1840260 , https://devforum.roblox.com/t/mobile-chat-window-is-tiny/1878983 . Complaints seen in titles: window too tall and prevents moving/speaking; window tiny; indicator missing or stuck; the chat box cut off; text invisible after fade-out and re-tap. Lessons: the collapsed state needs ONE reliable unread indicator, and a fade must never leave the box in an invisible-but-focused state.

**Minecraft Pocket / Bedrock**: a chat button at the top of the screen opens the chat screen with the keyboard; recent lines show faded at the left while playing. Bug reports about the keyboard: it covers the text line on iOS (MCPE-23179), the chat box vanishes when the keyboard is open in some order (MCPE-27152), the chat flickers with the keyboard up on a tablet (MCPE-20297), getting hit while typing leaves the keyboard with no box (MCPE-4531). [S via snippets] https://bugs.mojang.com/browse/MCPE-23179 , https://bugs.mojang.com/browse/MCPE-27152 , https://bugs.mojang.com/browse/MCPE-20297 , https://bugs.mojang.com/browse/MCPE-4531 . Lesson: the input must be placed from the visual viewport, and gameplay events must not tear down a typing session.

**Among Us (mobile)**: a chat button in the top-right corner opens the chat window; a small red dot appears on the icon when someone sends a message; living players chat only in the lobby and meetings. [S] https://breezewiki.discard.no/among-us/wiki/Chat (a wiki mirror; an App Store review mentions the window partly off-screen in meetings, also in the search). Lesson: red dot on a corner icon is the proven unread pattern; chat is allowed only when it is useful (our rule: no chat opening over a run).

**Fortnite**: a compact text chat window reachable from the party menu; party chat vs game (island) chat; settings Friends only / Off for text. [S] https://www.epicgames.com/help/c-34254770/c-5719350646299/a16697235/ , https://www.fortnite.com/news/introducing-a-new-text-chat-experience-in-fortnite . Lesson: channels are few; a mute-all setting must exist.

**Genshin Impact / MMO mobile**: co-op chat opens from a chat button on the top bar, with a history; in co-op the history is deleted when the group disbands. [S via snippet] https://gamestegy.com/post/genshin-impact/692/how-to-delete-chatting-history-in-ga ; players complain the censor hits too many words [S] https://www.pcinvasion.com/?p=397272 . MMO mobile usually keeps a 1-2 line ticker at one side with tabs (World, Guild, Party, System) when expanded. [G]

**Keyboard facts (web)**: Chrome on Android defaults to `interactive-widget=resizes-visual` (only the visual viewport shrinks); `resizes-content` also shrinks the layout viewport and viewport units; Safari keeps the layout viewport and scrolls it so the focused field stays visible; browsers are not interoperable; use the VisualViewport `resize`/`scroll` events and `offsetTop` / `height` to place fixed UI; Chromium's VirtualKeyboard API exposes `keyboard-inset-*` env vars. [S] https://developer.chrome.com/blog/viewport-resize-behavior , https://developer.mozilla.org/en-US/docs/Web/API/VirtualKeyboard_API

## 3. THE 10 PATTERNS FOR A SMOOTH COLLAPSIBLE CHAT
1. COLLAPSED = ONE LINE: an icon plus the latest message, ellipsized, 32-40 px tall, translucent; it never needs a frame the size of a window. (Growtopia / Roblox / Minecraft recent-lines pattern.)
2. UNREAD = ONE RED DOT or a small count on the collapsed bar (Among Us dot, Roblox indicator); cleared the moment the sheet is fully open, never by a timer.
3. THE LATEST LINE FADES, THE BAR STAYS: the text dims after its reading time, the bar (icon + dot) is permanent so the chat is discoverable.
4. ONE OPEN GESTURE WITH THREE EQUIVALENTS: tap the bar, drag the handle down, press Enter on PC. Dragging follows the finger 1:1 and settles by velocity / half-way.
5. ANIMATE ONE THING: translate / height with a spring or ease-out of 160-240 ms (open 220, close 180; Material uses about 200-250 ms for sheets [G]); no width morph over neighbouring buttons; honour `prefers-reduced-motion` (instant).
6. THE BAR IS THE HANDLE: it does not move or resize when the sheet opens; the sheet unrolls from under it. The row of chips beside it stays visible and never collides.
7. NOT MODAL, SMALL: 35-40 % of the height on portrait phones (never above 50 %); the world stays playable and visible; the sheet closes itself when anything else needs the screen.
8. INPUT NEVER UNDER THE KEYBOARD: place by the visual viewport; a top-anchored sheet is naturally safe, shrink the log first and the input last; 16 px input font (no iOS zoom), Send on Enter, `enterkeyhint=send`.
9. LINE TYPES BY COLOUR, NOT BY BOXES: names in a muted tone, say = cream, system = gold, guest = peach, emote = italic slate; bubbles over heads for the nearby line (Habbo / Growtopia); the log is for history.
10. SAFETY IS ON EVERY LINE: filter before send, a long-press (or a small menu) on a line gives Report / Mute, a "Mute chat" switch exists in Settings, rate limit shown as a calm hint, never a red wall.

## 4. PITFALLS (from the complaints above)
- Chat window too tall or covering the controls on a phone (Roblox). Cap the height and keep the thumb zones free.
- Fade leaves an invisible but tappable box (Roblox). Fading changes opacity of the text only; `pointer-events` follow the real state.
- Keyboard covers the input, or an event while typing tears the box down (Minecraft). Never close the chat on a game event; use the visual viewport.
- Unread dot sticks or never shows (Roblox). One source of truth: `unread = lines posted while closed`, reset on open.
- Spam from broadcasts (Growtopia). We have no broadcasts; system lines are throttled and only 'good' events post.
- Over-blocking filter annoys players (Genshin). We already have an allowlist for Scunthorpe words (O3).
- Chat on top of an open panel hides the panel's own buttons. Z-order rule in section 6.
- Landscape phone: the keyboard fills the screen; a 40 %-tall sheet leaves no log. Use input-only mode.
- Safe areas: a notch or camera cut-out at the top; use `env(safe-area-inset-*)` on every edge.

## 5. WHAT IT SHOULD BECOME
Today: a left-aligned peek under the top bar. Target: the top-centre chat BAR inside the top row (between the player chip and the gem pill), a sheet that unrolls under it, an unread dot, one tab row inside the sheet, and the other top-row parts moved to the edges (section 7). The chat bus, filter and drawer logic stay; the DOM position, the keyboard rule, unread, tabs and the close-on-panel rule are new.

## 6. POCKETBARREL CHAT SPEC
Rules that stay (CLAUDE.md 11 and 13): chat is PUBLIC IN THE ROOM only, no private messages, 120 characters, 10 messages per second server-side, word filter (O3), report, per-player mute, 13+. Until the lobby exists every line is local (own say, emotes, guest talk, good system toasts).

**6.1 Collapsed bar** (`.ch3d-bar`, in the top row)
- Height 36 px visible, hit box 44 px (padding), radius full, background ink at 0.78 with a 1 px slate line (the same disc style as the other HUD pills), Lantern Dark.
- Content: a 22 px chat icon, the latest line (name in muted tone, text cream, 1 line, ellipsis), unread dot 10 px red (count up to 9, then "9+") at the right end. Empty chat shows the placeholder "Say something" in slate (so it is always found).
- Position: top row, y = 4 px + safe-top. It sits in the GAP between the left cluster (player chip 48 px + 6) and the right cluster (gems pill + Menu): left = 8 + 48 + 6 = 62 px, right = 100vw - (8 + 48 + 6 + gemsW + 6). With gemsW 72 px: 360 px wide: x 62 to 218 (156 px, centre 140, 40 px left of true centre); 412 px wide: x 62 to 272 (210 px). At >= 600 px wide or landscape the bar is truly centred, width min(320, gap). Minimum width 132 px: below that the text part drops and only icon + dot + a 6-char ellipsis show. Safe areas: `top: calc(4px + env(safe-area-inset-top))`, left/right cluster offsets add `env(safe-area-inset-left/right)`.
- The line fades to 45 % after max(4 s, readingMs); the bar itself stays.
- Hold-to-walk and world taps never start on the bar (it is a UI element with `pointer-events: auto`, 44 px).

**6.2 Open gesture and animation**
- Open: tap the bar, tap the chevron, drag down from the bar (handle follows the finger 1:1, travels `span`, settles open if past 35 % or velocity down > 0.4 px/ms), or Enter on PC (also focuses the input). Close: drag up, tap the bar, Escape, or tap the world outside the sheet (only a tap that would have walked: it closes and does not walk).
- Animation: the sheet translateY from -span to 0 plus opacity 0 to 1, 220 ms `cubic-bezier(0.2, 0.8, 0.2, 1)` on open, 180 ms on close; follows the finger while dragging (no transition). The bar border turns gold while open; the chevron rotates 180 degrees. Reduced motion: no transition. Do not animate `height` (layout); use transform on a clipped wrapper, as `chatDrawer3d.css` does now.

**6.3 Open panel**
- Sheet width: portrait phone = 100vw - 8 - 60 (leaves the right EDGE strip free for the hanging sign, section 7) = 292 px at 360; >= 600 px: 420 px; always left = 8. Height `chatSpan(h)` = 40 % of the visual viewport (120..360 px); landscape phone: max 55 % of the height but never more than visualViewport.height - 56 - 8 - input.
- Top of the sheet = bottom of the bar + 2 px; it lies over the player-chip's guide chip (the guide hides while chat is open, it comes back on close).
- Content: tab row (6.6), the log (14 px, line height 1.35, newest at the bottom, auto-scroll only if the reader is within 24 px of the end, otherwise a "New lines" pill), the input row: input 44 px + Send 64 px + phrase-wheel 44 px.
- Line tap (long-press 450 ms) on a PLAYER line opens a small menu: Report, Mute (this player), Cancel. Guest and system lines have none.

**6.4 Keyboard rule**
- Keep the default `interactive-widget=resizes-visual`; do NOT use `resizes-content` (it would resize the WebGL canvas and rerun the layout, with a visible jump).
- A `visualViewport` resize / scroll listener sets `--vv-h` and `--vv-top`; the chat wrapper uses `top: calc(var(--vv-top, 0px) + 4px + safe-top)` (iOS Safari scrolls the layout viewport) and `max-height: calc(var(--vv-h, 100dvh) - 56px - 8px)`.
- The log shrinks first (min 2 lines), then it drops to INPUT-ONLY mode (log hidden, the last line shown in the bar): triggered when the visual viewport is below 300 px tall, i.e. landscape phones.
- Input font 16 px (iOS no zoom), `enterkeyhint="send"`, `autocapitalize="sentences"`, `autocomplete="off"`, no `autofocus` on touch (only an explicit tap or Enter focuses). Send keeps the keyboard open; Escape or the bar tap closes both; blur on close.
- Game events never close the chat or blur the input (Minecraft bug class). Joystick and hold-walk stay active outside the sheet; the sheet's own area never walks.

**6.5 Unread dot**
- `unread` counts lines of kind say / guest / system / rare posted while closed (emotes of the player do not count; own lines never count). Bar dot shows it. Reset on a FULL open. It also shows on the Menu tile "Chat" if any (later). The dot never blinks; a new line pulses it once (120 ms scale).

**6.6 Tabs and line types (inside the sheet)**
- Tabs: All | Room | System. Room = player say + emotes + guest talk; System = system and rare lines. Guest talk is not player chat: it is peach and also shown in All. Default All; the choice is a per-viewer convenience (localStorage in try/catch). One row of 3 tabs, 36 px, fits 292 px. When the lobby exists add "Visitors" under Room only if the owner wants (not planned).
- Line colours as today (`ch3d-say/emote/guest/system/rare`). Player names get a stable tint from the avatar's shirt colour (Habbo idea), muted 0.8 opacity. System lines have a small gold dot, no name. Guest lines: "Name: text" in peach.
- Bubbles over heads stay for the latest say / emote / guest line (they are the in-room reading; the log is history). No second bubble layer.

**6.7 Z-order and exclusivity**
- Layers (CSS z): world 0, HUD 5, speech bubbles 9, chat bar 10, chat sheet 11, game panels 20, menu 25, emote wheel 30, confirm shade 40. The bar sits with the top row; only the SHEET is lower than panels.
- The sheet must NEVER cover an open game panel: `panels.onOpen` (Menu, Catalog, Bag, Worlds, bar panel, trade) closes the chat sheet (the bar stays); `chat.open()` is refused while a panel is open (toast-less; the bar shakes 120 ms); a run / dungeon screen (`canOpen()` false) hides the bar except the unread dot is parked on the run corner. The confirm shade closes the sheet.
- The first-steps guide chip hides while the sheet is open.

**6.8 Safety**
- Typed text: `bus.send` already filters. Add the "Mute chat" switch (Settings: Chat: Everyone / Guests and system only / Off): Off hides player lines and the bar shows "Chat off". Report goes through the O4+ server when it exists; until then it stores a local note and says "Thanks, we will look" (no promise of a person reading it before moderation exists: docs/RESEARCH-HABBO.md rule 6).
- Public room only; visiting players' lines carry a "visitor" tag; muted players' lines are dropped on arrival.

## 7. TOP BAR REDESIGN (owner follow-up, 1 Dec)
Mockup sheet (code-drawn, `node art-src/style/hudMockup.mjs`): `docs/art-sheets/hud-layout-mockup.png` (4 frames: 360x640 collapsed, 360x640 chat open, 412x780, 780x412). Numbers below = the tags in the sheet.

Idea: the top row holds only what you read all the time (who you are, the money, the Menu) and the chat; everything that is a STATE of the tavern (open / shut, night clock, bell) hangs from the RIGHT EDGE as a physical sign, out of the way of the chat sheet.

```
360 x 640, chat collapsed              360 x 640, chat open
+----------------------------------+   +----------------------------------+
| (1)  [4 > chat bar ......o]  [5][6]   | (1)  [4 > chat bar ......o]  [5][6]
|  Lv                              |   | +------------------------+ [7]   |
| [3]                          [7] |   | | All  Room  System      | sign  |
|  guide                      sign |   | | Marta: two ales?       | stays |
|                              hung|   | | * Night bell rung      |       |
|                                  |   | | Guest: lovely place    |       |
|            (room)                |   | | [ Say something ][Send][:)]      |
|                              (8) |   | +------------------------+       |
|                              (8) |   |  (room, still walkable)    (8)   |
| [ 9 hotbar ........... ]     (8) |   | [ 9 hotbar ........... ]   (8)   |
+----------------------------------+   +----------------------------------+
1 player chip 48 px + xp ring, level as a 20 px badge on it (the word "Lv" and the second text are gone)
3 guide chip under the chip (hides while chat is open)    4 chat bar    5 gems pill (72 px: icon + number)
6 Menu disc 48 px    7 THE HANGING SIGN: 44 px wide, 80 px tall, flush to the right edge (left corners rounded)
8 corner column Worlds / Catalog / Build, bottom-right    9 hotbar
```
- 412 x 780: same as 360; the bar is 210 px wide (x 62 to 272). The sign sits at y 60 to 140.
- 780 x 412 landscape: the bar is TRULY centred, 300 px; gems pill 80 px; the corner column starts at 38 % height so it clears the sign (y 60 to 140) by 8 px; the open sheet is 55 % tall and 420 px wide, left = centre - 210 (it unrolls under the bar, still clear of both clusters because the clusters are in the top row, and clear of the sign because the sheet stops 60 px short of the right edge).
- WHAT MOVES: the OPEN/SHUT sign (from the top row beside the gems) to the right edge under the Menu (7); the night clock (it hung left of the sign) INTO the sign: a 26 x 14 gold readout under the OPEN board, orange in the last round; the bell: LONG-PRESS the sign (already LONG_PRESS_MS in `hud.ts`), while a night is on the sign gets a tiny bell glint; the gold pill ("rare trade money", only when > 0) becomes a 44 x 28 pill under the sign (hidden at 0); the guide chip stays under the player chip.
- WHAT IS REMOVED: the word "Lv N" beside the chip (a badge on the chip instead, tap = Avatar still); the separate night chip element; the chat peek under the bar (replaced by the bar).
- WHY IT WORKS: the top row is 3 targets wide on the left and right and one flexible bar; at 360 px the bar still gets 156 px. The sheet never overlaps a top-row target because it starts BELOW the row; the right edge strip (60 px) is reserved for the sign.
- Free area: `FREE_TOP` stays 104 for the guide line; while the sheet is open nothing in the room needs the top 40 %: the camera does not move (the free-area-aware first view only runs before the first walk).
- Sign details: tap = open / close the tavern (as now), long-press = bell, a 1 px chain pair draws it as hanging; shut = the board dims (already `filter: brightness(0.85)`); in the one-world trial and in rooms without a tavern the sign hides (`showOpenSign(false)`).

## 8. SLICES (ranked, max 8; file hints for the 3D client)
1. **CHAT BAR IN THE TOP ROW** (S): `hud.ts` gets a `.hud3d-mid` slot between `info` and `top`; `chatDrawer3d.ts` mounts the peek there (`ch3d-peek` becomes the bar), `chatDrawer3d.css` positions by the gap rule (62 px left, gems width right), placeholder "Say something", `hud3d.css` removes `--ch-top` offsets; tests in `chatBus.test.ts` unchanged, add a layout test for 360 / 412 / 780 (bar width >= 132).
2. **HANGING SIGN** (S): `hud.ts` + `hud3d.css`: move `signWrap` to a fixed right-edge element under the Menu (top = 60 px + safe-top), night clock inside it (`.hud3d-night` becomes a child under the board), gold pill below it, "Lv" word removed (badge on the chip); keep `LONG_PRESS_MS` bell; adjust `freeArea.ts` right margin.
3. **UNREAD DOT + FADE RULE** (S): `chatBus.ts` gains `unread` counter API (pure, tested), `chatDrawer3d.ts` shows the dot and count on the bar; the fade only dims text (never `pointer-events`).
4. **SHEET GESTURE + ANIMATION POLISH** (M): `drawer3d.ts` velocity settle, 220 / 180 ms curves, reduced motion, tap-outside closes without walking, handle drawn; update `drawer3d.test.ts`.
5. **KEYBOARD RULE** (M): new `core/visualViewport3d.ts` (sets `--vv-h`, `--vv-top`, pure helper `chatMaxHeight(vvH)` tested), `chatDrawer3d.css` max-height rule + input-only mode below 300 px; run on iOS Safari and Android Chrome (PC tester cannot; list in WORKERS-RESUME as a phone check).
6. **EXCLUSIVITY AND Z-ORDER** (S): `core/panels` hook: opening any panel / menu / confirm closes the sheet, `chat.open()` refused while one is open, guide chip hides while open; one helper `chatCanOpen()` in `main.ts` wiring; test with a fake panels object.
7. **TABS + LINE STYLES** (M): `chatDrawer3d.ts` tab row All / Room / System (filter by `ChatLine.kind`, per-viewer pref), name tint from the look shirt colour, "New lines" pill when scrolled up; `chatBus.test.ts` for the filters.
8. **MODERATION UI** (M, needs the lobby for real reports): long-press a player line = Report / Mute, Settings "Chat: Everyone / Guests and system only / Off", muted names dropped in `chatBus.post`; local report note until the server O4+ has a report endpoint (`server/` not touched here).

## 9. OPEN QUESTIONS FOR THE OWNER
- Is a bar 40 px left of true centre at 360 px acceptable, or should the gems pill shrink to number-only (about 56 px) so it sits closer to the middle? [recommend: accept, true centre from 412 px up]
- Should the OPEN sign hang at the RIGHT edge (recommended: thumb reach and the free left side for the guide) or the LEFT edge?
- Report before the lobby: a local note only, or hide the report entry until the server exists?

## OWNER DECISION 1 Dec (late): chat is for ONLINE PLAYERS ONLY
NPC / guest talk lines (npcLines.json) never go into the chat log or the peek line. Solo and offline: NO chat bar is shown (the top-centre stays free, no placeholder, no unread dot). Guest lines remain as speech bubbles over heads only. The chat bar, tabs (All / Room / System), moderation and the Settings switch exist only while online mode is on (the cloud client flag, docs/PLAN-ONLINE.md; the bar can be built and tested behind a dev flag with fake players). System lines (night started, level up) go to toasts, not the chat, while offline. The chatBus.ts guest/system feeds must be unhooked from the drawer when offline.

