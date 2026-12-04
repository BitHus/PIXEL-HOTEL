# PLAN-TRADE-WORLDS: PLAYER-RUN TRADE HUBS (designer, 4 Dec 2026; ROADMAP "TRADING WORLDS"; docs only, nothing built)
Owner 4 Dec: "people should be motivated to make a trading world like the old days (Growtopia), a player driven game for that
part"; players see each other live in the square, the hotel and each other's rooms.
Sources: CLAUDE.md 3, 9 (trading, ledger, money rule), 13 (safety); PLAN-TRADE (window, anti-scam); PLAN-ONLINE-TEST-2ACC (S0-S6,
server pouch); PLAN-ONLINE-3D (O1-O9, L8 guests); RESEARCH-GROWTOPIA-PIXELWORLDS (1.5, 1.7-1.9, 1.12, ideas #19-#24); ROADMAP ONLINE
NEXT, TRADING WORLDS, R5-1 world types, R5-4, F8, F14, CS8, EC1, EC7, EC9, EC11, EC13, EC15. Patterns only, original art and words.
Every number below is a PROPOSAL (OWNER OPEN) and goes in shared/src/config/trade.ts or a new config/tradeWorlds.ts.

## 1. WHY THE OLD TRADE WORLDS WORKED (and what we take)
A Growtopia trade world was a MALL someone built: you typed a name, walked a corridor of vending machines and signs, a crowd stood
around, and the owner was known for it. Five things made people build one:
1. AN AUDIENCE: anyone could walk in by name, and crowds drew crowds (research 1.8: visiting was the whole growth engine).
2. SELLING WHILE AWAY: the vending machine kept working when the owner slept (1.9).
3. STATUS: the owner's name on a famous world, featured lists by category "trade" (1.7).
4. PLAYER-SET PRICES: no NPC price list; knowing prices was a skill and a reason to walk around and compare.
5. THE BUILD ITSELF: a pretty, readable mall beat an ugly one; decor was advertising.
What broke them (1.9, 1.11, 1.12), which we design OUT, not just forbid: drop trades and trust trades, look-alike swaps, casinos and
wagers, price control by players who bought trade money for real money, dupes, broadcast spam, begging, penalties worn as badges.

## 2. WHAT A TRADE WORLD IS IN OUR GAME
- NO NEW ROOM KIND at first. A trade world = a VISITABLE place a player already owns, tagged with the WORLD TYPE "Trade" (R5-1).
  First visitable place = the hotel SUITE (VISITABLE_KINDS = ['hotel']); the LAND / realm joins with O9. The TAVERN stays closed to
  visitors (owner 19 Nov) unless the owner lifts D2; a trade hub never needs it (the tavern is the solo heart, the hub is social).
- Later (slice TW9) a dedicated MARKET HALL room (kind 'market', bought for gems, 3 levels like other rooms) for players who want
  their suite to stay a home. Recommended only after the suite version proves people build hubs.
- THREE LAYERS OF "MARKET", from fixed to free:
  a. CASTLE SQUARE = NPC stalls, fixed prices, basics (live; PLAN-CASTLE-SQUARE). Never competes with players on rare things.
  b. TRADERS' ROW on the square (CS8): a few rented player stalls where everybody already walks. Small, a shop window.
  c. TRADE WORLDS = the player's own place: as many stalls as the room holds, own decor, own name on the list. The big one.
- PRESENCE: the same socket hub as S1 (server-owned positions, full path once, cap per space). A visited room becomes a LIVE SPACE
  (TW2): host and visitors see each other walk, sit, emote, chat (S3 rules), tap an avatar for the F8 card with Trade. Space cap
  12 in a suite, 25 on the square and in the hotel lobby (PROPOSAL); a full room shows "Full, try again" and its count on the list.
- THE HOST DOES NOT HAVE TO BE HOME for visitors to enter an Open / Listed room and use stalls (the room is served from the host's
  last accepted cloud save, as S2 does). The 2-person window needs both present, by its nature.

## 3. WHAT MAKES A PLAYER WANT TO BUILD ONE
1. BE FOUND: THE TRADE WORLDS LIST. Worlds panel gets a tab "Trade worlds": name (the owner's public name + an optional filtered
   title from a FIXED word list at first, free titles only after moderation exists), people inside now, stall count, the host's
   trader badge, a "selling" strip of up to 4 item icons taken from its stalls. Sort: people inside, then recently restocked, then
   a daily shuffle so new hubs get seen (never "richest first"). Search by item: "who sells turnip seeds" lists hubs with that item
   in stock (TW6; the single strongest reason to keep a stall stocked).
2. SELL WHILE AWAY: VENDING STALLS (section 5). The owner sets the price; coins / items wait in the stall till collected.
3. SIGNS AND PRICE BOARDS (section 6): "Buying / Selling" boards built from item pickers, so the hub explains itself with no chat.
4. DECOR COUNTS: the room's existing STARS and appeal show on the list entry and over the door. A MARKET CHARM score (appeal of
   placed decor, capped, the same halving rule as tavernAppeal) gives small visible perks only: a nicer door banner, a list frame.
   It never changes prices, fees or stock limits (no pay-to-rank: decor is earned in play, and still only cosmetic).
5. REPUTATION: TRADER BADGES (section 8) on the F8 card and next to the hub name: counted from finished, unreported trades and
   stall sales. Earned only, never bought, never lost by being poor.
6. FOOTFALL REWARDS, COSMETIC ONLY: visitor counter plaque ("1,000 guests"), a guest book furniture piece (fixed phrases), badge
   steps at 10 / 100 / 1,000 unique visitors. NO gems, gold or items per visitor (that would be a faucet farmed with alts).
7. MARKET OF THE WEEK (R5-4, after moderation): staff shortlist first, votes later; winner gets a trophy furniture piece + a week
   at the top of the list. Needs a named moderator.
8. MARKET FURNITURE as a build set: stall counters, awnings in dye colours, crates, hanging signs, lantern rows, a weighing scale,
   rope posts. Crafted and from packs (tradeable themselves), which gives early hubs something to sell.

## 4. TRADE ETIQUETTE, BUILT INTO THE PIECES (no rules page needed to trade safely)
- A hub can set HOUSE RULES from a fixed list shown at the door (max 3): "Stalls only, no trade requests", "Ask before you trade",
  "Gifts welcome". "Stalls only" really blocks trade requests in that room (the button is greyed for visitors).
- Trade requests: one tap Decline; 3 declined from the same player in 10 min = 10 min cooldown; Block stops them for good (S5).
- No broadcast tool, no megaphone, no world-wide shout, no PMs (CLAUDE.md 13). Being found = the list and item search, nothing else.
- Phrase wheel gets a TRADE row: "Selling", "Buying", "What do you want for it?", "Too much for me", "Deal", "No thanks", "Thank you".
  With the picker boards this lets a trade happen with zero free text (works for accounts without free chat, and across languages).
- Host tools: Kick (the visitor cannot re-enter for 10 min), Block, Close the door. All quiet: the kicked player only sees "The
  room closed for you". Penalties are never visible to others (research #29).
- No AFK-for-reward: nothing pays for standing in a hub.

## 5. VENDING STALLS (player-set prices; = EC9 made concrete)
- A STALL is furniture (1 x 1 counter, onSurface goods show on top; original art). Placed in a Trade-tagged visitable room, or
  rented on Traders' Row. Each stall holds ONE item kind, a stock count, and a price.
- TWO PRICE KINDS, so stalls can ship before the server wallet:
  - BARTER (pre-EC1, TW4): "N of item X for M of item Y", both from the POUCH allowlist. No money exists in it.
  - GOLD (after EC1 + EC5, TW7): "N of item X for G gold". GOLD is the trade money (CLAUDE.md 9 MONEY RULE); GEMS are NEVER a stall
    price and never move between players (keeps every gem faucet out of player trade and gold rare).
- THE ANTI-SCAM RULES LIVE IN THE STALL (research 1.9, idea #21):
  - Only the owner sets price and stock. Any price or item change CLOSES the stall for STALL_WARMUP_MS 15 s and shows a "price
    changed" ribbon to everyone in the room for 60 s (old price struck through).
  - The buy sheet opens with quantity 0; the buyer raises it; a CONFIRM card shows the item card (icon, rarity colour name, rank,
    serial if limited) and the full price in words ("You give 3 gold. You get 12 oak planks."). The buy carries the stall VERSION
    the buyer saw; a stale version is refused ("The price changed, look again").
  - One atomic server transaction per buy: buyer pays, item moves, earnings land in the STALL TILL (not the owner's wallet), two
    ledger rows (reason 'stall_buy' / 'stall_sale', same sale id), one `stall_sales` row. Sold out = the stall shows "Empty".
  - Stock is ESCROWED in the stall (out of the bag; cannot be traded elsewhere). A stall must be emptied (stock + till) before it
    can be picked up; picking up the room's last copy of a look-alike never swaps what a buyer confirmed (version check).
  - Refused in stalls: noDrop items, legendary while TRADE_LEGENDARY_ENABLED is false, unknown ids, anything per-item switched off.
  - No "mystery" stalls, no random outcome, no stall that pays out on chance: one visible item, one visible price (no casinos).
  - Max per sale STALL_MAX_PER_BUY (PROPOSAL 1 stack) and a price range per item: floor 1, ceiling = 50 x baseValue in gold terms
    (PROPOSAL) so a fat-finger "1 gold for a legendary" or a 999,999 laundering price cannot be set; outside the range = a calm
    refusal with the range shown. A price under 1/3 of the 7-day median (when EC15 has one) asks the OWNER "Sure? Far below usual".
- COLLECTING: the owner taps the stall: "Collect" moves the till to the wallet / pouch in one ledger row ('stall_collect').
  A "while you were away" card on return lists sales (item, count, earned). No push notifications, no timers to come back.
- FEE (a sink, section 9): taken from the seller's side at the sale, shown on the price sheet BEFORE listing ("You get 9.5").

## 6. SIGNS AND PRICE BOARDS
- WANTS / HAS BOARD (wall item): up to 6 rows, each built with pickers: [Buying | Selling] [item] [count] [for] [item or gold]
  [count]. No free text at all, so it ships without chat moderation and is readable at a glance. Tap a row = the item card + "Find
  the stall" (the camera peeks to a matching stall in this room, the existing guide-peek).
- HANGING SIGN (decor): one emblem from the stall-emblem family (seedling, anvil, hat ...) + a colour: marks an aisle. No text.
- TITLE SIGN over the door: the hub title (fixed word list: "<Name>'s" + [Seed | Block | Hat | Fish | Ore | Brew | Odds & Ends]
  + [Market | Stall | Bazaar | Corner | Row]). Free titles = later, behind the chat filter + report + a reader.
- TOWN PRICE BOARD (on the castle square, EC15): median price per item over the last 7 days from `trades` + `stall_sales`, only
  for items with at least 5 sales by at least 3 different sellers (thin markets show "too few sales": no fake price from 2 alts).
  Shows a number, never a "hot / rising" pressure label.

## 7. SCAM PROTECTIONS (summary; the first six already exist as rules in shared/src/trade.ts)
1. ONLY TWO WAYS items change owner: the trade window (both lock, 2 s relock, 3 s countdown, both accept the SAME version) and a
   stall buy (version + confirm). Floor drops in another player's place return to the dropper (PLAN-TRADE 2). No gifts by mail.
2. See what you get: item card, rarity colour, serials; look-alike swap refused; value-gap warning (3x and 50 gems apart).
3. Stall rules of section 5: warm-up, quantity 0, confirm card, version, escrow, price range.
4. No wagers: no stake on any minigame; the window and stalls refuse while a minigame block runs in that room (research #23).
5. New accounts: no trades, no stalls, no listing for 3 days (TRADE_NEW_ACCOUNT_MS); guests (L8) never trade, never list, cannot
   enter trade worlds' stalls (they may look around only if the owner allows guests in live spaces at all; recommended: no).
6. Report on the "Trade done" card, on a stall, on a hub (kinds: scam, selling for real money, bad build, bad name); admin
   reversal within 24 h while the items are still there (S6B); `audit` conservation run daily; freeze account; kill switches.
7. "Staff never asks for your password or items" trust card + trade school (GX6 / FGT8) shown once before the first trade.
8. Real-money trading: report kind 'selling'; contact details and links already refused by the chat filter; nothing in the game
   can settle a real-money deal safely (no gifts, value-gap warning logged), and one-sided trades between the same pair are a
   watch signal (EC15), reviewed by a person, never auto-punished.
9. Hub hand-over scam: a room / hub can NOT be sold or transferred in v1 (no "world key"). Co-owners / helpers = later (#20).

## 8. REPUTATION AND BADGES
- TRADER BADGE on the F8 card + list entry, 5 steps (PROPOSAL): Peddler 10, Stallholder 50, Merchant 200, Market Master 1,000,
  Guild Trader 5,000 = finished deals (trades + stall sales) with DISTINCT partners counted at most 3 a day each (alts and
  ping-pong trades add nothing). Never shown as a number of coins or wealth; no "richest" board ever.
- FAIR DEALER mark: 50 deals in a row with no upheld report. An upheld report removes the mark quietly (no visible penalty badge).
- NO player-to-player star ratings or reviews in v1 (brigading, bullying, needs moderation). Recommended: never as free text.
- Hub badges: visitors 10 / 100 / 1,000 (unique accounts older than 3 days), "Open 30 days", Market of the Week trophy.
- All of it is display only: no badge unlocks lower fees or bigger limits except the plain account-age gate.

## 9. ECONOMY GUARDS
- REAL MONEY NEVER BUYS GEMS OR PACKS (CLAUDE.md 13), and never gold, stall slots, list position, badges or fee cuts. A test in
  shared pins that no purchase path exists (EC13 visibility table).
- GEMS NEVER MOVE BETWEEN PLAYERS. Trade money = GOLD (1 gold = 50 gems, one way, GOLD_BUY_ENABLED after EC1, daily buy cap EC5,
  account-age gate). Gold never buys gems back (balance gate exists).
- ONE LEDGER: every stall and trade change goes through the server's applyServerChange (pouch now, EC1 bag later) in ONE SQLite
  transaction with its ledger rows; conservation audit (sources - sinks = holdings) daily and in tests; no piece held twice.
- FEES AS A SINK (gold leaves the game):
  - STALL SALE FEE 5% of a gold price, rounded up, min 1 (PROPOSAL; Pixel Worlds' exchange took 5%). Barter stalls: no fee (no
    money exists pre-EC1); after EC1 a flat listing fee in gold per barter listing (PROPOSAL 1).
  - TRADERS' ROW RENT: gold per day for a stall on the square (PROPOSAL 2 a day, paid up front, max 7 days, no auto-renew debt).
  - MARKET HALL room price and upgrades (gems, like other rooms): an EC10 sink.
  - The direct trade window stays FREE (a fee there pushes people to trust trades).
  This also gives gold a use of its own (research problem 7).
- LISTING LIMITS (PROPOSALS): stalls per room 6 / 12 / 20 by room level; stalls per account 20 across all places; one Traders'
  Row stall per account; stock per stall 1 stack kind, max 10 stacks; stall buys per buyer 40 a day (TRADE_DAILY_MAX stays 20 for
  window trades); listings change at most once per 15 s (the warm-up) and 30 times a day per stall.
- ANTI-HOARD / ANTI-CORNER: ratio alarms, never absolute wealth alarms (research AVOID 5): one account holding > 30% of an item's
  traded supply, a price moving > 3x the median in a day, a pair trading one-sidedly: each raises a line in the admin digest.
- SOURCES STAY CLOSED: a received item is no Book find, no xp, no renown, no commission hand-in credit for 24 h (PROPOSAL; stops
  buying commission items to farm gems: commissions pay gems, and that would turn gold into gems). Balance gate: "trade never
  raises gems per hour" in balanceFaucets with trade bots in `npm run simulate` (EC4 left-over).
- NPC FLOOR AND CEILING: basics stay buyable at the castle square at fixed prices, so no player can corner turnip seeds; the Basic
  Seeds pack brake (EC8) is the same for everyone. Player markets matter for RARE things: splice results, pack spares, limited
  event pieces (L4), crafted market furniture, fish records, dyes.
- KILL SWITCHES without a restart: PB_TRADE, PB_STALLS, PB_TRADE_LIST, per-item trade switch; OFF cancels open windows, freezes
  stalls (stock and till stay safe and collectable).

## 10. WHAT WORKS WITH THE POUCH, WHAT WAITS FOR EC1
| Works after S5 with the server POUCH (allowlist items only) | Waits for EC1 (server owns wallet + the whole bag) |
|---|---|
| World type tag, Trade worlds list, live rooms (TW1-TW2) | Gold prices, fees, rent (needs the server wallet + EC5) |
| Wants / Has boards with pouch items (TW3) | Stalls selling normal bag items (seeds, blocks, clothes, furniture) |
| BARTER stalls, pouch items both ways (TW4) | Item search over all items, the town price board with real medians (EC15) |
| Trader badges from pouch trades (TW5) | Market Hall room (a GameState room: server must own rooms to stall in it safely) |
| Reports, reversal, audit (S6) | Dropping the tester gate; Traders' Row for everyone |
Why the wait: a client-owned save can be edited, so any item that leaves the local bag for another player would be a dupe source
(PLAN-ONLINE-TEST-2ACC section 1). Nothing local ever enters a stall before EC1. No exceptions for "small" items.
One soft bridge is safe before EC1: DISPLAY. A Trade-tagged suite can show stall furniture and boards as DECOR built from the local
save (no stock, "Opens with online trading") so players can already build and decorate their hub solo (TW0).

## 11. PHONE UX (360 x 780 first; UI-REFERENCE, HUD owner rules: no new HUD buttons)
- ENTRY: Worlds (corner stack) -> tab "Trade worlds". Rows 56 px: emblem, name, people-inside pill, 4 selling icons, badge. One
  search field (item picker, not a keyboard, by default). Tap = go. No new HUD button anywhere.
- IN A HUB: tap a stall = a bottom sheet sliding UP like the inventory (never a centre modal over the room): item card on top,
  price line, a stepper (- / + at 44 px, starts at 0, "Max"), one wide Buy button that turns into the confirm card in place
  (same sheet, the button moves to the opposite side so a double tap cannot buy by accident), then a "Bought" toast + fly-to-bag.
- OWNER: tap the own stall = the same sheet with tabs Stock / Price / Till. Stock = tap bag items to add (as in the trade window);
  Price = picker + stepper, the fee line under it; a 15 s ring on the stall while it warms up. Collect = one tap.
- BOARDS: tap = a card with the rows at reading size; edit with pickers only. In the world they show icons + numbers, no small text.
- TRADE WINDOW on a phone: the existing two-column window, stacked "Yours" over "Theirs" under 400 px wide, lock / accept in the
  thumb zone, the countdown on the button itself (PLAN-TRADE). Request card slides DOWN from the top like chat, one tap Yes / No.
- CROWDS: name plates only for the 8 nearest avatars, the rest dots (ST3-3); other avatars never block a tap on a stall (tap
  priority: stall > avatar when both are under the finger, interact.ts PRIORITY); a "People here" list in the chat pull-down gives
  a 44 px row per player for Trade / Mute / Report when the room is packed.
- Budget: a hub of 20 stalls + 12 avatars must stay inside the room budget (stall = one batched model + one atlas icon for goods).
- Texts at reading pace (text.ts readingMs); every price in words on the confirm card; colour is never the only signal.

## 12. THE MINIMUM FIRST SLICE AFTER S5
TW1 + TW2: tag your suite "Trade", it appears on the Trade worlds list with the people inside, and visitors and host see each other
LIVE in the room and can open the S5 trade window there. No stalls yet. That alone recreates the old-days core (a named place
people gather to trade), reuses S1 (hub), S2 (room view), S3 (chat), S5 (window), adds no new item or money path, and tells us
whether testers actually gather before we build vending. TW0 (decor stalls + boards, solo) can ship before it at any time.

## 13. SLICES (each behind a flag that defaults OFF; server first on deploy; testers only until the owner says so)
| # | What | Size | Layer | After | Owner Q |
|---|---|---|---|---|---|
| TW0 | MARKET FURNITURE SET R1 as plain decor (counter, awning, crate, hanging emblem sign, rope post) + R5-1 world TYPE tag on own rooms (stored, shown on the own Worlds card). Solo, no online. SAVE bump (Room.worldType). | M | shared+three+art | now | Q1 |
| TW1 | TRADE WORLDS LIST: server `rooms.world_type`, listed rooms with type Trade on a Worlds tab (name, fixed-word title, people inside); house rules at the door. Flag PB_TRADE_LIST. | M | server+shared+three | S2, S3 | Q2, Q3 |
| TW2 | LIVE ROOMS: a visited suite is a socket space (S1 hub: walk, sit, emote, chat, F8 card, Trade request); cap 12; Kick / Block; "Stalls only" rule. | L | server+three | S1, S2, S5 | Q4 |
| TW3 | WANTS / HAS BOARD + TRADE phrase row (pickers only; pouch items first). Server keeps the board rows with the room share. | S-M | server+shared+three | TW1 | no |
| TW4 | BARTER STALLS on pouch items: stall escrow, version, warm-up, confirm, `stall_sales`, ledger reasons stall_buy / stall_sale / stall_collect, away card, report. shared/src/stall.ts pure rules + conservation test FIRST. Flag PB_STALLS. | L | shared+server+three | TW2, S6 | Q5 |
| TW5 | TRADER BADGES + hub visitor badges (server counts, distinct-partner rule), shown on F8 and the list. | S-M | server+shared+three | TW1, F8 | Q6 |
| EC1 | (existing) server owns wallet + bag. Everything below waits for it. | L | server+shared | - | - |
| TW6 | STALLS FOR ALL BAG ITEMS + ITEM SEARCH on the list ("who sells X"), listing limits, per-item switch. | M | server+shared+three | EC1, EC7 | Q7 |
| TW7 | GOLD PRICES + FEE SINK + price range + below-median warning; balance gates + trade bots in simulate. | M | shared+server+three | EC1, EC5 | Q8 |
| TW8 | TOWN PRICE BOARD (EC15 medians, thin-market rule) + admin digest alarms (corner, one-sided pairs). | M | server+three | TW7 | no |
| TW9 | MARKET HALL room (kind 'market', gems, 3 levels, stalls 6 / 12 / 20) + TRADERS' ROW rent stalls on the square (CS8). | L | shared+server+three+art | TW7 | Q9 |
| TW10 | MARKET OF THE WEEK (staff pick first), free hub titles, co-owner / helper access. | M | server+three | named moderator | Q10 |
Order: TW0 now (solo, harmless) -> [S0..S5 online lane] -> TW1 + TW2 -> TW3 -> TW4 -> TW5 -> EC1 -> TW6 -> TW7 -> TW8 -> TW9 -> TW10.
Tests first for every rule (shared/src/stall.ts, tradeWorlds.ts): version refusal, warm-up, escrow, price range, fee rounding
never mints or loses a coin, distinct-partner badge count, conservation over buy + collect, kill switch freezes safely.

## 14. OWNER QUESTIONS (recommendation first)
- Q1 What is a trade world? RECOMMENDED: your SUITE (later your land) with the type tag "Trade"; a separate Market Hall room only
  later (TW9). Alternative: a new market room from day one (more work before the first test).
- Q2 Hub names on the list. RECOMMENDED: public name + a title from a fixed word list; free titles only with a named moderator.
- Q3 List order. RECOMMENDED: people inside, then recently restocked, with a daily shuffle; never by wealth or paid position.
- Q4 Tavern as a trade place? RECOMMENDED: no, keep the 19 Nov scope (suite / land / market hall only); the tavern stays yours.
- Q5 Stalls before the server wallet? RECOMMENDED: yes, BARTER stalls on pouch items for testers (TW4), to test the vending rules
  early. Alternative: wait for EC1 and ship gold stalls only.
- Q6 Badge steps 10 / 50 / 200 / 1,000 / 5,000 deals with distinct partners (max 3 a day each)? RECOMMENDED: yes; no star ratings.
- Q7 Limits: stalls per room 6 / 12 / 20, 20 per account, 40 stall buys a day? RECOMMENDED: yes as start numbers, tune from data.
- Q8 Money in player trade. RECOMMENDED: GOLD only (gems never move between players), stall fee 5% (min 1), trade window free,
  price ceiling 50 x baseValue. Alternative: gems as a stall price too (simpler to read, but every gem farm becomes a trade farm).
- Q9 Traders' Row rent 2 gold a day, one stall per account, max 7 days? RECOMMENDED: yes, after hubs exist.
- Q10 Who is the named moderator / report reader (= D3, Q97)? Free chat in hubs, free titles and Market of the Week wait for it.
- Q11 Guests (L8) in live trade rooms. RECOMMENDED: no entry until they upgrade (no social reach for guests).
Already decided, not asked again: all items tradeable once the server owns them, real money never buys gems or packs, no money in
the first trade window, claw prizes bound, drop parties only in your own realm, no PMs, kill switches and ledger for everything.
