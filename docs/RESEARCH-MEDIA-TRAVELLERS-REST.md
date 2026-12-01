# RESEARCH: Travellers Rest from media, patch notes and posts (researcher, 1 Dec 2026)

Fourth pass. Adds to RESEARCH-TRAVELLERS-REST-CUBIC.md, RESEARCH-DEEP-TRAVELLERS-REST.md, RESEARCH-GAMEPLAY.md (not repeated). Patterns only; names, art and numbers are ours. Every PocketBarrel number is a PROPOSAL (owner open).

## 0. Sources and honesty
- 36 web searches (standard mode). WebFetch was BLOCKED for every host tried: www.pcgamer.com, www.superjumpmagazine.com, steamdb.info, www.pcgamesn.com (DNS "not allowed"). So everything below is from SEARCH SNIPPETS, which are short and sometimes mix games. I could not open one patch note in full, see a screenshot or watch a video.
- Not reachable or not returned by search: Steam news pages, Reddit threads (one r/TravellersRest link only as a title), YouTube (no tavern-tour video found), the wiki, Discord. Screenshot captions: none returned.
- Marks: [S:x] = a search snippet from that source (weak). [prior] = already in the earlier research docs. [memory] = remembered, unverified. Most SteamDB notes came without dates; dates below are only those a snippet stated.
- Sources used:
  - SteamDB patch-note mirrors (many ids, e.g. https://steamdb.info/patchnotes/15078288, /12248672, /16037990, /20453731, /18565684) [S:steamdb]
  - Game Developer press releases: city update https://gamedeveloper.com/press-release/travellers-rest-city-update ; recipes and farming https://gamedeveloper.com/press-release/travellers-rest-gets-a-new-update-recipes-farming- ; fishing https://gamedeveloper.com/press-release/travellers-rest-receives-fishing-in-his-latest-update
  - Press: https://bleedingcool.com/games/travellers-rest-has-added-pets-in-the-latest-update ; https://gamegrin.com/news/travellers-rest-halloween-event-now-available ; https://techraptor.net/gaming/news/travellers-rest-update-034-is-start-of-new-journey ; https://www.inverse.com/gaming/steam-sim-travellers-rest-tavern-simulator-online-multiplayer ; PC Gamer multiplayer piece (title only) ; https://automaton-media.com/articles/newsjp/fantasy-tavern-lifesim-travellers-rest-20250303-330259/ ; https://www.bonusstage.co.uk/archives/172354
  - Guides and posts: https://gameplay.tips/guides/travellers-rest-quick-guide-to-vips-and-satisfaction.html ; https://gamepretty.com/travellers-rest-basic-starter-guide/ ; gamepur guide (expand tavern, parrot egg) ; Steam discussions 4036978233563779233 (drift complaint) and 4626978969929914503 (employee vs player skills) ; https://vaporlens.app/app/1139980/travellers_rest (review summary)

## 1. FINDINGS (grouped)

### 1.1 Gameplay
- Timeline of big updates as the snippets give it (versions as printed):
  - 0.3.4, Mar 2021: development moves from the solo creator (Louqou) to Isolated Games (Barcelona); art redrawn at higher pixel density, UI rebuilt for gamepads. [S:techraptor]
  - Earlier "world expansion" update: parrots, the first NPC, achievements, a new UI. [S:steamdb]
  - Guest-room rework: guests stay MORE THAN ONE NIGHT and order food and drink from their room while the tavern is open; the housekeeper assigns rooms, serves room service, replaces burned-out candles and lights the fireplace; guests leave in the morning and return after a few hours so the room can be cleaned; a dirty room cannot be assigned. [S:steamdb]
  - Table ordering: guests order drinks FROM THEIR TABLE; the player and staff get a TRAY that carries up to 5 drinks. A later note changed the bar layout so guests do not order in front of the taps. [S:steamdb]
  - A watchman (bouncer) was added later: deals with rowdy guests, ejects them, and keeps other staff from overlong breaks. [S:steamdb] (the 2022 thread in the earlier doc said no bouncer then, so this is newer)
  - Rooms got comfort and size criteria: a guest whose conditions are not met pays less per night. [S:steamdb]
  - Recipes and farming, 0.6.3, Dec 2023: two new areas, dozens of crops, 100+ recipes; recipe fragments come from reputation levels and are traded at a temple north of the tavern; new Preserves table and Press; seasons change the chance of rain, thunder, snow, wind; autosave when you sleep. [S:pcgamesn, gamedeveloper]
  - Fishing, 0.6.4, Feb 2024: two rods at first, 5 baits, 30+ fish species used for cooking AND decoration, new characters, a new map area. [S:gamedeveloper, steamdb]
  - Irrigation and beekeeping came in a later update. [S:pcgamesn title]
  - City update, Jul 2024 (0.6.5.x): narrated intro, new tutorial, streamlined skill tree (reset option added in a follow-up), the city with a tavern, blacksmith and sawmill; the anvil crafter folded into the blacksmith's table; max reputation level raised to 55. [S:gamedeveloper, steamdb]
  - Online multiplayer open beta, 0.7, 26 Feb 2025: host or join, up to 4 players; local co-op since 2023; a server region choice came later. Japanese press says it brought the game's biggest concurrent peak. [S:inverse, automaton]
  - Pet Party, 0.7.1.0: adopt a dog or cat at "The Burrow", an animal rescue stall in the city; the dog follows you and DIGS UP resources; the cat's affection system was reworked, with an info panel and a combined feeder; rescue quests and a new shop; Encyclopedia pages for Cats, Dogs, Digging. The notes announce a first "culinary duel" and more tavern decor next. [S:bleedingcool, steamdb]
- Late-game drift: one 2023 thread says the player spends about 90% of the day on gathering, because staff automate selling, room cleaning and bookkeeping but not material gathering; "the game moves further from running a tavern with each update". [S:steam discussion] (matches the "identity crisis" row in the earlier doc)
- Employee skills are separate from the player's skill tree; a tree perk like "expert puller" does not apply to hired hands. Staff traits exist (a negative "Novice Puller" trait once showed on waiters by mistake). [S:steam discussion, steamdb]
- VIP days play like the "50 guests" achievement but looser; the VIP does not stay all day; a VIP bug existed with a sleep-before-midnight workaround; "if reputation gain is doubled, the VIP is here". [S:gameplay.tips, steam]
- Rowdy guest: red angry face in a bubble; calm or kick quickly; being away costs little. [S:gameplay.tips] [prior: squeak cue]
- Achievement "Do you have a reservation?": 50 guests at once in the dining area; rented-room guests do not count. [S:gamepretty]
- Starter advice: hire one waiter or bartender first; do not overspend on decor early; a candle holder is a cheap comfort boost; fuel is needed for nearly every crafter. [S:gamepretty]
- Expanding the tavern opens at reputation 10 at a Construction Bench; leave room for "drunken flailing". [S:gamepur]

### 1.2 UI
- A rebuilt UI with controller navigation (2021), later a rebuilt navigation system for co-op. [S:techraptor, steamdb]
- An Encyclopedia with pet entries; a skill tree with a scroll view and a reset button; a city map. [S:steamdb]
- The parrot egg sits in the hotbar so you watch it crack without opening the bag; achievement "Eggs-plosion". [S:gamepur]

### 1.3 Art and feel
- Pixel art, soothing music and a calm mood are the most repeated praise; the 2021 redraw raised detail. [S:vaporlens, techraptor]
- Fog and dark nights are used as MOOD in events (Halloween: fog, otherworldly visitors, a candy NPC). [S:gamegrin]
- Decor comes from other loops: fish are decoration items; one update added windows, tablecloths, bookshelves, 20+ pieces; another added hanging cupboards, wall clocks and a WALL PAINTING system (colours, patterns, textures, materials). [S:steamdb]
- A Mosaic Lamp once failed to give Comfort (bug): comfort is per piece. [S:steamdb]
- Players post "Tavern Showcase" images and praise the layouts (one r/TravellersRest title only). [S:search]

### 1.4 Events
- Halloween: a tormented-soul NPC south of the tavern, themed recipes and items, foggy nights, a candy seller; much reused from the year before (one new recipe and NPC); ends 6 Nov. Reuse was a stated choice. [S:gamegrin]
- Christmas: guests who order the event items pay TICKETS instead of money; tickets buy Christmas decorations. [S:steamdb]
- A new map area north of the tavern arrived with that year's Christmas event. [S:steamdb]

### 1.5 Economy
- Rooms pay less when comfort or size is missing; staff wages and perks [prior]; recipe fragments are a reputation-gated sink [prior + S:pcgamesn].
- Reviews: about 88% positive of roughly 17,000 (one aggregator; counts differ by source). Likes: tavern work, cooking, art, mood. Dislikes: slow progression, repetitive loop, bugs, thin NPCs. [S:vaporlens, stackup, bonusstage]
- Price in 2025 news: 17.99 euro with a rise promised at 1.0. [S:vandal]

## 2. COMPARED WITH US (against docs/PLAN-BUILD-ORDER.md)
- Already planned, not repeated: waiting line (D-TR1), wipe-down (D-TR4), dusk wicks (D-TR3), recipe pages (D-TR5), seasons lite (D-TR8), calendar wall (D-TR7), hand traits (D-TR10), postcard (C7), weather mood (C11), rival anglers (PW6), cat outings (PW7), festival frame (3.11).
- Gaps this pass shows: pets are cat-only and passive; festivals have no currency of their own; no kitchen challenge; decor layers (walls, tables) are coarse; trouble guests have no non-punishing form.

## 3. NEW FOR POCKETBARREL (8 ideas, grep-checked against PLAN-BUILD-ORDER.md)
Rules for all: gems only, nothing expires or punishes, kill switch in shared/src/config/tavernDeep.ts, numbers owner open.

- F-TR1 TALKING PERCH: an egg from a traveller hatches in the hotbar over real hours; the bird on a perch says fixed lines about the menu and room. S-M. Feeds the tavern: counts as decor, adds guest chatter. (Parrot update [S:steamdb], gamepur.)
- F-TR2 FEAST TICKETS: in a festival a named festival dish pays non-tradeable tickets that buy festival decor; leftovers stay. S-M. Feeds the tavern: the paying order is a guest order. With 3.11. (Christmas tickets [S:steamdb].)
- F-TR3 COOK-OFF GUEST: a travelling cook visits once per festival; you both cook one fixed dish, a plain rule decides (quality tier, perfect pour), reward a keepsake, no penalty for losing. S-M. Feeds the tavern: stove and prep tables. (Announced "culinary duel" [S:steamdb].)
- F-TR4 WALL DRESSING: paint one wall section with a colour or pattern piece, hang clocks and cupboards; today a wall style is per room. S-M. Feeds the tavern: appeal and seat comfort inside the cap. (Decor update [S:steamdb].)
- F-TR5 TABLE DRESSING: a tablecloth laid on a table adds comfort to that table's seats inside the seatComfort cap. S. Feeds the tavern: direct, one more reason to place decor. (Tablecloths [S:steamdb].)
- F-TR6 BIGGER TRAY: a crafted tray or a skill lifts the waiter tray from 3 to 4 then 5 (TRAY_MAX), the pour queue follows. S. Feeds the tavern: direct, rewards a busy night. (Tray of 5 [S:steamdb].)
- F-TR7 DOG DIGGER: adopt a dog at a rescue stall; it follows you and digs one small find per room visit (seed, bait, ore crumb), no care meters. S-M. Feeds the tavern: finds are tavern ingredients. Different from PW7 (cat outings). (Pet Party [S:bleedingcool].)
- F-TR8 SQUEAK TABLE: a rowdy guest announces itself with a cue heard anywhere and an off-screen chip; a hold at the table calms it; ignored, the guest only skips the tip, no reputation loss, no bouncer chore. M. Feeds the tavern: direct, shows guests have moods. (Rowdy cue [prior], watchman [S:steamdb], gameplay.tips.)

## 4. COULD NOT VERIFY
- Exact dates of most updates; the 1.0 release status; wage and perk numbers; any screenshot, UI layout or video content; Reddit and Steam thread bodies beyond snippets; whether magic updates shipped.
