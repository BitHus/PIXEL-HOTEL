# PROGRESS ECONOMY (coder, 30 Nov; build of PLAN-3D-ECONOMY.md BALANCE PROPOSAL 1)

Design: Player.wallet.gems = the everyday money (every old gold flow now pays/charges gems, same numbers);
Player.wallet.gold = the new rare trade gold (starts 0; buyGold 50 gems -> 1 gold, one way, GOLD_BUY_ENABLED false).
Gem drops x4 by ONE multiplier GEM_DROP_MULT in shared/src/gems.ts (data amounts unchanged).
Internal run/tavern coin fields (run.bag.gold, mess.coins) keep their names; they bank as gems.

- [x] 1 config: GEM_DROP_MULT, START_GEMS, PACKS x8, GOLD_PRICE_GEMS, GOLD_BUY_ENABLED
- [x] 2 gems.ts multiplier + shared/src/goldBuy.ts (pure, tested), ledger reason buy_gold
- [x] 3 shared rules: gold -> gems (economy, farm, forge, hats, cellar, skills, bank, tavern, book, quests, newPlayer)
- [x] 4 SAVE 45 migration (gems = gold + 4 x gems, gold = 0) + test
- [x] 5 shared tests green (except balance.test.ts, step 6)
- [x] 6 balance.ts / balance.test.ts / simulate one-wallet
- [x] 7 client UI (HUD, catalog, confirm-buy, toasts, guide.json, quest texts), 2D + 3D
- [x] 8 npm run check (exit 0, 2802 tests) + headless 3D look 360x780 + 1280x800
- [x] 9 docs (NEWS, NOTES, CLAUDE.md 9, BRIEF 9, PLAN-3D-ECONOMY status)

Next step: none (ECON-1 done 30 Nov, uncommitted; manager commits). Open: gold buy UI (store) and its server, e2e run*.spec gold pokes.
