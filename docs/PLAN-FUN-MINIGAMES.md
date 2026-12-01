# PLAN: FUN MINIGAMES (cloud manager, 1 Dec 2026)

Owner, 1 Dec: "We need fun things in the game, like the claw machine minigame from a well-known YouTuber's mobile game."
Patterns only: a claw machine is a common arcade idea; our machine, its art, prizes and names are ORIGINAL (CLAUDE.md 1, 12).

## 0. Rules every minigame here follows (already decided elsewhere)
- NO GAMBLING (CLAUDE.md 13, PLAN-BUILD-ORDER "Do not copy": prize wheels, random recyclers, wagers; owner Q28 "never dice or chance games"; Q47 no-chance prize rule): the result depends on SKILL, the prizes are VISIBLE before you play, there is no hidden roll, and no gems, gold or items are staked.
- WHAT IT FEEDS (MANAGER RULE, Q46): every minigame gives the tavern something (decor, appeal, renown, a guest moment).
- Phone first: one thumb, 44 px targets, playable in 20-60 s, no timers that push you to buy.
- Rules pure in shared/ (time and rng passed in; rng only for prize LAYOUT, never for the outcome of a skilled grab).

## 1. THE TAVERN CLAW (the owner's request) [OWNER: payment, see questions]
A furniture piece for the tavern (placeIn 'shop', 2 x 1 cells, glass case on a wooden cabinet). Tap it: a close-up panel.
- Inside: 6-10 visible prizes lying in a pile (3D, physics-light). Prizes = small CUTE DECOR only (plush mascots, mini mugs, tiny banners, sticker-like wall pieces, toy blocks), ranked common..legendary with the rarity names (silver / gold / rainbow). Never gems, never gear.
- Play: move the claw left/right with a slider or drag (one axis, then the second axis on a second press, or one 2D drag on PC), press DROP. The claw goes down, closes, rises.
- Skill, not chance: the grab succeeds when the claw's centre is within the prize's GRIP ZONE (bigger for common, smaller for legendary) and the claw is not touching a neighbour; a near miss nudges the pile (visible, deterministic) so the next try is easier. No hidden "payout rate", no weak-claw cycles (that is what makes real claws gambling).
- Price per try: TAVERN TOKENS (see owner question 49): earned, never bought: 1 per night card, 1 per commission filled, 1 per renown rank, 3 free tries per day. No gems by default.
- Refill: the case refills at the daily reset with a new visible pile (rng = layout only). A "guaranteed" pity is not needed because nothing is random about a grab.
- Tavern use: a placed claw adds appeal; guests sometimes walk to it and play (a little cheer when they "win": cosmetic only), so the tavern feels alive; prizes become decor for the tavern and the Book gets a "Claw prizes" tab.
- Files (proposal): shared/src/claw.ts (+ test: grip zones, nudges, token spend, daily pile from a seed), shared/data/clawPrizes.json, client/src/three/tavern/claw3d.ts (panel scene, own small renderer view), furniture.json 'claw_cabinet'. SAVE bump (tokens, pile, prizes won).

## 2. MORE ORIGINAL FUN, same rules (manager's own ideas; ranked by fun per effort)
1. BARREL BOWLING (S-M): a bowling lane piece in the tavern; roll a small barrel at 6 tankards by swipe; score only; a chalk scoreboard shows your best; guests challenge you sometimes (their score is shown before you roll). Feeds: appeal + a renown bonus line on the night card for a strike (no money).
2. MUG TOWER (S): stack mugs on the bar as high as you can by timing taps (the stack sways); best height on the board; a tall tower makes guests cheer. Pure timing, fits the pour skill.
3. CELLAR RATS (S-M): a whack-a-mole style cellar mini-round (original look: soft cartoon field mice with tiny hats) that clears "nibbled" casks; skill only; a clean cellar gives the casks' normal tip back (no extra money).
4. BARD'S BEAT (M): the bard stool / music box plays a short tune; tap with the beat for a perfect song; guests hum along; best streak on the board.
5. DARTS 2.0 (S): the darts piece exists (score only): add a one-thumb aim + power swipe and a weekly best.
6. SKY-BLOCK RACE (M, with the block world plan): a tiny parkour lane of your own blocks with start and finish blocks and a best time (ROADMAP K4 parkour kit; needs the jump in PLAN-BLOCKS-CUBIC).

## 3. Build order (proposal; slots into PLAN-BUILD-ORDER wave 2 after 2.4, as 2.16-2.18)
- F1 Tavern Claw (after owner questions 49-50): rules + data + 3D panel + one cabinet model. M.
- F2 Mug Tower + Barrel Bowling (score only, no tokens needed). S-M each.
- F3 the minigame board: one chalkboard piece listing your bests; guests react. S.
- F4 Cellar Rats, Bard's Beat, Darts 2.0, Sky-Block Race (after the block world slice B3). S-M each.

## 4. Owner questions (also in docs/OWNER-DECISIONS.md part I)
49. Claw tries cost TAVERN TOKENS earned in play (night card, commissions, renown ranks) + 3 free tries a day, NEVER gems? AANRADER: ja (keeps it far from gambling).
50. Claw prizes = cute decor only (plush, mini mugs, banners, toy blocks), ranked, visible before you play, no gems or gear? AANRADER: ja.
51. Also build Mug Tower and Barrel Bowling (score only) as the next small fun games? AANRADER: ja.
</content>
</invoke>

## 5. RESEARCH (1 Dec 2026): docs/RESEARCH-FUN-MINIGAMES.md
- Skill is the legal and design lever: full control before the grab, no weak-claw cycles (Killscreen, patents, HK consumer council).
- Real claw apps sell tokens or grabs: paid tries + random outcome, which we avoid. ESRB/PEGI label random paid items since Apr 2020.
- Controls proposal: two-step slider (x, then depth) + shadow line + big DROP; grip radius per rank (0.55 / 0.45 / 0.35 / 0.28 cell, proposals), deterministic near-miss nudge.
- Tokens earned only, non-expiring, cap 20 (proposal); prizes cosmetic, bound, visible, a Book tab.
- Minigames stay fun when short, skippable, with a personal best and a feed into the main loop (Dave the Diver lessons).
- Guard rails and 4 owner questions are in the research file.
