# REVIEW: LOOK + FEEL (creative director, 4 Dec 2026)

Owner (4 Dec): "Your opinion counts too: look at the studies, the docs and the current game. Improve, change, and invent things."
SEEN FOR REAL: yes. The build of this branch (`npm run build`, vite preview) was driven headless (Chromium, swiftshader WebGL) at phone 412x915 touch, DPR 2, plus three shots at 1280x800. 38 screenshots in `docs/art-sheets/review-4dec/`, tools `e2e/tools/review-4dec-{lib,a,b,c,d}.mjs` (the preview on port 4197).
LIMITS: nothing was HEARD (headless): the sound part is from `three/audio/audioMap3d.ts`. No real phone, no frame rate. The shots are stored at 192 colours to keep the repo small: the gem looks grey-green in them, in the game it is the blue gem; judge colour on the live game. Two PC panel shots failed (clicks timed out) and were dropped. Town and tavern markers are being rebuilt by other workers: they are named here only where they touch the HUD.
Read first: memory notes (hud rules, clean-ui, vibes-fun, owner-feel-1dec, art-quality-first, town-city, markers, shop tiles, just-a-game), ART-ONE-WORLD-LOOK, UI-REFERENCE, REVIEW-WHOLE-GAME (1 Dec), STYLE-GUIDE-FIVE, the five-game studies.

## A. FIRST IMPRESSION (5 lines)

1. The tavern itself is lovely: warm wood, candle light, chunky furniture, a readable bar. On the PC shot (02b) with the fireplace in view it already looks like a game you want to play.
2. On the phone the same room is badly framed: it floats in the top half, the bottom third is a dark void, the fireplace is never in view, the first guests enter half off the left edge (02, 03).
3. The UI is three games glued together: plum "Lantern Toy" tiles (Menu, bag, hub), a pixel wood-and-iron frame (Book, Quests, Skills, Catalog, Travel, every question), and flat tan slabs (Settings, emotes, Back, Grab all, the letter). The owner's "one clean look" is not there yet, and this is the biggest single gap.
4. Everybody is a bald egg. With hair gone and almost no hats, the player and most guests read as the same unfinished doll (03, 04, 30). It is the first thing a stranger will say.
5. The serve loop works and is the right heart, but its best moment is small and quiet: a 28 px gauge under the corner buttons, and the money number just changes. The other places (lake, farm, land, mine) open on the avatar's back with the interesting thing off screen.

## B. THE 20 MOST VALUABLE IMPROVEMENTS (ranked by player-felt value / cost)

Cost S under a day, M a few days, L a week+. OWNER = needs a yes or a look. Sizes are CSS px at 412 wide. Tokens are the D7 names of ART-ONE-WORLD-LOOK (night, plum-wood, ink, cream, candle).

**1. The letter chip covers buttons, and a new player's first letter is a changelog.** Shots 33, 35, 15, 40.
- Wrong: the envelope (84 x 58, right edge, y 565) lies ON the 'Enter' button of the crypt / mine question at 412 px (my script could not tap Enter; a finger cannot either) and on the emote panel. It is tan, larger than any HUD disc, and stays the whole session. Opened, a brand-new player reads "Max and Again buttons", "tools clear a whole row at once" (retired by the owner on 3 Dec: now false) and "a whole island".
- Change: `three/game/updateLetter3d.ts/.css`: hide the chip while any panel, drawer or question is open (it is z-index 38, above them); draw it as one 44 px disc in the left column under the guide disc (night fill, candle dot), no caption pill. No update letter for a save younger than 24 h or before the guide is done; a new player gets ONE welcome letter instead (3 lines, from Mabel). Fix the stale row-clearing line in the letter data.
- Cost S. Owner: no.

**2. One panel family: retire the wood-and-iron frame.** Shots 12, 13, 14, 22, 26, 33 against 10.
- Wrong: Book, Quests, Skills, Catalog, Travel and every confirm still wear the pixel 9-slice frame that D4 retired. They are 334 px wide and left-aligned, so a 78 px strip of the world shows on the right like a layout bug; the tabs hang above the frame; the close button is a red pixel ball, the Menu's is the same but on a flat panel.
- Change: `ui/panelArt.css` (the `:is(.panel-frame, .confirm-panel, ...)` border-image rules) -> the Menu's body: night fill, r12, 3 px plum-wood rim, 1 px lit top edge, 2 px ink drop. Width 396, centred (8 px side margin), header 48 with the close disc inside, tabs one row INSIDE under the header. Confirm: title = the thing's name ("The crypt"), not "Enter this?"; price as the HUD gem pill; buttons h44 pills, primary candle.
- Cost M (ART-ONE-WORLD-LOOK U3). OWNER: before / after sheet (D4 asks for it).

**3. Tan is still a button colour.** Shots 11, 15, 07, 21.
- Wrong: D7 bans tan as a button or tile fill. Settings is ten tan slabs with dark pixel text (the least readable screen in the game), the emote wheel is tan squares with a tan square X, 'Back' in Settings is a tan box, 'Grab all' / 'Put back' are brown rectangles, Keep / Card / Drop in the bag are square outlines.
- Change: Settings rows (`three/core/gameMenu3d.css` `.gm3d-settings .btn`) -> plum-wood `.ui-card` rows: label cream 15, VALUE as a candle pill on the right, help line muted 13, group under a section title; `three/game/emotes3d.css` -> plum round discs 56 + phrase chips as ghost pills, close = the shared close disc; `ui/ordersStrip.css` `.orders-bulk` and the bag actions (`inventoryDrawer3d.css`) -> ghost pills h40 (44 hit). Tan stays only on the letter page and the Book cards.
- Cost S-M. Owner: no (it is the agreed rule).

**4. Frame the room for a portrait phone.** Shots 02, 03, 07, 09 against 02b.
- Wrong: at 412x915 the tavern sits between y 150 and y 690; below it 220 px of void down to the orders strip. Guests enter cut by the left edge, the fireplace is off screen, the camera jumps between three different framings while serving (04 -> 05 -> 07).
- Change: `three/core/firstView3d.ts` + the follow rule: fit the room's INTEREST BOX (door, table, bar, taps) into the safe rect (top 112 = under the top bar, bottom = 150 above the screen bottom, right 72 = left of the corner stack); in portrait turn the first view a quarter so the long side of the room runs down the screen; zoom until the floor touches both side edges. While serving, the camera eases (300 ms), never cuts.
- Cost S-M. Owner: a look at before / after.

**5. Give the pour its moment.** Shots 04, 05, 06, 09.
- Wrong: the gauge is about 28 x 95 px, parked over the taps, half under the Catalog and Build discs and the compass; the 'Hold anywhere to pour' pill runs under the Catalog disc. 250 ms after release nothing on screen says how the pour went (06); at pay time the pill went 100 -> 120 with no visible coin, pop or bump in the frame I caught (09).
- Change (`three/tavern/pourLook.ts`, `pour3d.ts`, the gauge css): gauge 44 x 150, screen centre, 24 px above the orders strip (where the thumb is not), perfect band in candle with a 2 px glow; the foam rises and wobbles; on release a 600 ms result: 'Perfect!' cream 28 px with '+10% tip' under it, the mug squashes 0.9 -> 1.05, 8 foam flecks, a 15 ms phone buzz (pour3d already knows vibrate); under / over get a small plain word. On pay: 3 to 5 coins fly from the guest to the gem pill (400 ms), the pill scales 1.12 and the number counts up; '+10' floats over the guest.
- Cost S-M. Owner: no. Check first what F2 already built; the test is "can you see it in a screenshot 250 ms later".

**6. Corner stack, compass and hints must not overlap.** Shots 02, 04, 28, 36.
- Wrong: the compass (40) overlaps the Build disc by about 10 px and sits on the stove; on the land the 'This land is yours' banner runs under the Catalog and Build discs; the signpost card is cut by the right edge (37).
- Change (`three/core/hud3d.css`, `rotateControl3d.css`): corner discs 52 with an 8 px gap; the compass 36 moves to the LEFT column under the guide disc (y 168), so the right column is exactly three discs; every banner / hint lane ends 72 px before the right edge; world cards clamp inside the safe rect.
- Cost S. Owner: no (HUD rules unchanged: still a small compass, no turn buttons).

**7. Hats for everyone (the bald egg problem).** Shots 01, 03, 04, 38.
- Wrong: no hair (owner rule) + no hat = the player, most guests and the stall keepers are pale bald eggs; in the maker the first thing you see is a bald doll and tabs Body / Top / Legs / Shoes.
- Change: every NPC role gets head wear in its role data (cap, hood, kerchief, straw hat, chef hat; guests pick from 6 by seed); the maker gets a HAT tab with 4 free starter pieces and the default look wears one; 'Surprise me' always picks a hat. Bare heads stay possible by choice. No rule or save change (hats are clothing ids).
- Cost S-M (art for 4 to 6 simple head pieces if they do not exist). OWNER: yes / no (it bends "hats are earned"; earned hats stay the fancy ones).

**8. One "what now" place, a guide line that reads well.** Shots 02, 07, 10.
- Wrong: the card says 'Tap or use the stick to walk 0%': a percent of the whole guide reads as a score of zero. Folded, it is a footsteps disc with a red dot and no words, while the gold arrow points at the barrel without saying why (07, 09). The Menu has FOUR answers to "what shall I do": Quests, Board, Try next, First steps (the last two share one icon), and repeats Worlds and Packs that already have their own doors.
- Change (`three/game/guideCard3d.ts`, `core/gameMenu3d.ts`): the card shows the action + step dots (o o o), never a percent; folded = a pill with 2 to 3 words ('Brew ale') under the chip, not a bare disc. Menu: First steps + Try next fold into that pill (tap = the list); drop the Worlds and Packs tiles; 14 tiles -> 10 (3 rows of 3 + Settings), no icon used twice.
- Cost S. Owner: no.

**9. Sentences in a reading font.** Shots 11, 14, 33, 40, 13.
- Wrong: every sentence is in the pixel font at about 13 px: Settings help lines, skill rules, the mine briefing (7 lines), the letter. D9 (pixel for titles and numbers, `--font-body` for sentences) is not in the code (0 uses of `--font-body`).
- Change: ship U7: `--font-body` (Fredoka, self-hosted) for every sentence at 15 px / 1.35; pixel font only for titles, labels up to 3 words and numbers, never under 13. Cut texts while there: the mine briefing to 2 lines, the skills header to one.
- Cost M (one token, then a sweep). OWNER: before / after sheet (D9 asks for it).

**10. Day-one quests the player can do.** Shot 13.
- Wrong: minute 2, the Quests panel asks 'Cook 3 batches' and 'Plant 4 seeds' of a player who has poured one ale.
- Change (shared quests data + rule): for the first 3 days, or until the guide is done, dailies come from a starter pool of things already taught (serve 5 guests, 1 perfect pour, buy one piece, brew once). Same rewards.
- Cost S (shared, with tests). Owner: no.

**11. Skills panel: broken layout and fake buttons.** Shot 14.
- Wrong: the skill name starts under its icon ('Quick feet' shows as 'uick feet'), every card has a live-looking 'Learn (1)' with 0 points, three lines of rules open the panel.
- Change (skills panel css + view): name column starts at icon width + 12; with 0 points the button is hidden and the card says 'Next level: 1 point'; header = 'Skill points: 0' + one muted line.
- Cost S. Owner: no.

**12. A dead hotbar in the first minutes.** Shots 02, 20, 28.
- Wrong: six empty dashed slots and a pickaxe toggle fill the bottom of a tavern where there is nothing to place or punch; with the bag open the hotbar floats mid-screen over the room; the drawer is 55% of the screen for 4 items; build mode shows an orange border and no word of what to do.
- Change (`hud3d.css`, `inventoryDrawer3d.ts`): with no placeable thing in the bag the bar is just Bag + punch toggle (slots appear when the first block or seed arrives; roadmap I2c); drawer height by content (2 rows minimum, 60% maximum); build mode shows one line for 4 s: 'Tap a piece to move it. Catalog to buy more.'
- Cost S. Owner: no.

**13. Arrive looking at the place, not at your back.** Shots 30, 31, 32, 36.
- Wrong: lake, farm, hotel room and land open zoomed in on the avatar's back. The pond is behind the HUD discs, the guide ring is off the right edge, the hotel room is a brown floor. Nothing says "look how nice".
- Change (per place, in its 3D module + `firstView3d`): each place has a LOOK-AT point in its data (pond centre, soil patch, room centre, signpost); arrival = 1.2 s ease from a wide view to the play view with the avatar at 60% height, the look-at inside the safe rect.
- Cost S-M. Owner: no.

**14. One light mood across places.** Shots 30, 36, 37, 39 against 02b.
- Wrong: the tavern is warm with soft falloff; the land is flat saturated green with plum-black walls and no warm light at all; lake trees have near-black shadow sides; the town at night turns everything blue-violet (38). They do not read as one world.
- Change (stage / light setup per place, not the approved tavern rig): shadow sides never darker than navy (ambient floor about 0.35); one warm key from the top-left everywhere; land grass two ramp steps warmer and less saturated, block sides one step lighter; every lantern post throws a small candle pool at night. Per-place mood card: tavern amber, town honey + slate, land spring green + cream, lake teal + peach, mine ember + slate, crypt dusk blue + one torch orange.
- Cost M. OWNER: a look (mood sheet of 6 places).

**15. No floating disc, no black void.** Shots 02, 09, 30, 38.
- Wrong: every place is a disc with a hard black rim over a navy void, and on a phone that void is the bottom third. The owner already said it for the town ("not on a round plate").
- Change (`three/world.ts` / outdoors backdrop): ground runs past the playable area and fades into a dusk sky gradient (horizon peach to night, 2 Endesga steps), a ring of low hills and far trees as silhouettes, 3 to 5 warm far windows at night. The tavern stands in a yard: path, fence, a cart, the barrels that are already there.
- Cost M. Owner: no (follows his town note). Coordinate with the town worker.

**16. Mine and crypt: readable dark, a fair first second.** Shots 35, 34, 34b.
- Wrong: mine: about 60% of the screen is pure black, rocks are murky olive, ore does not glint; crypt: the top 25% is black, and 2.5 s into my first run a bat had already hit me (-3) next to the spawn.
- Change: mine lantern radius x 1.5, wall tops get a lit rim, ore nodes get 2 to 3 emissive flecks of their metal colour; crypt: check the spawn rule (no enemy inside 6 cells of the stairs or 2 s grace: shared, with a test); both: the room fills the height (camera fit as in 4).
- Cost S-M. Owner: no.

**17. Catalog hub and bag: small polish on good work.** Shots 22, 23, 25, 21.
- Wrong: long names wrap the label pill to two lines, so tiles in one row have different heights ('Floors and walls' vs 'Blocks'); '60 things'; the last row is always cut mid-tile by a fade.
- Change (`shared/data/shopHub.json`, `ui/hubTiles.css`): names of 14 characters at most ('Bar & kitchen', 'Seats & beds', 'Lights & rugs', 'Floors & walls'), label pill one line, tile height fixed; 'N pieces'; grid padding-bottom so a row ends whole above the info bar.
- Cost S. Owner: no.

**18. Coins or gems: one word.** Shots 21, 33, 25.
- Wrong: the HUD pill and the crypt question say 'coins', the bag says 'worth 3 gems each', the icon everywhere is a blue gem.
- Change: the brief already says the 3D word is 'coins' (ECON-1), so the bag, Book and quest lines are simply behind: route every money word through `moneyWords()`. Open point for the owner: a blue gem called 'coins' stays odd; either the word becomes 'gems' or the everyday icon becomes a coin and the gem is kept for something rare.
- Cost S. OWNER: which word.

**19. The maker: one screen, one promise.** Shots 01, 01-room-pick.
- Wrong: step 2 still says 'Make your character' on top, asks 'Pick your hotel room' with five flat 2D grids, and the button says 'Open my tavern': three different things, and the room is not seen for a long time. Step 1 has 250 px of empty panel.
- Change: the maker is ONE screen (name, Body / Top / Legs / Shoes / Hat), the doll stands on a piece of tavern floor with a candle, the button says 'Open my tavern'. The room shape defaults to Square and is chosen the first time the player walks into the room.
- Cost S. OWNER: yes / no (start flow).

**20. Sound: three sounds do nine jobs.** From `audioMap3d.ts` (not heard).
- Wrong: order, place and break all play 'pop'; punch and chop both 'hit'; perfect pour, catch and rare find share 'found'. No event in the map for: a guest leaving unhappy, an empty tap, a buy, a level up, a quest done, night bell start / end.
- Change: 6 new short cues (buy = purse clink, level up = 3 rising notes, quest done = quill scratch + chime, unhappy = low wood knock, empty tap = hollow gurgle, bell), break gets its own crunch per material (blockVoice exists), pour pitch rises with the fill so the ear finds the perfect window.
- Cost S-M. Owner: no; needs a listen on a real phone.

## C. EIGHT NEW IDEAS (original; patterns from the five, never their art or names)

**N1. LAST ROUND (a 90-second rush you choose).** Ring the bell at the bar once per session: for 90 s every guest wants the same drink, pours chain, a 'round' counter climbs, the house claps on each perfect, and at the end the whole room raises mugs at once. Fun: the pour is the best 5 seconds in the game, so let the player ask for 20 of them in a row. First slice: client only on top of Tavern Night rules (no extra money: the reward is a best-round record on the Your bests card and the cheer). Risk: pressure; so it is opt-in, cannot be failed, and pays nothing extra.

**N2. REGULARS WITH A FACE AND A STOOL.** Three named guests (seeded per save) come back, always want the same seat, grow a 5-heart bond when served well, and at each heart leave a small story line and at 5 hearts a keepsake piece for the wall. Fun: Travellers Rest warmth plus Habbo collecting; the tavern stops being anonymous. First slice: one regular, 3 hearts, one keepsake, a name plate over the head (the renown / regular rules partly exist). Risk: must never punish absence (no decay).

**N3. THE TOAST BUTTON.** A single emote on the tray: tap it and every seated guest lifts their mug with a 'Hey!' and a clink, candles flicker. Later, online, visitors in the room join. Fun: a zero-rule joy button, the "show off" moment the owner liked in Growtopia. First slice: one animation + sound, 20 s cooldown. Risk: none (look only).

**N4. PORTRAIT ON THE WALL.** Photo mode can frame the shot as a painting you hang in your tavern (a wall piece showing your own screenshot, 64 px, soft-painted filter). Fun: the tavern remembers your history (first night, first legendary fish); visitors see it. First slice: one frame piece, picture kept on the device (data URL in prefs, no save change). Risk: storage size; cap at 6 portraits of 64 x 48.

**N5. THE LANTERN WALK (a tiny evening ritual).** When the tavern's day ends, the lamps outside go dark one by one; walking past each lights it with a soft chime (5 lamps, 20 seconds). All lit = a firefly swarm over the yard until tomorrow. Fun: a calm closing beat, pure vibes, a reason to step outside once a day. First slice: the 5 yard lamps + chime scale + fireflies. Risk: none (no reward, no streak).

**N6. BLOCK STAMPS (parkour you build and share).** On your land, place a start flag and an end flag; the game times your own run between them and writes the best time on the flag. Later visitors try it. Fun: the Growtopia / Pixel Worlds parkour love with zero new blocks: the fun is in building the course. First slice: two flag blocks + a timer chip, own time only. Risk: needs jump feel to be good (DC11 first).

**N7. THE CELLAR TASTING.** Before a cask is tapped, a 10-second mini moment: swirl (drag a circle), sniff (hold), sip (tap at the bell). A good tasting names the brew ("nutty, a bit bold") and that name shows on the guests' order bubbles for the cask. Fun: gives brewing a hand feel and each batch a personality; Travellers Rest ageing made tactile. First slice: the three gestures + 12 word pairs, name only (no price change). Risk: must stay skippable.

**N8. A CAT THAT CHOOSES A LAP.** The planned cat picks one seated guest per visit and sleeps on their lap; that guest stays twice as long and pays nothing more, but the whole table gets hearts. Pet it for a purr and a slow blink. Fun: Habbo-style pet charm that makes the room alive; players will rearrange seats for the cat. First slice: cat model + sit-on-lap + purr (cat rules exist, art does not). Risk: art quality: it must be really cute or not ship.

## D. FIVE GOOD THINGS THAT MUST NOT BE BROKEN

1. The tavern interior light and materials (02b): amber key, blue kitchen tiles as the cool accent, glowing windows. Keep the rig exactly; fix framing around it.
2. The serve loop's shape: chip in the strip -> walk -> hold to pour -> tray -> tap the guest. Short and physical. Polish it (item 5), do not add steps.
3. The Menu tiles, the bag drawer and the new catalog hub (10, 20, 22): this plum-on-night card with a baked 3D picture IS the house style. Everything else should become this.
4. The top bar and the three-disc corner stack: few, round, readable. The owner's HUD rules hold up well in the real game; resist every new chip.
5. The baked 3D item pictures (stool, bed, benches, hats in 25 and 22) and the calm fairness texts ('Nothing is bought until you press Buy and say yes', 'Skip any day: nothing is lost'). They are the game's voice.

## E. NEXT THREE ROUNDS (roadmap ids LF1..LF20)

ROUND 1, "nothing in the way" (all S, no owner question, about 2 workers for a day):
LF1 letter chip (item 1) / LF2 corner stack + compass + hint lanes (6) / LF3 pour moment + pay juice (5) / LF4 phone framing of the tavern (4) / LF5 tan out: Settings, emotes, strip and bag buttons (3) / LF6 guide line + Menu 14 -> 10 (8) / LF7 skills panel fixes (11) / LF8 starter dailies (10) / LF9 hub names + bag drawer + hotbar + build hint (12, 17).

ROUND 2, "one look" (needs owner sheets):
LF10 panel family: wood frame retired, 396 wide, one confirm (2) OWNER / LF11 body font split (9) OWNER / LF12 hats for everyone + maker Hat tab + one-screen maker (7, 19) OWNER / LF13 coins or gems word sweep (18) OWNER / LF14 arrival framing per place (13) / LF15 six new sound cues + break voices + rising pour pitch (20).

ROUND 3, "one world, alive":
LF16 light mood per place + mood sheet (14) OWNER look / LF17 no disc, no void: ground to the horizon, dusk sky, tavern yard (15) / LF18 mine + crypt readable dark, fair spawn (16) / LF19 new ideas first slices: N3 Toast, N1 Last Round, N5 Lantern Walk (client only) / LF20 N2 Regulars slice 1 + N8 cat (after the art passes a sheet) OWNER.

OWNER-VRAGEN (kort):
1. Mag het houten pixelkader weg en worden alle panelen zoals het Menu (LF10)? AANRADER: ja.
2. Leesbaar letterype voor zinnen, pixel-letters alleen voor titels en getallen (LF11)? AANRADER: ja.
3. Iedereen een hoed of muts, ook de speler bij de start (LF12)? AANRADER: ja.
4. Het woord is nu "coins" maar het plaatje is een blauwe gem (LF13): woord "gems" maken, of het plaatje een munt? AANRADER: woord "gems" (goedkoopst, het plaatje is al goed).
5. Kamer-keuze uit de start halen (LF12)? AANRADER: ja.
