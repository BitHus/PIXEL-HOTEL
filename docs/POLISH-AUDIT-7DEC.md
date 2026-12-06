# POLISH AUDIT 7 DEC (feel, not bugs)

Question: does the game feel finished, smooth, cozy and fun on a phone? Played headless (Playwright, touch, dpr 2) at 412 x 915 and
360 x 780 on a local build of main (7 Dec, with other workers' changes in the tree): new save -> maker -> room pick -> castle square
-> Menu and every Menu tile -> HUD discs -> Town map -> Travel -> tavern (arrival frames every 400 ms) -> bag drawer -> build mode ->
guests -> farm, Grand Hotel, land, lake, crypt (enter). Press states were measured (mouse down, computed style before / during).
Bugs go to the tester (FIXLIST 'TESTER 7 DEC'); this list is about how it FEELS. Scripts: e2e/_pol7_*.mjs (shots go to
test-results/polish-7dec). Sheets: docs/art-sheets/polish-7dec/ (sheet-arrival-tavern-412, sheet-places-412, sheet-panels-412,
sheet-360, polish-before-after-412, polish-after-360).

## What already feels good (keep)
- Menu and panels fade in (about 120 ms), Menu tiles and HUD discs scale under the thumb, a whoosh on panel open / close, a tick on
  every button, toast chimes (audio3d.ts). The bag drawer slides up in 200 ms with the hotbar riding on it.
- The lake is the coziest arrival (warm water, pier, trees, nothing in the way). The town map is clear and calm. The maker's
  turntable and 'Surprise me' feel like a real game.
- Build mode reads at once: the orange screen frame and the faint grid.

## TOP 25, ranked by felt improvement per effort
Legend: NEW = filed in docs/ROADMAP.md block POLISH 7 DEC (ids P1..); = id = already on the ROADMAP, not filed again;
FIXED = done in this batch. Size S / M. Q = the owner must decide.

1. NEW P1 PLACE CHANGE IS A HARD CUT. The Travel sheet closes and the new place is simply there in the same frame: no fade, no
   name, no 'you arrived' beat (Growtopia / Pixel Worlds show the world name; Travellers Rest fades). Add a 250 ms dusk
   fade-through and a 1.5 s place ribbon at the top ('Your tavern', 'Castle Square'), the door / whoosh sound under it; reduced
   motion = no fade, ribbon only. S. three/game/travelMap3d.ts + the place switch (three/core) + a small css. Q no.
2. = LF4 + LF14 + LF17 INDOOR ARRIVAL IS HALF VOID (sheet-arrival-tavern-412, sheet-places-412). Tavern, Grand Hotel and farm all
   put the avatar on the doormat with the camera on it: the lower 40 % of a portrait phone is the dark outside strip with the same
   pink steps, the bar and the guests are cut at the top edge. LF4 covers the tavern; the same fix is needed for the hotel and farm.
3. NEW P2 THE TAVERN OPENS ON ITS FRONT WALL. For about 4 s after arrival the upper screen is the brick facade; the cut-away opens
   at about 4.4 s and only then the bar, stools and guests appear (sheet-arrival-tavern-412, frames 0 / 400 / 2000 / 4000 / 4400).
   It reads as loading. Open the cut-away at the arrival frame (or fade it in 300 ms), or arrive one step inside. S-M. The fade /
   occlusion code in three/tavern (the tavern front MODEL is another worker's file today). Q no.
4. NEW P3 THE LAND POPS IN. About 1 s of navy void with only the avatar and three yellow outlines, then the land appears. Keep the
   P1 fade up until the first chunk meshes are in (one 'ready' promise from realm3d). S. three/realm/realm3d.ts (busy with another
   worker now: after them). Q no.
5. NEW P4 TRAVEL IS TWO SHEETS ON THE SQUARE. Worlds opens the Town map; the list of places is one more tap ('Travel map') and a
   sheet swap. One sheet with tabs Town / Places / Rooms (the Travel sheet already has Map / Rooms tabs). S-M.
   three/game/travelMap3d.ts + three/square/townMap3d.ts (square owner). Q no.
6. = LF10 PANEL FAMILY. The Menu is the new plum card; Commission board, Room, Quests, Workshop, Book, Skills, Avatar, Catalog and
   the crypt 'Enter this?' question still wear the wood-and-iron frame, and at 412 px they sit left (x 8 to 340) with a 70 px strip
   of world on the right. The single biggest 'unfinished' signal once a panel is open. OWNER before / after.
7. = LF5 TAN LEFTOVERS: Settings rows and Back, Photo mode pills, the emote wheel and phrases are tan cards inside night panels.
8. FIXED P5 ROOM PANEL COMFORT TIP WAS AN EMPTY CREAM BOX: cream text on a cream plate (skin.css .room-star-tip used --cream; in a
   Lantern Dark panel --text is cream). Now the panel's own --parch surface + --text. polish-before-after-412 row 1.
9. FIXED P6 BUILD MODE LEFT COLUMN: the letter disc lay on the 'P' of Pieces and the compass under Snap to grid. Both step aside
   while the Pieces chip shows (updateLetter3d.css, rotateControl3d.css). polish-before-after-412 row 3.
10. FIXED = LF7 SKILLS: every locked node had a dead 44 px 'Locked' button on its own row (on a phone that doubled each card); now a
    small slate 'Locked' tag beside the name, the lock line says why; the header lost its 100-character rule list ('Points come
    from levels, Book rewards and achievements.'). polish-before-after-412 row 2. Name clipping was already fixed (R3).
11. NEW P7 SETTINGS IS A WALL OF HELP TEXT. Every row carries one to three lines of help ('By place: tavern and hotel + tap to go
    and do; crypt and mine + stick and one big action button...'). One short line per row, the long text behind a tap on the row's
    (i) or in a 'What does this do?' fold. S. three/game/settingsRows3d.ts texts. Q no (LF11 is the font, this is length).
12. = LF9 (open part) BAG DRAWER HEIGHT BY CONTENT: 5 items, then about 330 px of empty night above the hint line.
13. = RJ1 (open part) EVERY COIN GAIN GETS THE BEAT: 'Guide: +10 coins.' at the crypt start is a plain chip; guide, quest and Book
    rewards should fly gems to the pill like the tavern pay does.
14. = F4 BOOK TABS: eight word tabs run off the panel (at 412 px 'Fish', 'Enemies', 'Splice', 'Regulars' sit at x 512 to 900).
15. = EUI12 EMPTY / LOCKED STATES: the Commission board before rank 1 is two paragraphs of text; show 'Renown 0 / 150' as a bar
    and the board picture, one line of what it will give.
16. NEW P8 BUILD MODE: THE GUIDE HAND POINTS AT PIECES. The guide's hand pointer (.guide-hand, 50 px) sits on the Pieces chip at
    (34, 122) in build mode, pointing at nothing the player should press. Hide it in build mode or keep it on its world target. S.
    client/src/ui/guidePointer.ts (+ guide.css). Q no.
17. NEW P9 ROOM FACTS IN BUILDER NUMBERS: 'Size 48 x 36 cells' and 'Level 1 of 3' mean little to a player. 'Small room (level 1
    of 3)' and one line of what the next level brings. S. client/src/ui/roomPanel.ts sizeText. Q no.
18. FIXED P10 'Theme' LABEL RAN INTO ITS SENTENCE ('Theme No theme yet: ...'): now a bold 'Theme:' like 'Comfort' (themeLine.ts).
19. FIXED P11 ESCAPE CLOSES THE LETTER on a PC (it went past the letter to the panel under it and the letter stayed on top).
20. FIXED P12 THE GUIDE DISC HAD NO PRESSED LOOK (every other HUD disc scales to 0.94); now it does (guideCard3d.css).
21. = HF1 (open part) HAPTICS on block break, pickup, hit taken, level up (only pay + pour buzz today).
22. = LF15 SOUND CUES per event (buy, level up, quest done, unhappy guest, empty tap, bell).
23. = F16 (e) THE PINNED GUIDE PILL says 'Pour ale' on the farm, in the hotel and on the land: say where ('Pour ale: tavern') or
    hide it where the step cannot be done.
24. NEW P13 FIRST FRAME ON THE SQUARE: the guide disc + pill, the welcome letter disc, the compass and (later) a quest chip stack
    at the left edge before the player has moved once. Proposal: the welcome letter opens by itself once after the maker (then it
    is a disc), the compass shows after the first yaw. S. game/updateLetter3d.ts, core/rotateControl3d.ts. Q OWNER (a popup at
    start; HUD rules).
25. = LF18 CRYPT FRAMING: inside the crypt the avatar sits in the upper half and the lower half is black under the action discs.

## OPEN / NOT SEEN
- The real title screen and loader (?e2e skips the title), sound and haptics (headless), a real phone GPU, a PC window.
- polish-after-360 shows the Room panel before the 'Theme:' label fix (the 412 sheet has it).
- The tavern serving loop (pour, carry, pay beat) was not played in this pass (F2 / SO1 tester work).
