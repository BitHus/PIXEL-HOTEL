# RESEARCH: fun minigames and the claw machine (1 Dec 2026)

Supports docs/PLAN-FUN-MINIGAMES.md. Guard rails: CLAUDE.md 13, docs/RESEARCH-DROPS-RARITY.md.
Method: web search only (page fetching is blocked in this cloud session, so most facts are search
snippets). [memory] = my own recollection, unchecked. No number in the findings is invented; every
number in "APPLY" is a PROPOSAL to try. I did NOT identify "the YouTuber's game"; nothing here copies any game.
Not found by search: Roblox claw games, Animal Crossing claw, and player feedback on the minigames of
Travellers Rest, Moonlighter, Potion Craft, Good Pizza Great Pizza (said again where it matters).

## Sources
- C1 Killscreen "Get a Grip" (skill vs chance in claw machines): https://killscreen.com/get-grip
- C2 HK Consumer Council, claw machine complaints: https://www.consumer.org.hk/en/press-release/p-578-claw-machine-complaints
- C3 Patent US 8608171 (tamper resistance, two-level claw power): https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8608171
- C4 Patent US 4718667 (amusement device, skill requirement): https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4718667
- C5 Gadget Review, "claw machines are rigged" (anecdotal): https://www.gadgetreview.com/tiktoker-exposes-how-arcade-claw-machines-are-rigged
- M1 Clawee (live real claws, coins, VIP): https://apps.apple.com/gb/app/clawee/id1315539131
- M2 ClawCrazy (tokens, daily free tokens, mixed reviews): https://apps.apple.com/us/app/id1598114557
- M3 Prize Claw (free with ads, 60+ prizes, grab bundles): https://apps.apple.com/us/app/prize-claw/id434800417
- M4 Claw Machine Sim on Steam (200 prizes, FUN / REALISTIC mode): https://store.steampowered.com/sub/883991
- R1 ESRB "In-Game Purchases (Includes Random Items)": https://www.esrb.org/ratings-guide/in-game-purchases/
- R2 Reed Smith on ESRB and PEGI labels (Apr 2020): https://reedsmith.com/en/perspectives/2020/04/esrb-and-pegi-introduce-loot-box-warnings
- R3 PEGI notice: https://pegi.info/bg/node/67
- R4 CMS, loot boxes and gambling law (NL, BE; 2018 view): https://cms.law/en/int/publication/loot-boxes-a-treasure-trove-of-gambling-regulatory-issues
- R5 Xiao 2023, label compliance: https://eprints.whiterose.ac.uk/198224/1/rsos.230270.pdf
- D1 Dave the Diver, five things we adore: https://store.epicgames.com/news/dave-the-diver-five-things-we-adore
- D2 PC Gamer Best Design 2023: https://www.pcgamer.com/au/best-design-2023-dave-the-diver/
- D3 Shacknews review (QTE fishing gets dull): https://www.shacknews.com/article/136261/dave-the-diver-review-score
- D4 AV Club on the Dave loop: https://www.avclub.com/dave-the-diver-review-gameplay-loop-roguelike-fish-restaurant-management
- D5 Escapist (mechanics stop feeding each other later): https://escapistmagazine.com/?p=150532
- G1 Tampere PlayLab, minigames: https://blogs.tuni.fi/playlab/features/minigames-a-waste-of-time-or-a-delightful-diversion/
- G2 Game Developer, designing RPG minigames: https://www.gamedeveloper.com/design/designing-rpg-mini-games-and-getting-them-right-
- G3 itch.io devlog on minigames (skip, keep easy): https://itch.io/devlog/266717/minigames.amp

## 1. Claw machines in games: findings
Controls and fairness
- The skill lever is CONTROL. Patents treat full player control over claw position before the grab as what makes it a skill game; older machines gave no control over the closing [C4]. Killscreen's test: a game of chance is one where success is independent of player ability; skill must be a real input into the probability [C1].
- Real arcade claws hide unfairness in settings: a "two-level claw power" that grips, then drops the prize [C3]; operator settings and prize arrangement [C2, C4]; some machines have a "guaranteed grab" [C2]. Hong Kong's consumer council asks for disclosure of the parameters [C2]. An operator guide reportedly says to make the player feel they "almost had it" (the same near-miss logic as slots and gacha) [C1 snippet].
- The top fairness complaint in mobile claw apps is physics that feels cheated: "I got the claw directly on most of them but they STILL dropped" (App Store review, anecdote) [M1]. Other complaints: price per try (about $4, anecdote) and "not skill based like advertised" [M2].
- Not found: published tuning numbers (swing speed, grip %, session length) for any mobile claw. Controls, camera and sound below are [memory] / reasoning: phone claws use two buttons or a joystick plus a big DROP; a front view with a side view for depth; the claw sways a little and the prize wobbles; motor hum, a clack at close, a thud on release.
Monetisation (what exists)
- Live real-claw apps: free starter coins, daily free tokens, paid token bundles, a VIP pass for shipping and more machines [M1, M2]. Prize Claw: free with ads, extra grabs by video ad, paid grab bundles, 60+ prizes to collect [M3]. Steam sim: 200 prizes to collect and inspect, FUN or REALISTIC difficulty [M4].
- Common pattern: free entry + daily bonus + paid tokens = paid tries with a random-looking outcome. That is the pattern we avoid.
Gambling status (my reading, NOT legal advice)
- Paid tries + hidden odds + a prize with real or tradable value is gambling-adjacent. Dutch test (2018): chance decides the content AND the item can be transferred [R4]. Belgium (2018) counted loot boxes bought with real money or in-game currency, but not with gameplay-earned currency; commentators disagree and the status may have changed, recheck [R4].
- Rating labels: ESRB and PEGI show "In-Game Purchases (Includes Random Items)" for any purchase with a random element (packs, prize wheels, chests), since 13 Apr 2020 [R1, R2, R3]. Compliance is patchy [R5].
- Safest claw: tries earned in play, outcome by skill and visible rules, prizes visible, prizes cosmetic and not tradable for value.
Prize design
- Collectible sets with a "see all prizes" page are the norm [M3, M4]. Here: the Book tab.

## 2. Short skill minigames in cozy and management games
- Variety keeps a loop fresh: Dave the Diver is praised for the number of systems [D2, D4], but its button-mash minigames get dull after the first few times [D3], and later the mechanics stop feeding each other [D5]. Lesson: a rising skill ceiling, and every minigame feeds the main loop.
- Minigames are a change of pace; they must be fun alone, short and easy, or they get tedious [G1, G3]. Players like a skip option and another way to get the reward [G3]. Reward is usually progression, weighed against risk [G2].
- Repetition can stay fun when the action itself feels good even if solvable by rote [G3]; it annoys when it must be redone after completing [G3].
- Stardew-style quality tiers on a perfect result (silver / gold) are a no-money reward that works (RESEARCH-DROPS-RARITY S1).
- NOT sourced, only [memory]: Travellers Rest, Moonlighter, Potion Craft, Good Pizza Great Pizza and Overcooked share one recipe: a repeated micro-skill (timing, stacking, order memory) with a visible best score or star rating, where a better result gives a bonus that is not required. Bar games (bowling, darts, stacking) work because the next try is one tap away and failing is funny, not punishing.
- Why fun on the 10th time [reasoning]: a clear skill ceiling (perfect grip, strike, perfect pour), a personal best to chase, resets under 5 s, small variation (new layout, a guest's score to beat), no loss.

## 3. Mistakes to avoid
- Hidden win rate, weak-claw cycles, "guaranteed win after N tries" [C2, C3]: that IS gambling and players feel it [M1, M2].
- Paid tries, ad-for-tries, VIP passes [M1, M2, M3]: pay-to-play, plus the store label [R1].
- Daily-chore feeling: forced daily tokens, streaks, expiring offers (reasoning; matches CLAUDE.md 13).
- Mash minigames repeated every day [D3]; no skip [G3].
- Unfair physics: a visible good grab that drops [M1]. A grab that looks right must hold.
- Minigame cut off from the main loop [D5].
- Tradable prizes (turns a prize game into a payout machine; rarity never feeds a payout, RESEARCH-DROPS-RARITY).

## APPLY TO POCKETBARREL (all numbers are PROPOSALS to try)
### F1 Tavern Claw
- Controls (phone, one thumb): two steps. 1: drag a slider under the case for sideways x, release to lock. 2: slider again for depth z. Then a big DROP button (56 px). PC: arrows or drag, Space drops. A shadow and a guide line under the claw show where it lands (removes depth-guessing, the main frustration of real claws).
- Pure rule: result = f(claw x,z, prize positions). Success needs the claw centre inside a prize's GRIP RADIUS. Try: common 0.55 cell, rare 0.45, ultra rare 0.35, legendary 0.28 (cell = 32 px) from the prize centre; a neighbour touching a prong is a visible "blocked". Same input = same result.
- Grip is FULL strength: no weak claw. Inside the radius, the prize is lifted and delivered. Show the ring on a tap-hold on a prize ("inspect").
- Near miss: within 1.5 x radius the claw closes on the edge, the prize tilts or slides one step towards the centre (deterministic, 0.25 cell) with a soft "almost" chime. After 2 misses on the same prize the radius grows +0.05 cell; the panel says so (no hidden counters).
- Pile: 6 visible prizes (up to 10 later), layout from a seed (rng only for layout), fully visible before a token is spent. A "Prizes" list with rank colours and a Book tab "Claw prizes" (grey until won).
- Rank mix per refill: 3 common, 2 rare, 1 ultra rare. Legendary only as a stated "special pile" from a Book milestone, never by chance.
- Tokens: earned only: 1 per night card, 1 per commission filled, 1 per renown rank, +3 free tries a day (owner Q49). Try: no expiry, cap 20 stored, no gems, no money, not tradable.
- Session: one grab 8-12 s (aim 3-4, drop 3, lift and deliver 3). A tap skips the animation.
- Feel (reasoning): sway settles in 0.4 s, motor hum, clack on close, a pause at the top, the prize falls into a chute with a rank-colour burst. Common is quiet; rare and up gets a chime (as RESEARCH-DROPS-RARITY find moment). Settings toggle for sound and shake.
- Feeds: prizes are decor (appeal); the claw adds appeal; guests play and cheer (cosmetic). Night card, commissions and renown give tokens: tavern play -> token -> grab -> decor -> appeal -> guests.
- Duplicate prize = SPARE in the bag (like clothing spares), never deleted.
### F2 Mug Tower (feeds: pour skill, renown)
- Tap to drop a swinging mug; within 0.25 mug-width of centre is "perfect" (the stack steadies); more than 0.6 width off topples it. Swing = sine of time passed in. About 20 s a run; best height on the chalk board; every 5 mugs a guest cheers. Reward: a renown line, once per night; no tokens.
### F2 Barrel Bowling (feeds: night card, guest challenge)
- Swipe sets angle and power; 5 frames x 2 rolls, about 40 s. Deterministic from the swipe. A guest's score is shown BEFORE you roll. A strike adds a flourish line on the night card; 1 token for beating the guest, max 1 per night.
### Bard's Beat (feeds: guest mood, renown)
- 8-16 beat tune, 3 lanes, big windows (try +-120 ms good, +-60 ms perfect), no fail, only stars. Songs unlock by renown rank. Guests hum (cosmetic).
### Cellar Rats (feeds: cellar casks)
- 30 s, 6 holes, a rat shows 1.2 s, one tap each, misses only lower the clean score. A clean cellar keeps normal cask tips (protects income, adds none). Skip: auto-clean at a slower rate.
### Darts 2.0 (feeds: bar appeal, weekly best)
- One-thumb aim; a wobble shrinks if you hold steady 0.3 s; weekly best on the board.
- All: a skip or quick-finish [G3], a personal-best board (F3 chalkboard), never a random result, max 60 s.

## GUARD RAILS (make impossible)
- No stake: tokens, gems, gold or items are never wagered on an outcome; a try costs a token that is only earned.
- No hidden randomness in an outcome (rng for layout only); no pity, streak or weak-claw logic; every aid is stated in the panel.
- No purchase of tokens or tries (money, gems, gold, ad views); no "buy a try" offers, no pushing timers, no expiring streaks.
- Prizes visible before every try; the pool is shown.
- Prizes cosmetic, never feed a payout; claw prizes not sellable or tradable for gems or gold (server blocks it if trading opens).
- Server later: tokens and prizes via the ledger function; layout seed stored; the client sends x,z only, the server runs the same pure grab function.
- Kill switch in config (CLAW_ENABLED), like ROOM_DROPS_ENABLED.
- Store labels: with earned tokens only and no paid random item, the "Includes Random Items" label should not apply [R1-R3]; recheck if a pack, ad or purchase ever touches the claw.
- Phone: 44 px targets, one thumb, no pinch, skip on every minigame.

## OPEN QUESTIONS FOR THE OWNER (max 4)
1. Can claw prizes ever be traded between players, or are they bound to the player? (Advice: bound, so the claw never becomes a market.)
2. Free tries: a flat 3 a day plus earned tokens, or none (tokens from play only; avoids any daily-chore feel)?
3. May a legendary prize be winnable only via a Book-milestone "special pile" (advice), or never?
4. May guests play the claw for show (cosmetic only), or only the player?
