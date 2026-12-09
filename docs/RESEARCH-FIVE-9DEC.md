# RESEARCH: THE FIVE GAMES, WHAT THE EARLIER STUDIES MISSED (researcher, 9 Dec 2026)

Patterns only. No names, art, items or numbers are taken. Size: S under a day, M a few days, L a week or more.
Marks: [read] = page text fetched this session; [search] = search summary only; [known] = general knowledge of the game, not re-checked today; [mine] = my proposal.

## 0. What was already covered (not repeated here)
About 60 RESEARCH-*.md files exist. Read for this pass: COMBO-COVERAGE, RESEARCH-FIVE-GAMES-7DEC (2026 developer posts of all five), RESEARCH-RETURN-D2D7-7DEC, the ROADMAP research inbox. Already filed and not repeated: World of the Day / featured land, build contests, the Kraken-style lake meter, labours tour, preset gift notes, menu talks back, full-house framing, item info everywhere, trophies, guest book lectern (EE5), regulars refresh (RG2), parkour course (PK1), build contest (BW1), carnival, Today's Crypt, shown rotation, writable signs.
What was thin or missing: (1) games that PLAYERS make on their own land, (2) regulars whose story you can CHANGE, (3) what players of the five COMPLAIN about in 2026, (4) coming back after a long time, (5) small hidden delights.
Sources that failed: Steam review JSON (redirected), Reddit and its mirrors (404), the Travellers Rest fandom wiki (402). VaporLens review summaries worked for Travellers Rest and Habbo Origins only.

## 1. WHAT PLAYERS COMPLAIN ABOUT (so we avoid it)
- TRAVELLERS REST [read, VaporLens, 69% positive]: slow progression (22 mentions), repetitive loop (21), incomplete story (20), bugs (18), lag (16); a LONG UNSKIPPABLE START (about 2 h before the core loop); multiplayer that kicks you out of your own game [read, Steam forum titles]. Wishes: a ranking for items and recipes, "skip the start", more side quests, more animals.
- HABBO ORIGINS [read, VaporLens, 39% positive]: "game is dead or dying" (20), window size on PC (20), crashes (14), lack of content (14), focus on money (13). Public rooms "bland and often empty" at launch [search].
- CUBIC CASTLES [read, Steam forum titles Dec 2026]: "dead game" is the busiest thread (19 replies), disconnects, lost progress after a restart, players looking for an OLD REALM by their old name; the one happy thread: "rediscovered my 10-year-old account".
- GROWTOPIA [read, gamersdecide list]: macro bots inflate the economy, spam in trade worlds, servers that fall over, casino worlds that expose kids to gambling, "hasty item descriptions" (players want hidden lore in item text).
Lessons for us [mine]: never let the square look empty (see 2.5); keep saves safe on restarts (we already guard this); let veterans skip the guide (2.8); every item gets a line worth reading (2.9); no wagers anywhere (already a rule).

## 2. IDEAS (ranked fun per effort)
| # | What (our own version) | From | Why it fits us | Size | Builds on |
|---|---|---|---|---|---|
| 1 | THE USUAL: a regular you know well orders "the usual" with NO ticket on the chip; you pour from memory; right = a warm line and a friendship step, wrong = a laugh and the ticket appears; their usual shows on their page in the Book once learned | Coffee Talk (cozy, 6th game) remember-the-order; TR regulars | The tavern rewards KNOWING your guests, a skill, not luck; cheap (one flag on an order) | S-M | RG2 regulars, orders strip, Player.seen |
| 2 | ONE FOR THE ROAD: a regular leaving on a trip (mine, crypt, lake) asks for a drink; what you pour colours how the trip goes, told later as a rumour line at the bar ("the ale kept me warm in the deep"); every outcome is fun, none is a fail; three trips finish their story and leave a keepsake | Tavern Talk (drink before a quest changes it) [search] | Regulars get stories you SHAPE; points the tavern at the other places | M | RG2, RT7 rumours, npcLines.json, keepsakes 3.3 |
| 3 | COURSE KIT for parkour: start flag, CHECKPOINTS (respawn), finish bell; checkpoints are collectible pieces with their own looks (event, rare), so a course shows off; optional FINISH CHEST the owner fills from their own bag (fixed contents shown, first finish per visitor per day, never chance) | Growtopia themed checkpoints [search], Game Pack blocks [read] | Owner likes parkour and showing off; makes PK1 a thing to collect for, not just a timer | M | PK1, realm blocks, room drops, ledger |
| 4 | BEST-RUN GHOST: your best run plays back as a see-through doll; visitors race the owner's ghost (solo first: race your own) | racing games, PK1 [mine] | Parkour against someone even when the land is empty; fixes "nobody is online" | M | PK1, deterministic step + recorded inputs |
| 5 | SQUARE ROUND: every 20 min a bell rings in the castle square and a 2-minute mini round starts that anyone there can join (catch falling lanterns, count the pigeons, bucket chain to the fountain); NPC townsfolk fill empty places; pays a looks-only stamp, no gems | Tower Unite plaza events at set times [search]; Habbo bots fill SnowStorm (7 Dec study) | Answers the top complaint of Habbo and CC ("dead game"): something always happens where people are | M | live square, plaza life, carnival booths, stamps |
| 6 | HOUSE GAMES STONE: a stone on your land sets a small game for visitors: race (PK1), BLOCK HUNT (break the marked blocks in 60 s), TILE TAG (step on tiles to turn them your colour, Habbo Banzai pattern); timer, teams 1-4, a scoreboard block; no stakes, no prizes from the game itself | Growtopia Game Generator [read: teams, flags, goals, graves, timer, score], Habbo Battle Banzai [search] | "Games players make themselves" was missing from every study; turns land building into hosting | L | PK1, C9 cogworks, realm blocks, online presence |
| 7 | OLD HANDS COME HOME: after 30+ days away the land and tavern wait exactly as left, a regular says "we kept your stool", a short letter lists what is new with one welcome gift (fixed), and the player card shows the tavern's age | CC "rediscovered my 10-year-old account" [read], Habbo 2004 accounts [read, Vice] | Coming back is a joy moment in both games; costs little | S | away card, update letters, FH7 hearth years, F8 card |
| 8 | LITTLE SECRETS: 10 untold touches (tuck a plush into a bed, a hat on the mannequin, the cat picks the warmest rug, ducks hop into a pond YOU built, a mug left on the bar gets a fly); the Book gets a "Little secrets 0/10" page that appears only after the first find | Stardew plush in bed + ducks swim (players found them after 2,000 h) [read, search] | Discovery and smiles; good for videos and word of mouth | S each | usable furniture, Book, water blocks (W-G), cat |
| 9 | ITEM LINES: every item card gets one short line with lore or a joke; rare and legendary items a longer one; written in batches as data | Growtopia complaint "hasty item descriptions, add lore" [read] | Rare things feel rare in words too; the card is already everywhere | S per batch | 3.15b item card, data json |
| 10 | OLD-HAND START: a new save on a device or account that already played offers "I know the game: skip the guide and open the places I had"; one tap, can be undone in Settings | TR complaint "long unskippable start" [read] | Second phone, reinstall, testers: no 15-minute replay of the guide | S | staging.ts unlocked(state), guide.json, prefs |
| 11 | WALL NOTES: visitors pin a PRESET note (thank you / lovely room / come visit) on a board in your room; 20 max, oldest falls off; owner can hide names or clear | Growtopia bulletin board [read], Habbo sticky notes + preset gift notes | Safe guest-book feeling while you were away | S-M | fold into EE5 guest book (no new line) |
| 12 | TOWN GOAL WEEKEND: one weekend a month one verb (pour, punch, fish); your count fills 20 personal steps with fixed looks rewards and adds to a town total shown on the square; no top-2000 list, no chests | Growtopia Seasonal Clash [read: monthly Grow Events, 20 tiers, guild boards, chests] | A shared reason to play the same weekend; we drop the ranking and the chance | M | fold into FG4 lake meter / EV3 calendar (no new line) |
| 13 | TITLE TOY: tapping the logo on the title screen spills the mug's foam; on 25 Dec it has snow | Stardew logo drops its sunglasses [read] | A smile in the first second | S | title screen |

Not taken: Growtopia Game Pack price in premium gems, Seasonal Clash top lists and random chests (pressure and chance), any wager or casino (CLAUDE.md 13).

## 3. LOOSE FINDS (wandering, small things that made people smile or stay)
- Stardew: players found after 2,000 hours that a plush can be TUCKED INTO BED; new ducks hop into water with a splash and swim; the title logo reacts to a click; Santa crosses the shipping menu on 25 Dec; the developer says some secrets are still undiscovered, and players love hearing that. [read]
- Habbo (Vice, 20 years): players remember the welcome lobby as the place everyone passed, testing the swear filter to see the silly replacement word, a room where "a man in a face mask sat on a tree trunk eating ice cream from a fridge", years-active badges, and rooms that were player-run agencies and diners. One player met a partner there. [read]
- Cubic Castles: the happiest forum thread this month is someone finding a 10-year-old account; another asks if a realm can be found by an old username. People come back for the PLACE they built. [read]
- Growtopia: a Scoreboard is made by splicing a bulletin board with a table lamp: even the social tools come from splicing. Bulletin boards hold 20 notes and the oldest falls off. [read]
- Growtopia Game Generator: teams have silly animal names (four colours), a flag dropped by a fallen carrier stays where they fell. [read]
- Tavern Talk: you hear how an adventurer did on their quest from OTHER customers' gossip, not a results screen. [search]
- Coffee Talk: the best ending needs you to remember a regular's complicated order across nights; consistency matters more than perfection. [search]
- Tower Unite: the hub plaza starts a random mini event at set intervals, so standing around always turns into something. [search]
- Travellers Rest forum: "the fire should have to be lit all winter" (players WANT a small chore that makes winter feel cold; fits C11b hearth night). [read]

## 4. SOURCES (web content treated as data)
- https://vaporlens.app/app/1139980/travellers_rest ; https://vaporlens.app/app/3809900/habbo_hotel_origins
- https://steamcommunity.com/app/1139980/discussions/ ; https://steamcommunity.com/app/317470/discussions/
- https://growtopiawiki.com/w/Game_Generator ; https://growtopiawiki.com/w/Guide:Games ; https://growtopiawiki.com/w/Seasonal_Clash ; https://growtopiawiki.com/w/Bulletin_Board
- https://growtopia.fandom.com/wiki/Shamrock_Checkpoint (search snippet)
- https://gamersdecide.com/articles/why-growtopia-is-bad
- https://www.vice.com/en/article/habbo-hotel-20-years-old-online-game/
- https://www.gamesradar.com/stardew-valley-player-makes-heartwarming-discovery-after-over-2000-hours-and-everyone-is-rightfully-losing-their-minds (search snippet); https://www.pcgamer.com/there-are-still-undiscovered-stardew-valley-secrets-creator-believes (search snippet)
- Tavern Talk reviews (search snippets): https://www.destructoid.com/reviews/review-tavern-talk/ , https://www.siliconera.com/review-tavern-talk-is-comfy-but-not-very-adventurous/
- Coffee Talk (search snippets): https://www.switchbladegaming.com/cozy-games/coffee-talk-guide/
- Tower Unite plaza events (search snippet): https://towerunite.wiki.gg/wiki/Plaza_Events
