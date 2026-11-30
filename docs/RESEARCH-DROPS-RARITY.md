# RESEARCH: ground drops, drop parties, rarity display, fish showcase (30 Nov 2026)

Method note. Web search worked but page fetching was blocked in this cloud session (growtopiawiki.com,
oldschool.runescape.wiki and others do not resolve; they must be allowed in the session network settings).
So most facts below are search snippets or [memory]. No number here is invented; where a number is
missing, it says so. Not repeated here: the seed/economy findings in RESEARCH-GROWTOPIA-PIXELWORLDS.md
(postmortem, wallet rules, rollback lessons) and the anti-scam rules in RESEARCH-HABBO.md.
Note: docs/team/memory/drops-and-rarity.md does not exist in this worktree. CLAUDE.md OB-8
(shared/src/drops.ts) already has ground drops for the dig mine and crypt (magnet, delay, "Bag full" leaves it lying).

## Sources
- G1 Growtopia wiki "Dropped" (search snippet): https://growtopiawiki.com/w/Dropped
- G2 Growtopia wiki "Rarity" (snippet): https://growtopiawiki.com/w/Rarity
- G3 Growtopia wiki "Rollback" (snippet): https://growtopiawiki.com/w/Rollback
- G4 Growtopia postmortem 2013: https://www.gamedeveloper.com/business/two-guys-made-an-mmo-the-growtopia-postmortem
- P1 Pixel Worlds game rules (snippet): https://socialfirstgames.theymes.com/hc/en/pixel-worlds/articles/game-rules-2
- O1 Old School RuneScape wiki "Drop party" (snippet): https://oldschool.runescape.wiki/w/Drop_party
- B1 Black Desert weekly fishing contest (snippet): https://www.blackdesertfoundry.com/weekly-fishing-contest-guide/
- S1 Stardew Valley wiki "Fishing" (snippet): https://stardewvalleywiki.com/Fishing
- K1 New World economy pause after a dupe (headline only): https://www.pcgamer.com/amazon-games-switches-off-new-worlds-entire-economy-after-players-discover-duping-glitch
- [memory] = my own recollection, not checked.
- Not found by search: Cubic Castles drops, Pixel Worlds fishing tournaments, Travellers Rest fishing.

## 1. Ground drops
Growtopia
- Dropping puts a stack on the ground; anyone who touches it can pick it up [G1].
- A confirmation screen appears when you drop from the drop button [G1]. Some items cannot be dropped in worlds at all [G1].
- Breaks pop loose drops (gems in value colours, seeds, sometimes the block) that you walk over [existing study, memory].
- Pickup is walk-over, no magnet [memory]. Drop lifetime and per-world caps: not found, no number given. I recall laggy worlds full of drops [memory].
- Amount picker: a number box prefilled with the stack size [memory].
Pixel Worlds
- Break drops fly to you on touch [memory]. No source for lifetime or caps.
- The rules ban casinos, drop games, bets and any system where players risk items or currency on an uncertain outcome [P1]. A studio wrote drop games into the rules.
Cubic Castles
- Mining pops cubits and blocks as pickups [RESEARCH-CUBIC-CASTLES.md]. Nothing found on player dropping.
Drop-party culture
- Players drop items for fun and others race to pick them up first [O1, RuneScape]. In Growtopia it is a rich player dropping gems or seeds in a busy world, announced by world name in chat [memory].
- Problems [memory, matches G4 and the HABBO study]: crowding and lag, bots sweeping the drop spot, drop games (gambling), "drop first, I pay after" scams.
- What games did: a trade window (G4: drop-trading made scams common until one came), undroppable items [G1], rules against drop games [P1], server range limits on punch/drop/take (existing study).

## 2. Rarity display
- Growtopia rarity is a number from the recipe, the sum of the parts (a Door of two rarity-1 parts is 2); special items are treated as 999 [G2]. It is shown in item text, not as a world colour [memory].
- A rarity-999 recycle bug gave unlimited gems and forced a rollback [G3]. Lesson: rarity must never feed a payout formula.
- Rare finds can trigger a chat broadcast line in Growtopia [memory, unconfirmed].
- Pixel Worlds and Cubic Castles use colour tiers [memory]. No source on glow or sound.
- Stardew pattern: quality as silver/gold tier on the icon; a perfect catch lifts quality one tier [S1].
- What feels good [design reasoning, not sourced]: a short rising sound, a 0.3 to 0.6 s hit-pause, a particle burst in the rank colour, the name in the rank colour, a chat line only for the top rank. Common finds stay quiet; if everything pings, nothing is special.

## 3. Fishing showcase
- Stardew: size depends on fishing level, fish type and how perfect the catch was; a perfect catch can raise quality [S1].
- Black Desert weekly contest ranks by the max size of each target fish caught that week [B1].
- Existing study already has FISH WEIGHT + TROPHY PLAQUE (idea 14 in RESEARCH-GROWTOPIA-PIXELWORLDS.md; Growtopia size perks +0.5% to +3%).
- Pixel Worlds weekly fishing tournaments: only a one-line mention in the existing study; no detail found.
- Travellers Rest fishing: nothing found. Cozy-game habit [memory]: the fish is held up for a moment with name and size, a "new record" tag, and a collection page keeping the best size.

## 4. What went wrong
- Dupes and exploits: Growtopia rollbacks for a gem-recycle exploit, a 2017 developer-account breach, and a July 2020 dupe (negative timer values) with a 24 h rollback and locked items [G3]. New World switched its economy off during a dupe [K1]. Cubic Castles fixed a dupe in Nov 2026 (existing study).
- Drop trades without a trade window caused scams [G4]. Drop games are how gambling sneaks in [P1, HABBO study].
- Bots sweep drops [memory]. Mass dropping can crash servers (a forum thread title exists, not read).
- Honest wealth outgrew hoard-detection rules [G4].

## APPLY TO POCKETBARREL (ranked)
Size S/M/L. Where: solo (LocalGameAPI) or server. Stage: ROADMAP slot.
1. WORLD DROPS FOR EVERY BREAK: block, plant, chest and fishing breaks pop an item that arcs out and is magnet-picked, reusing OB-8 drops.ts in hotel, farm and lakeside. M, solo, K0.
2. RANK-COLOURED NAMES AND GLOWS: rank colour on the floating label and a ground ring (common none, rare silver, ultra rare gold, legendary rainbow cycle). Label only for rare and above. S, solo, K0.
3. FIND MOMENT: rare and above get a 0.3 s hit-pause, a rising chime and a particle burst; legendary adds a short banner. Common stays silent. Settings toggle. M, solo, K0.
4. FISH CARD IN 3D: the fish floats up over the avatar and turns slowly, with a plate: name, weight, rank colour, "NEW RECORD". Hold 1.5 s, tap skips. M, solo, K0/K1.
5. FISH WEIGHT AND RECORDS: weight rolls from a range per species (rods and a perfect reel nudge it); best weight per species shows in the Book. Display and records only. M, solo, K1.
6. PLAYER DROP BUTTON: drop from the bag with an amount stepper; confirm for ranked or large stacks; the drop is a ground item with a short owner timer. S-M, solo first, K1.
7. SAFE DROP PARTY: a "party pouch" the host fills; it releases items one at a time on a timer in the host's own realm, capped per minute, with a chat line "X is hosting a drop party". M, server, K2.
8. DROP LIFETIME AND CAP: drops last 120 s then return to the dropper's bag (not deleted); max 40 ground items per room, extras merge into a pile. S, solo, K0.
9. TOP-RANK BROADCAST: one quiet rate-limited line for a legendary find ("Mira pulled up a legendary Moon Carp, 18.4 kg"); mutable. S, server, K2.
10. WEEKLY LAKE BOARD: best weight per species per week, a cosmetic trophy for the top; no gem pot, no entry fee. M, server, K2.
11. TROPHY PLAQUE: mount the record catch as furniture in your room. M, solo, K1.
12. PERFECT REEL TIER: a perfect reel lifts the fish one quality tier (silver or gold name), like Stardew [S1]. S, solo, K1.
13. PICKUP FILTER: Settings choice "auto-pick rare and above only" so a crowded party does not fill the bag with junk. S, solo, K1.
14. DROP LOG: last 20 picks and drops in the bag panel, with who dropped to you. S, server, K2.

## GUARD RAILS (make impossible)
- Every ground item is a server-owned item with a unique id; one pickup per id, in one ledger function. The client never decides "I picked it up".
- A drop is taken from the dropper's bag in the same transaction that creates it (no create-then-subtract).
- Server range check on drop and pickup, plus a per-second pickup cap per player (stops range cheats and macro sweeps).
- A party pickup needs recent real movement input; standing still on a spot does not collect more than once per item.
- Per-room ground cap and per-player drop rate (for example 30 a minute); ranked or big stacks need the confirm step.
- No paid or random entry: no drop games, guess-to-win, wagers, pots, raffles, or dice furniture [P1, HABBO study].
- "Drop first, pay later" has no support: real trades use the trade window only; a picked-up item cannot be pulled back.
- Rarity and weight never enter a gem or gold payout formula (the 999 recycle bug [G3]). Weight changes display and records, plus at most a small capped value band.
- Untradeable items cannot be dropped. Drops never leave their room; expired ones return to the dropper.
- Broadcasts are rate-limited and top rank only, so they cannot become a spam channel.
- Every mass-event path has a kill switch and ledger rows, so one player can be rolled back instead of the whole economy [G3, G4]. Back up saves before a patch that touches items [G4].

## OPEN QUESTIONS FOR THE OWNER
1. Should player dropping exist in solo before the server (a fun test), or only once the server owns items?
2. Drop parties: only in the host's own realm (safer), or also on the shared tavern floor?
3. Is a 120 s ground life fine, with the item going back to the dropper's bag instead of being deleted?
4. Fish weight: display and records only (my advice), or also a small price bonus?
5. Top-rank broadcast: whole server, or only players in the same room and friends?
