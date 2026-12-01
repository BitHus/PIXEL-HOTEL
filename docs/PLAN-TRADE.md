# PLAN: THE TRADE WINDOW (owner 1 Dec night: "like Growtopia and Pixel Worlds")
Our own look and words; patterns only. Owner rules: ALL items tradeable once the server owns items (pack contents too), real money
never buys gems or packs, claw prizes bound for now (noDrop), drop parties only in your own realm, no gems or gold in the first window.
Sources: PLAN-ONLINE P4/P5, PLAN-ONLINE-3D, RESEARCH-GROWTOPIA-PIXELWORLDS (#21-25), RESEARCH-DEEP-GROWTOPIA (GT7 audit),
RESEARCH-DROPS-RARITY (no drop trade), RESEARCH-HABBO 1.3/1.5 (look-alike scam, casinos). Rules: shared/src/trade.ts (+ config/trade.ts).

## 1. THE FLOW (one window, two columns)
1. REQUEST: A asks B (wrench / tap on the player, later). B sees "A wants to trade" with Yes / No. No answer in 30 s = the request ends.
2. OPEN: both see the window: YOUR OFFER left, THEIR OFFER right. Tap a bag item to add one (a stack: one per tap, or a number);
   the minus takes one out. Up to 12 lines a side (a line = one stack, one spare clothing kind, or one furniture piece).
3. LOCK: each side locks its offer ("I am done"). Nobody can lock in the 2 s after ANY edit (no blind last-second swap).
4. COUNTDOWN: when both are locked a 3 s countdown runs ("check both sides"); Accept is greyed with the seconds on it.
5. ACCEPT: after the countdown both press Accept. The trade is DONE only when both accepted the SAME version of the window.
6. SWAP: one atomic swap (section 3). Both get a "Trade done" card listing what came in and what went out.
- ANY offer change (either side) unlocks BOTH, clears both accepts and stops the countdown; the change is highlighted on the other side.
- Cancel any time before done (closing the window, leaving the room, a disconnect = cancel). Idle 5 minutes = closed.
- Gems and gold stay out of v1 (owner). Later a gem line comes in as one more line kind with the same rules.

## 2. ANTI-SCAM RULES (built into the rules, not just the terms)
- NO DROP TRADING: items never move between players on the floor. A drop in someone else's realm goes back to the dropper
  (RESEARCH-GROWTOPIA #22); "drop first, I pay after" has no support. Drop parties only in your own realm (owner).
- SEE WHAT YOU GET: the other side's lines show the icon, the name in its rarity colour (ui/rarityName.ts) and the amount;
  a tap opens the item card (rank, worth, made from / used in / found in).
- VALUE GAP WARNING: one side worth 3x the other and at least 50 gems of baseValue apart = a warning line; one side empty = "this is a
  gift". A warning, never a block (gifts to friends stay allowed).
- NO LOOK-ALIKE SWAP (the Habbo trophy scam): once anyone has locked, an edit that takes an item out and puts in a DIFFERENT item with
  the same name or the same icon (a reserve ale for a plain ale) is REFUSED; the player must take it out and the other side re-checks.
  Every other edit is allowed but unlocks both and is highlighted.
- BOUND ITEMS: noDrop items (claw prizes) and unknown ids are refused; legendary items are refused at first (TRADE_LEGENDARY_ENABLED).
  Only things in the BAG trade (placed furniture must be picked up first; nothing on taps, stash, casks).
- NEW ACCOUNTS: no trading for the first 3 days (also stops "new account as a warehouse"). DAILY CAP: 20 finished trades a day.
- NO WAGERS: the window refuses trades in a realm while a minigame block runs there (RESEARCH-GROWTOPIA #23; with realms).
- NO FINDS FROM TRADES: a received item is no Book find and gives no xp (ledger reason 'trade' is a no-find reason), so trading
  back and forth farms nothing.
- AUDIT: every trade writes one 'trade' ledger entry per side with the trade id and the partner; the server keeps a trades table
  (both offers, both versions, times) and a report button on the "Trade done" card. GT7 conservation audit (sum of sources - sinks =
  holdings) runs over both ledgers.

## 3. THE SERVER LATER (P5: the server owns items)
- The session lives on the server; clients send actions ({ t: 'trade_offer' | 'trade_lock' | ... , version }) and draw the state it sends
  back. An accept names the window version it saw; a stale version is refused.
- ESCROW: while locked the offered things are held (cannot be used, dropped or placed elsewhere); a cancel frees them.
- SWAP: applyTrade(stateA, stateB, session, at) checks both offers again and returns both new states, ONE applyChange per side
  (reason 'trade'); the server writes both saves and both ledger rows in ONE SQLite transaction (all or nothing).
- Kill switches: TRADE_ENABLED (all trades), later a per-item trade switch; economy watch (median price per item, alarms).
- Received furniture gets a new uid in the receiver's save (the ledger note keeps the trade id for the audit trail).

## 4. SLICES
1. DONE (1 Dec): shared/src/trade.ts pure rules + tests (state machine, validation, gates, value gap, look-alikes, applyTrade with a
   conservation test) and the 3D window against a LOCAL TEST PARTNER (?tradetest, Menu tile "Trade (test)"; the partner mirrors your
   offer, nothing changes hands).
2. With the HUD drawers: a Trade entry in the player card / inventory drawer (still test-only until P5).
3. P5: server sessions, escrow, the transaction, the trades table, report button, TRADE_ENABLED on for testers.
4. Gems line (owner says when), per-item trade switch, economy watch, legendary unlock.
5. Later (owner): market stall with the vending anti-scam rules (RESEARCH-GROWTOPIA #21).
