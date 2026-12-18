# PLAN BIG (18 Dec 2026): one game, six pillars, many worlds
Owner wishes of 18 Dec, filed as the roadmap block THE BIG PLAN (docs/ROADMAP.md, ids BIG-*). This file is the full text; ROADMAP.md keeps one line per item. Overview for the owner: docs/OVERZICHT.md. Maps: docs/PLAN-MAPS-18DEC.md.

## The one idea
- The tavern is the heart. Every other world gives something back: finds, dishes, blocks, stories, renown.
- The game is simply six pillars at the start: MINING, FIGHTING (crypt), FISHING, FARMING (in Your world), BLOCKS (your world) and the TAVERN. Everything else opens later through staged discovery, one New card at a time (BIG-ALL-0). The tutorial is the default and has no question button; every Skip control is quiet (BIG-ALL-7).
- One shared TODAY (today's crypt mood, mine seam, beach tide, tavern regulars) on the away card and as bar rumours.
- Every world has three layers: a one-minute loop, an hour loop, a days loop. Big feeling comes from depth and recognisable places, not from more separate systems (DEPTH NOT BREADTH, 14 Dec).

## Rules for every line
- The five games are PATTERNS only, always with our own twist and look; never a one-to-one copy (no cat guide).
- Every placement makes physical sense: chairs on the floor, wall items on walls, nothing inside something else.
- No clutter: one layering and lane contract (client/src/ui/layers.*, NOTES NO CLUTTER LAYERS, overlap check e2e/overlap.mjs); smooth from tutorial to end game.
- Look: cute little dolls inside a medieval tavern / town world (timber, stone, candlelight, banners), cosy fantasy welcome. The tavern is ONE medieval tavern style (BIG-TAV-0), seasonal garlands and wreaths are a removable layer on top.
- Money: gems earned in play, never bought with real money; all items tradeable only once the server owns items (EC1).

## Worlds
- TAVERN: one style (BIG-TAV-0), clean kitchen, walls and seats (BIG-TAV-1, built 18 Dec), outer door with season wreath (BIG-TAV-3), regulars from the other worlds (BIG-TAV-2).
- YOUR WORLD (front of the roadmap): break everything, discover, craft, splice and build if you want; no counters (BIG-LAND-4); water and bucket (BIG-LAND-1); show off (BIG-LAND-2); farm retired as a separate place (BIG-LAND-6); more worlds with a LOCK BLOCK, visits and a shop (BIG-LAND-5): default locked, visitors can never break anything, visitor setting per world (Closed / Look only / Look and use), one free world + one free lock, more locks with gems and tradeable from the bag, an unlocked world is private, whole worlds are not traded; real buying only after EC1; island about 96x96 later (BIG-LAND-3, manager decides).
- MINE: ore cart (built), floor tally, seam of the day, puzzle pocket, tool ladder, surprise room after depth 10; no gems from the mine (BIG-MINE-1). Where mine and crypt doors live on gen-2 land is open.
- CRYPT: counted caches kept on death plus a rune gate, floor moods, spare monsters, hunter chain; co-op of two after trade (BIG-CRYPT-1).
- BEACH: waves bring the finds (BIG-BEACH-1, started), big beach with coast, pier, lighthouse and a hub (BIG-BEACH-2), shared waterline look with the land (BIG-BEACH-3).
- TOWN: stall signs redo (BIG-TOWN-0), districts (BIG-TOWN-1), carnival evenings built now but switched on AFTER CHRISTMAS (BIG-TOWN-2), trade hub last (BIG-TOWN-3).
- ACROSS: shared today (BIG-ALL-1), one guide + one intro (the frog bigger with personality, the character waves with a mug; BIG-ALL-2), no clutter (BIG-ALL-3), deed shelf (BIG-ALL-4), seasons (BIG-ALL-5), event prizes on top (BIG-ALL-6), maps (BIG-ALL-8).

## Order (owner 18 Dec)
1 TAVERN (style, walls, clean), 2 YOUR WORLD, 3 MINE, 4 CRYPT, then the rest (beach, town, seasons, trade). Small items go in between (maps design sheet, event prizes, stall signs). Trade before co-op. Max 5 workers, lean testing, docs updated often.

## Research behind it
COMBO-COVERAGE, PLAN-WHOLE-GAME, PLAN-TOWN-DISTRICTS, PLAN-DEPTH-14DEC, PLAN-BEACH, RESEARCH-PW-NETHERWORLD, RESEARCH-PIXELWORLDS-NETHER-FISH-MINE, RESEARCH-DEEP-EVENTS-SOCIAL, RESEARCH-FIVE-GAPS-A/B, RESEARCH-RETURN-D2D7-7DEC (flags in those docs are from 7 to 16 Dec: check config before building). Conflicts with FIXED OWNER DECISIONS are listed in ROADMAP (no real-money gems, no gambling, no streaks, original names and art); the 9 Dec rule 'no people on your land' is replaced by BIG-LAND-5 (owner 18 Dec, confirm when building).
