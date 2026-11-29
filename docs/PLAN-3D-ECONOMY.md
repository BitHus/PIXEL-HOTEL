# PLAN 3D ECONOMY (29 Nov 2026; research + proposal, NOT decided, nothing built)

## DECIDED (owner, 29 Nov, late; wins over "OPEN" and "not decided" below)
Owner: "yes tavern guests pay gems. coins should be more rare for trading and stuff". So tavern guests pay GEMS; gold coins become the RARE money, for trading and the like. NOT decided: whether everyday furniture and upgrades cost gems, how gold is earned or bought, every price and rate (simulation first, owner approves). Nothing is built yet; real trading still waits for a server-owned inventory.

## DECIDED 2 (owner, 29 Nov, newest): THE GROWTOPIA PATTERN
Owner: "just look at how other games do it like growtopia were you have the world locks for trading and the gems that you earn in the game ... you could buy coins with gems if needed but they are expensive". Manager reading: GEMS are earned in play and are the everyday money (shop, furniture, upgrades, fees, packs; crypt pays gems too); GOLD COINS are the rare trade money, buyable with gems at a high price. The pattern only: original names and designs. Manager proposals (not decided): one way gems -> gold; gold needs its own use besides trading. NEXT: simulation of rates and prices; owner approves. Nothing built.
Owner, added: "pixelworlds also has the bytes system, trading and the market. and the gems that you earn thru selling the fish". So Pixel Worlds is the second reference: a rare money, direct trading AND a player market, and gems from selling a catch. OPEN: selling fish (and other goods) to a game buyer for gems would bring selling back (trader removed 18 Nov): ask before building.
Owner, added: "or breaking the blocks or mining or to the hell in pixelworlds". Manager reading: EVERY activity pays gems, as in Pixel Worlds: selling a catch, breaking blocks, mining, and a dangerous place to go into (Pixel Worlds' "hell"; ours = the crypt). The simulation must cover each source and keep block loops closed (place and break must never make gems).

## Research 2 (29 Nov late; fan wikis and forums, partly old; verify before relying on numbers)
- Pixel Worlds gem sources: drops from breaking blocks, backgrounds and props; fishing (catches sold at a fish barrel or vendor; one guide calls it among the most profitable); mining (gemstones sold to a buy bot, pickaxes cost gems); the Netherworld (monsters, crystals turned into gems); quests, achievements, ads, club/VIP dailies. https://pixelworlds.fandom.com/wiki/Gems , https://pixelworlds.fandom.com/wiki/Gem_Guide , https://pixelworlds.fandom.com/wiki/Mining
- Pixel Worlds trade: Byte Coins buy in the store and on the player exchange; listing fees not found (an older note: 1% VIP / 5% others, unverified). https://www.playerauctions.com/pixel-worlds-byte-coins/
- Growtopia: the World Lock has its own use (locks a world for its owner) and is the main currency because gems cannot be traded; store price sources differ (2,000 for a lock vs 20,000 for a pack); Diamond Lock = 100 World Locks; the wiki says an NPC (Locke) was added against World Lock inflation. https://growtopia.fandom.com/wiki/World_Lock , https://growtopiawiki.com/w/World_Lock
- Lessons (manager): the rare money needs a use of its own; plan sinks that remove it from day one; selling to the game and breaking are gem faucets that need closed loops and anti-bot limits; a market fee is a sink. Gem breaking drops, scams and trade-window design were NOT verified.

## Owner
"maybe everything should be given the gems for example and you could buy the coins that you can trade with the undtradable coins. do research on other games with a player driven economy. also need uis for all that stuff like trading. really enjoyed the economy of growtopia and pixelworld". Earlier: limited items cost gold; physical gold pieces; the club costs the hard-to-get coins, not gems; coins may be sold for money later.

## Research (short pass; many hits are reseller sites; verify before relying on numbers)
- Growtopia: gems cannot be traded; the World Lock (bought for 2,000 gems) is the trade money; 100 World Locks = 1 Diamond Lock, 100 Diamond Locks = 1 Blue Gem Lock. A forum post complains of too weak a sink; one guide links the long life of the game to more locks around and moving prices. https://growtopiawiki.com/w/World_Lock , https://growtopiawiki.com/w/BGL , https://growtopia.fandom.com/wiki/Gems
- Pixel Worlds: soft currency plus the more valuable Byte Coins, used in the store and the player exchange; third-party and player claims only on earning rates. https://store.steampowered.com/app/636040/Pixel_Worlds , https://steamcommunity.com/app/636040/discussions/0/3191359376168013929
- RuneScape Bonds and EVE PLEX: a paid item that players can trade for game money, as the official alternative to gold sellers; a critic notes richer players can still buy game wealth. https://www.cinemablend.com/games/RuneScape-Combats-Gold-Farming-With-Introduction-Bonds-59419.html , https://www.engadget.com/2011-10-16-eve-evolved-eve-isnt-the-only-game-with-plex.html
- Not found / not searched: Habbo's trading rules, trade-window anti-scam studies. The UI section below is the manager's design.

## Proposal: two currencies
- GEMS: every activity pays them (tavern guests too, instead of today's gold). Not tradeable. Buy packs, everyday shop items and upgrades, and GOLD.
- GOLD: the tradeable, hard-to-get money, shown as the physical pieces (copper 1 ... gold bar 500 and bigger). Got by buying it with a LOT of gems, by trading, and maybe with real money later. Buys limited items, Diamond Barrel membership, player goods.
- ONE WAY: gems -> gold only, never back, so bought gold cannot buy packs directly. (It could still buy pack items from players: review before selling gold for money.)
- This replaces Barrel Crowns / Kegs and moves today's tavern gold role to gems. It changes brief section 9 and the balance gates (today about 55 to 100 gems and 245 to 375 gold per hour): all prices need a new simulation.
- Sinks: limited items, membership, a small marketplace fee, cosmetic upgrades. Watch gold in circulation and typical prices.
- Server owns gems, gold, items, serials. Bot and alt-account limits (trade unlock level, rate limits), full trade log.

## Screens needed
1. Wallet: gems and gold; buy gold with gems (confirm); take out / put back gold pieces.
2. Trade request: a player's card with Trade, Block, Report.
3. Trade window: two sides, item slots + gold pieces, total gold, rarity and LIMITED serial on each thing, tap to inspect. Both press Ready; any change clears both; then a final summary with a short wait and a second Confirm.
4. Trade history.
5. Market stalls / player shop: set a price, search, recent sale prices, buy with confirm.
6. Limited shop: stock left (12 / 100), LIMITED mark, no countdown.
7. Diamond Barrel Club page.
Phone first (Samsung S24), 44 px touch targets.

## Order
Accounts -> server-owned inventory and ledger -> wallet + pieces -> trade window -> market -> limited shop and club. Real-money sales last, with their own owner decision (payments, privacy, refunds, tax, law, age).

## OPEN (owner)
Two currencies as above (guests pay gems)? Do everyday furniture and upgrades cost gems? Prices and rates: after a simulation.

## BALANCE PROPOSAL 1 (manager, 29 Nov; APPROVED by the owner 30 Nov: "yeah"; BUILT 30 Nov as ECON-1, SAVE 45; gold buying built but OFF (GOLD_BUY_ENABLED false), no gold UI beyond the wallet amount; progress in docs/PROGRESS-ECONOMY.md)
Owner: "the gems are a earn and spend kinda thing, just like growtopia were its only used in store or events, make the gems and gold balanced try to figure it out". Reading: gems are earned directly by playing (no selling to the game), cannot be traded or given, and are spent only in the store and at events. Buying gold is a store purchase.
Worked out from the current `npm run simulate` output by scaling (NOT yet run as new code; balance tests must be rewritten when built).

Rules:
- One everyday money, GEMS. Guests, tips and crypt run money pay gems: today's gold amounts, same numbers.
- Today's gem drops (blocks, harvest, fish, tree, mine, chest, kill, tavern gem tip, quest and Book gems) x4.
- Everyday prices (furniture, rooms, upgrades, potions, keys, fees): same numbers, now in gems. Start 100.
- Pack prices x8: Random Blocks 320, Basic Seeds 240, Common Clothes 600, Rare Clothes 1800.
- GOLD: bought in the store, 1 gold = 50 gems, one way (never back to gems). Then only traded or spent on limited items, the club (and a market fee as a sink).

Mixed hour in gems (new / level 3 / level 8): 466 / 570 / 785.
Shares (new / L3 / L8): guests 40/37/37 %, crypt 24/20/20, blocks 13/16/17, harvest 12/14/15, fish 8/7/5, mine 0/4/4, trees 3/3/2.
Pack time (new / L3 / L8): blocks 41/34/24 min, seeds 31/25/18 min, common clothes 77/63/46 min, rare clothes 3.9/3.2/2.3 h (today: 30/33/23, 19/24/18, 66/60/44 min, 3.8/3.1/2.2 h).
Gold at level 3: copper coin 1 = 50 gems (5 min), silver 10 = 500 (53 min), sack 20 = 1,000 (1.8 h), gold coin 100 = 5,000 (9 h), gold bar 500 = 25,000 (44 h). This is if every gem goes into gold.
Loops: old gem sources and pack prices both grow (x4, x8), so a pack gives back about 21% at most as gems; a bought dirt block (6) gives back about 0.8 gems, glass (27) about 2.4: closed. To prove in balance.test.ts: splicing, crafting, and focused block punching vs guests; anti-bot limits.
Risk: gold bought on client saves can be edited. Keep buying and trading gold OFF until the server owns the wallet.
Existing 3D saves when built: gems = old gold + 4 x old gems (SAVE bump + migration test).
