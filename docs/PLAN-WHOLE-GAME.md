# PLAN WHOLE GAME: how town, tavern, land, adventure and carnival form one loop (owner + manager, 3 Dec late)

DECIDED by the owner (answers 3 Dec late): the HEART of the game is RUNNING THE TAVERN; carnival is open EVERY EVENING 18:00-23:00 AND ALL WEEKEND (shared day clock, hour passed in); everything is tradeable later, the rare follower pet too.

## The shape
- THE TOWN (castle square, big town map L2b) is the front door. Four doors: YOUR TAVERN (heart), YOUR LAND (grow, build), ADVENTURE (lake, mine, crypt), CARNIVAL GROUNDS (evening, L2c).
- The Worlds circles map is for when you are indoors; the town map is for when you are in the town.

## The loop
1. Goods come from land and adventure.
2. The tavern turns goods into dishes and drinks: coins and renown (the heart; everything else feeds it).
3. Coins buy at the town stalls. Renown opens quests, the board, errands, Book rewards.
4. Quests give CARNIVAL TICKETS (plain bag items, L14b).
5. Tickets play carnival games; games pay no coins by themselves; a won RANDOM PRIZE (L14c) is: small gems, furniture, clothes, or a very rare tiny follower pet. Odds shown first, rank first like packs, duplicates are spares, no timers or limited offers, no real money.
6. Prizes are shown off in the tavern and the town and become tradeable once the server owns items.

## The day rhythm (no duty, only reasons)
- Daytime: land and adventure. Evening: tavern night + carnival. Weekly: cravings and the market note.

## Guardrails (CLAUDE.md 9 and 13)
- Gem prizes are small and tuned through balanceFaucets/caveSim so quest-supplied tickets keep total gem income under the gates; kill switch; gate test; no new gold faucet.
- The pet is cosmetic only (follows, no stats), legendary rank, pure prize table shared/src/carnivalPrizes.ts, one of a few original tiny companions.

## Build order
L2b big town (running) -> L2c carnival grounds + opening-hours rule -> tickets as quest rewards -> prize table + games paying tickets -> follower pet art/rig.
