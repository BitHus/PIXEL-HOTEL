# RESEARCH: EVENTS of the five games and OUR calendar (researcher, 3 Dec 2026)

Owner 3 Dec: "the style and events of the games are cool too; research style, events and gameplay for the roadmap". This file = EVENTS only. Reads first (not repeated): RESEARCH-EVENTS (cadence, lessons 1-14), RESEARCH-DEEP-EVENTS-SOCIAL (EE1-EE12, a first 12-month list), PLAN-CASTLE-SQUARE 4.2 (CS7), CLAUDE.md 13. All numbers are PROPOSALS (OWNER OPEN). Marks: [s] = web search summary, [M] = memory, unverified, [mine] = our design.

## CORRECTIONS (PC pass 3 Dec, WebFetch of travellersrest.wiki.gg + growtopiawiki.com; fandom 402, reddit/habbo/steam unreachable)
- TR does NOT carry events forward reliably: Halloween ran 2020-2024 (24 Oct - 7 Nov in 2024) and was SKIPPED in 2025 "to focus on development" [s: travellersrest.wiki.gg/wiki/Halloween]. Christmas returns yearly but SHRINKS: 29 assets (2021), 14 (2022), 18 decor + 4 recipes (2024), 2 decor (2025); perpetual snow dropped once Seasons existed [s: .../wiki/Christmas]. So "returning content that grows each year" is wrong; the real TR pattern = recipes pay EVENT TICKETS (0-5 per dish) spent at one NPC shop on decor (5 to 250 tickets; 59 decor items) [s: same]. Affects EV3-1, EV3-9, EV3-10, EV3-11 (Back Room): plan for events to be thin some years; keep them data-only (events.json) so a skipped year costs nothing.
- Event ticket currency conflicts with our "no second wallet" rule (table row 5) but TR shows it works through the tavern loop: if we ever copy it, tickets must be per-event, non-tradeable, capped (see GT bug below). Affects EV3-1, EV3-8 (fair stubs).
- GT WinterFest is two weeks in late December, a Growch NPC gets gifts and each gift unlocks items for EVERYONE; Royal Winter Seals reward branches (e.g. 240 / 3,000 / 18,000 seals); 2025 began 18 Dec; sold items are date-locked (Starter Pack $14.99 only 18-20 Dec; others "only 22 Dec", "only 26 Dec", 500,000 gems) [s: growtopiawiki.com/w/WinterFest, /Update:WinterFest/2025]. Valentine's Goodies pack 200 gems (2013) -> 1,000 -> 5,000 -> 7,500 (2022) -> 10,000 (2026); "Share The Love" gives every player in a world a free chest, with code against multi-accounts/AFK [s: .../Valentine's_Week]. Anniversary Week = first week of January, milestone titles [s: .../Anniversary_Week]. Confirms the community-unlock idea (cf. our Town Cask EE11) and that the sale packs are the date-only part.
- Growtopia rolled back TWICE (23 Dec 2020, 16 Dec 2021, 23 h each) because of a Royal Winter Seals duplication bug [s: growtopiawiki.com/w/Rollback]. Lesson: an event currency is an exploit target; server-owned, per-event cap, kill switch (already our rule). Affects EV3 frame, EE7.
- Pixel Worlds: Halloween 2020 29 Oct - 5 Nov (jump-and-run), 2022 29 Oct - 6 Nov (several modes) per search summaries of wiki.mixelpixel.net (pages themselves 404, host's game unconfirmed); Christmas events not found; rewards = titles, pets, emotes, skins. Cubic Castles and Habbo: [unreachable]. "What players hated" on Reddit/Steam: [unreachable]; only the Fortnite Winterfest 2025 one-gift-per-day backlash was found (outside the five).

## 0. Method and limits (honest)
- WebSearch worked; WebFetch was BLOCKED for every page tried (growtopia.fandom.com, wiki.mixelpixel.net, habbox.com, gamegrin.com: "outside the session's allowed network domains"). So nothing below is first-hand page text; the owner can allow those hosts in the session network settings and a later pass can fetch them.
- Search found little for Pixel Worlds and nothing for Cubic Castles events (same as the 1 Dec pass). Where a fact is only [M] it is marked and must not drive a number.

## 1. FINDINGS PER GAME

### 1.1 Growtopia
- Calendar [s, confirmed in CORRECTIONS above with growtopiawiki.com]: WinterFest 2024 started 19 Dec, with a starter pack, a big-day bundle and items sold only on set dates; Valentine's Week is yearly, its main product the "Valentine's Goodies Pack" (7,500 gems in 2022: 5 Golden Booty Chests + a card), sold only that week; Anniversary Week yearly (pages 2017, 2018, 2022 exist). Wiki has one page PER YEAR of each event. [s: growtopia.fandom.com WinterFest/2024, Valentine's_Week, Anniversary_Week/2018, /2022; a Ubisoft news item on an in-game anniversary event, 24 Jan 2022.]
- Not confirmed by search: Summerfest, Harvest Fest, Halloween, Carnival (a low-authority fan blog says summer = light fun, autumn = spooky worlds). [M]: Carnival is a minigame set of booths, Harvest has a collect-items chain, St Patrick has a luck theme. Treated as pattern only.
- How it works [s, M]: a theme + a pack to buy; the players' own WORLDS are the stage (themed worlds, parades, trading); an NPC (the Growch, [M]) gives gifts. Social pull = "go to the busy themed world".
- Loved [M, inferred]: the yearly return, the worlds full of decoration, the party feeling.
- Hated [s, M]: pack sales with date-only items (FOMO), rollbacks after item incidents [s: growtopiawiki.com/w/Rollback], scams in busy worlds [M].
- WE TAKE: yearly rhythm, one page of history per event, themed spaces, a gift-giver NPC. WE DROP: date-only sale packs, bundles, trade-shouting.

### 1.2 Pixel Worlds
- [s] Weekly live events "every few weeks" in a review (no schedule found); weekly fishing tournaments, World of the Week vote with a trophy, 3 dailies on a 4 h cycle, clan quests (see RESEARCH-DEEP-EVENTS-SOCIAL 1.2). No event list for Christmas/Halloween/Easter found by search.
- Loved [M]: parkour towers, staff-hosted stage events, being featured.
- Hated [M]: the 4 h check-in cycle (chore), clan-only chores.
- WE TAKE: weekly tournament SHAPE (a small skill contest, a fixed prize for everyone who joins), the featured-world trophy (already EE9). WE DROP: short refresh cycles.

### 1.3 Cubic Castles
- Search found NO event pages (twice). From earlier files [RESEARCH-EVENTS S13, M]: plot build contests with a refundable fee, vanishing team-event blocks, egg hunts, developer saying sales cause FOMO. Unverified here.
- WE TAKE (pattern only): a BUILD BRIEF with a theme and a showcase of entries (our EE9), a hunt for hidden things in own spaces. WE DROP: any fee or stake (even refundable: CLAUDE.md 13 + owner Q47 no-chance rule).

### 1.4 Habbo
- [s] Event types: staff-run campaigns by season (Christmas 2020/2021 "Winter aboard the Habbo Express", Easter 2019 fairy-tale campaign, a February 2022 run of Valentine's + Chinese New Year + Van Life, spring fashion contest 2022 with 917 clothing-design entries for limited badges, the 25th anniversary month in Aug 2025 with live events in 9 regional communities and classic minigames with new quests). Room-building contests (Easter 2019): 5 winners got a special furni + exclusive badge, 25 runners-up got the badge only. Quests = special quests during an event, reward a badge, furni or clothing. Badges also come from polls, competitions and achievements. [s: help.habbo.com Quests, What Are Habbo Achievements; gamedeveloper.com Habbo Express; gamespress.com Habbo 25; fullsync.co.uk spring fashion; habbo-happy.net Easter campaign.]
- FAN-RUN events [s]: Habbox ran 62 official badge events by 2018 and yearly hunts: a hallway start room, find hidden keys, 3 keys = first burrow + badge, 7 keys = final burrow + second badge. Fan sites carried the event culture, the studio carried the prizes.
- Rare/limited furni rule [s, help.habbo.com Furni Definitions]: rare furni limited and never re-released; CAMPAIGN furni not resold for 4-12 months after a campaign. Lesson: a cooling-off gap is already a middle path between one-time and yearly.
- Loved [M]: room contests (be seen), badges, hunts, hosted evenings.
- Hated [M]: numbered drops, raffles, pay-to-win limited rares (the 4chan raids and moderation burden are in RESEARCH-DEEP-HABBO).
- WE TAKE: hunt with tiered keys (3 = small, all = big), badge for every entry (not just winners), "everyone who tries gets the badge", fashion/design brief. WE DROP: numbered rares, raffles.

### 1.5 Travellers Rest
- [s: travellersrest.wiki.gg/wiki/Halloween, /Christmas] Halloween 2020-2024, skipped 2025; Christmas yearly (Ace's Hideout quest, recipes pay Christmas Tickets, decor shop 5-250 tickets, a 6-piece tree quest; 2024 steam note: last year's recipes and decor return, last year's quests dropped because forced winter no longer fits the seasons system [s: web search of steamdb patch notes, not opened]). Seasons are 28 days each (112-day year); winter crops sell for double [s: .../wiki/Seasons]. Event versions are a toggle in the bottom-left of the main screen (Halloween on/off) [s]. Pattern to copy: a visible event toggle.
- Loved [M]: events run THROUGH the tavern loop (seasonal recipes, decor); returning content that grows each year.
- Hated [M]: nothing found. Single player: no social part, so company comes from NPCs.
- WE TAKE: the whole shape: seasonal recipes + decor + visitors inside the tavern loop, each year ONE new thing on top of the old.

### 1.6 A cosy warning from outside the five [s]
- Palia's first big event "Maji Market is not 'cozy' or 'non-FOMO'": a cosy game with limited-time collect-all loops felt like pressure [s: gamesradar.com]. Other threads: events whose rewards return yearly are loved, one-time holiday rewards resented; rushed events with no care read as filler [s: Steam threads, pcgamer on Grow a Garden]. Take: yearly return, untradeable-or-fixed event pieces, finish early not late.

## 2. LOVED / HATED, ONE TABLE
| Loved (copy) | Hated (avoid) |
|---|---|
| Yearly return of the same event, one new thing each time (TR, OSRS-like) | Date-only items, sale packs, "buy now" bundles (GT) |
| A themed shared space to see and show off (GT worlds, Habbo rooms) | Numbered rares, raffles, betting worlds (Habbo, GT) |
| Badge/stamp for every entrant, bonus for the best (Habbo) | Prizes only for the top few; likes races |
| Hunt with tiers: a little finishes, all is a bonus (Habbox keys) | Event grinds that need 40 events for one achievement [s] |
| Events through the main loop (TR) | A second wallet or event-only currency to farm |
| A person picks a showcase winner (PW trophy) | Short refresh timers (PW 4 h) |

## 3. DESIGN RULES FOR OUR CALENDAR
1. Prizes = cosmetic, FIXED and shown before you start, the same for everyone who does the task. No chance rolls, no stake, no pack.
2. [OVERRULED by owner L4, 3 Dec: events may have LIMITED, TRADEABLE pieces earned in play; the Back Room keeps only the non-limited part] Missed is never lost: every event returns next year and, after the first year, a "Back Room" shelf (the stamp book, EE7) lets the previous year's page be earned in any later season at a calmer pace (old-time week). Only the dated STAMP stays a once-only keepsake.
3. Tasks happen inside the tavern loop (serve, brew, cook, fish, farm, mine), never a new grind; nothing needs more than ~30 min a day, most finish in 2 evenings.
4. Each event adds ONE new thing to last year's version (TR carry-over, GT8 rule).
5. Square + tavern show it; nothing is sold; every event has a kill switch and plain words for 13+.
6. Day math from the server day, no streaks, no "you missed" text.
7. Dates are Northern-hemisphere defaults, shown as plain text; event windows 7-21 days.

## 4. OUR CALENDAR: 10 EVENTS + WEEKLY HAPPENINGS
Names original. Overlaps with the 1 Dec list are marked (kept / reworked). Effort: S under a day, M 2-4 days, L a week+. Lanes: L-S rules + tests, L-3D scene, L-ART pieces. All ride the festival frame v2 (3.11 + EV1 + EE7 stamp book) and CS7 square dressing.

### EV3-1 MIDWINTER LIGHTS (15 Dec - 5 Jan; thin this year, owner Q41; decide by 8 Dec)
- Loop: serve a warm drink + a festive dish to 5 guests (2 evenings), light 3 lanterns on the square (walk up, tap), fetch a pine bough from the lakeside trees.
- Reward: a lantern string decor + the year-one stamp; page stays in the stamp book.
- Square: lantern strings between stalls, snow on the awnings, a brazier at the well (CS7). Tavern: candle on every table, a few dressed guests.
- Effort: S thin (dressing + 1 recipe + off switch); skip if wave 2 slips past 8 Dec.

### EV3-2 THAW OF THE BOOK (Jan, 2 weeks) [reworked from the 1 Dec list]
- Loop: the Book's "???" pages: find 3 new entries of any kind (seed, fish, dish) from a short hint list on the board.
- Reward: a Book ribbon prop (shelf decor) + a hint scroll that is always readable.
- Square/tavern: the notice board gets a "Seekers" list; scribe NPC at the board. Effort: S-M (uses the Book, stamp book).

### EV3-3 TWO MUG WEEK (Feb, 7 days) [kept, expanded]
- Loop: serve a pair of guests at one table the same drink; hand over a shared sweet dish; take a postcard (EE3) of the table.
- Reward: a two-seat bench decor + the stamp.
- Square: paired lanterns, a heart-free "ribbon" look (no copyright theme). Effort: M (pair seating exists).

### EV3-4 SPRING BLOSSOM + SEED SWAP (20 Mar - 10 Apr) [kept]
- Loop: plant 6 flower seeds on the plot, splice one pair (first splice already pays), serve tea to 4 guests.
- Reward: window boxes + a petal rug; a free "swap one daily" slot for seeds (owner Q44).
- Square: blossom boughs, petals drifting at the well (light fx). Effort: M.

### EV3-5 THE HIDDEN CROCKS (late Apr, 2 weeks) [kept; Habbox-key tiers]
- Loop: find 12 painted pots hidden in your own land, the mine and the lakeside; 3 found = small prize, all 12 = big.
- Reward: 3 = a stool; 12 = a "crock shelf". Everyone who finds 3 gets the stamp.
- Square: one crock on a rooftop for the curious. Effort: M (tiny props + counter; no server).

### EV3-6 OPEN DOOR BUILD DAYS (May, 2 weeks) [kept; Habbo room contest]
- Loop: brief "a bard's corner": build it in your hotel room/tavern, take a postcard (EE3), post it to the square board (solo: your own gallery; server: EE9 vote).
- Reward: a bard's stool for EVERY valid entry (Habbo badge-for-all); server later: plaque for the weekly pick chosen by a person, not likes.
- Square: a gallery wall. Effort: M solo, L with server.

### EV3-7 STILL WATERS WEIGH-IN (June, 1 week) [PW weekly tournament shape]
- Loop: reel your 3 best fish; compare to the NPC anglers' written scores (fish records, no payout).
- Reward: fixed trophy fish plaque for beating 1 NPC; extra plaque for 3. No leaderboard.
- Square: a scale and a chalk board by the pond. Effort: S-M (fishing + records exist).

### EV3-8 SUMMER FAIR (1-21 Jul) [kept, now with a hunt of its own]
- Loop: 3 fair stubs a weekend by score (owner Q116 fairground), COURSE CUP (EE4) with a ribbon, display table by shown rules.
- Reward: stubs buy only cosmetic fair prizes with a fixed price list; ribbon for everyone who finishes.
- Square: stripes, a stage cart, a busker. Effort: L (needs EE4 + fairground).

### EV3-9 LANTERN HOLLOW (1-22 Oct) [kept]
- Loop: night guests (silly ghosts, friendly), a lost-recipe visitor asks for 3 steps, carve crop lanterns from ordinary crops.
- Reward: carved lantern + ghost-guest stool; toggle for a dimmer tavern. Nothing scary beyond cartoon.
- Effort: M (NPC dressing, one recipe, toggle). Square: lanterns in windows.

### EV3-10 HARVEST FEAST + THE BIG POT (10-30 Nov) [kept]
- Loop: cook 3 dishes of the week's craving crops; fill the feast table. Solo: pot fills with YOUR cooks; server later: Town Cask (EE11) for the whole town, every contributor gets every tier.
- Reward: a feast table piece, the year stamp, the book year closes. Square: long tables, bunting. Effort: M solo, M server.

### Also (not events)
- Back Room shelf: last year's pages earnable at calm pace (EV3-11, S-M).
- New this pass, small: SEASON FIRSTS: a fixed first-visit line from a regular when a season starts (S).

### WEEKLY HAPPENINGS (small, all optional, no reward race)
- EV3-12 MARKET DAY: first weekend of a month, more townsfolk on the square (CS7, S, looks only).
- EV3-13 MONDAY ROUND-UP + CRAVING (EE6 + cravings, exists/planned): recap card, no streak.
- EV3-14 BARD EVENING: once a week a bard NPC sings at the tavern (night bell feeds it, FCC1 chime tiles later); guests tip a bit more that night (no extra payout beyond the house bonus cap).
- EV3-15 THE ODD SHELF REFRESH: Fridays 3 fixed oddities (peddler's cart 2x a month, local, gems).
- EV3-16 CALLER OF THE MONTH (EE2): a named NPC with a 3-step ask, waits for you.
- EV3-17 FISHING SATURDAY: a small NPC contest (like EV3-7 but light, no prize beyond a line in the Book).

## 5. ROADMAP FIT
Order: EV3-1 thin (by 8 Dec) -> EV3-13/EV3-12 (cheap) -> EV3-4 Spring (first real one) -> EV3-9 and EV3-10 -> EV3-6/EV3-8 after server/course plates. Build the frame first (3.11 + EE7), then each event is mostly data (shared/data/events.json: id, window, tasks, reward, dressing flags) + a few props, so a new year is a data edit. Gates: no-chance rule (Q47) in CLAUDE.md, server reader for any social part (Q97), kill switch per event.

## 6. OWNER QUESTIONS (max 3)
1. Calendar: keep 4 big (Winter, Spring, Summer, Autumn/Harvest) + 6 small as above? Recommend yes.
2. Back Room shelf (last year's pages earnable later, calm pace, keep only the dated stamp unrepeatable)? Recommend yes.
3. Allow WebFetch hosts (growtopia.fandom.com, habbox.com, wiki.mixelpixel.net, gamegrin.com) for a deeper pass? Recommend yes, optional.

## 7. SOURCES (search summaries, not fetched)
Growtopia: growtopia.fandom.com/wiki/WinterFest/2024, /Valentine%27s_Week, /Anniversary_Week/2018, /2022, growtopiawiki.com/w/Rollback, news.ubisoft.com (24 Jan 2022). Habbo: help.habbo.com (Quests, Achievements, Furni Definitions), gamedeveloper.com (Habbo Express), gamespress.com (Habbo 25, Enchanted Winter), cogconnected.com (25th), fullsync.co.uk (spring fashion), habbo-happy.net (Easter campaign), habbox.com (bunny hunt, badge events). Travellers Rest: gamegrin.com (Halloween event article). Cosy FOMO: gamesradar.com (Palia Maji Market), pcgamer.com (Grow a Garden events). Pixel Worlds and Cubic Castles: nothing new found.
