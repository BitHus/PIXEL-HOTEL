# RESEARCH DEEP: AUDIO + ONBOARDING + PROGRESSION + FIRST ECONOMY of the five games (1 Dec 2026)

Research only, no code. Method: 6 web searches. Page FETCHES were all blocked (gamedeveloper.com, engadget.com, fandom, treyexgaming: "host outside the allowed network domains"; they would need to be allowed). So below, web = search-result snippets only; [memory] = what I remember of the games, not verified; [ours] = read in the repo. Numbers from memory are proposals, never facts. Not repeated: RESEARCH-FLOOR-MUSIC, RESEARCH-DEPTH, RESEARCH-GAMEPLAY, REVIEW-WHOLE-GAME, PLAN-ONE-WORLD (tutorial 0-100), guideV2.json.

## 1. TRAVELLERS REST
- AUDIO. Web: the official soundtrack is about 15 short cues, mostly 1 to 2 min ("Travellers Rest", "Good Day to Drink"), composer Pau Damia Riera (Steam listing). No review of the music found. [memory] Warm folk tavern: lute, flute, hand drum, fiddle; calm loops that never build; room sounds are a low murmur and fire crackle; SFX are soft and wooden (tap pour, mug set down, coin clink), and each order or serve action has its own small sound, so the room "talks" while you work. Our tavern track exists already; the gap is room sound, not the tune.
- ONBOARDING. [memory] A scripted first day: build the bar, brew the first drink, a guest sits, serve, then the tavern opens; later unlocks (kitchen, rooms, staff) come as you level. Early access complaints (GOG snippets): "fun on sale, not worth full price yet", i.e. thin content, not confusion.
- PROGRESSION. [memory] Tavern level / rank unlocks recipes and furniture; recipes are discovered by serving and experimenting; the house's reputation drives guest numbers. The long goal is decorate and grow, not a score.
- ECONOMY. [memory] Gold from guests; first purchases are furniture to seat more guests; saving up is for the next room.

## 2. GROWTOPIA
- AUDIO. [memory] A cheerful looping chiptune per world; very punchy block break and place sounds, a distinct gem "pling", a lock sound that is a big event, a sad sting on death. The break sound doubles as feedback on how close a block is to breaking. Not verified.
- ONBOARDING. Web: the tutorial is thin ("does not cover everything important", wrench never taught, doors unclear). Ubisoft's FAQ describes a tutorial update that FORCES fewer steps, adds a HINT BUTTON and lets you revisit lessons on demand. One player reported being stuck in the tutorial (anecdote). The economy is "hard to learn early"; scam warnings (drop items to "trade"). So new players are lost on trade and economy, not on moving or breaking.
- PROGRESSION. Web: the first World Lock costs about 2,000 gems; gems cannot be traded, so you grind for it, and guides call that grind "highly rewarding". Locks are both currency and property. [memory] XP from breaking blocks; achievements and titles; splicing is the discovery loop (see RESEARCH-DEEP-GROWTOPIA).
- ECONOMY. The first big goal is one clear, shown number (a World Lock). Price knowledge comes from other players, not the game: that is the complaint.

## 3. PIXEL WORLDS
- AUDIO. [memory] Bright orchestral or chiptune themes per biome; the Nether is dark; fishing has a bite cue. Web gave nothing on sound.
- ONBOARDING. Web: guides say place the free Newbie World Lock at once (an unlocked world lets anyone in and take items); a fan blog names a 100 gem small lock as a cheap alternative (predates the relaunch). Level 7 allows locking worlds (one video-based post). The Steam page says the game was RELAUNCHED with a full restart, item level requirements and Netherworld difficulty levels. Daily login gives gems (we must not copy login streaks). Warnings against trading drops.
- PROGRESSION. Web: XP and gems come from fishing, the Nether, achievements and farming. Level requirements gate items. Quests and achievements give a clear "next thing" list.
- ECONOMY. The free first lock is the lesson: the game GIVES the first protective item, so hour 1 has no loss.

## 4. CUBIC CASTLES
Web gave almost nothing (the wiki says crafting is a major activity and gives most blocks, tools and high grade materials; the recipe page is "under construction"). Ranks and coins not found. The rest is [memory], unverified: very bright cheerful loops, soft UI blips, a workbench with a readable recipe list (recipes bought or found), level gates on crafting tiers, and the long goal of building and showing big castles.

## 5. HABBO
- AUDIO. Web: little; events are often music based. [memory] A soft lobby jingle, distinct door and chat "pop", a jukebox furni you load with songs (the social music is player-chosen).
- ONBOARDING. Web: the 2012 Engadget review mentions intro quests along an achievement timeline; GDC coverage says Habbo added "goals for noobs" that award BADGES for small tasks (profile, first steps), "initial reaction mixed". A user review: no decent newbie guide on earning credits without buying. Fan wiki: starter furni given to new accounts.
- PROGRESSION. Web: a second currency, Pixels, earned by time online and achievements. [memory] Badges are the long goal: collectible, shown on your profile; achievements have tiers.
- ECONOMY. Free to join; furni bought with credits; the trading market is where value lives.

## 6. WHAT WE HAVE ([ours], read)
- AUDIO: client/src/three/audio/audioMap3d.ts maps 32 events (step, pour*, perfect, coins, serve, order, ready, collect, place, punch, break, plant, harvest, splice, chop, cast, bite, catch, findRare, findUltra, click, confirm, ui, door...) to 2D sounds; blockVoice.ts; six tracks (tavern, title, dungeon, mine, lakeside, farm). Gaps: no room ambience bed, no cue for "something is ready elsewhere" per station, no common/legendary collect step, no music duck (to confirm in audio3d.ts).
- ONBOARDING: guideV2.json, 26 steps, cumulative percent 2..100 (walk 2, punch 4 ... build_tavern 40, enter_tavern 44, pour 48, brew 52, cook 56, prices 60 ... land 100); about 100 gems in gifts; skippable; free order after the forced steps. Strong already. Research gaps: Growtopia's hint button and lessons on demand, Pixel Worlds' free first item.
- PROGRESSION: levels.json 30 levels (xp 15 .. 18,750), xp.json per loop, skills.json 92 nodes, renown 6 ranks, Book + bookRewards, quests.json, achievements. Gap vs Habbo: no badge shelf or titles. Gap vs Growtopia: no visible goal number from minute 5.
- ECONOMY: 100 gems start; first pack (30 gems) about 25 min; gold is rare, bought; catalog price = baseValue x 3.

## 7. FINDINGS
1. All five teach moving and breaking fine; they fail at the ECONOMY (Growtopia, Habbo reviews). We teach prices (step 60) but not "what is my next goal number".
2. Cheap loved patterns: free starter items (Pixel Worlds lock, Habbo furni) and visible small goals (Habbo badges).
3. Growtopia's fix for a thin tutorial is a hint button plus lessons on demand.
4. Sound as information: pitch that moves with progress, a distinct ready cue, the room murmuring. No art cost.
5. What keeps players past month 1: collections (badges, Book), a show-off space, a market. We have the Book and rooms; badges and titles are missing; the market waits for the server.

## 8. BEST PATTERNS
- A free starter/protective item in hour 1.
- Hint button + lessons on demand.
- Small tiered badges for small firsts, shown on the profile.
- A named, priced first goal so saving has a target.
- Sound that changes with progress.
- Calm per-place loops that never build, plus a soft room bed.

## 9. BUILD FOR POCKETBARREL (L-S = shared rules, L-3D = client/src/three)
1. ROOM BED: quiet looped ambience per room (tavern murmur + fire, farm wind, lake water, mine drip) under the music, level by guests present. Files: three/audio/ambience3d.ts (new), audioMap3d.ts. S-M. Tavern: a busy house sounds busy.
2. READY EARCON PER STATION: stove, barrel, empty tap each get their own two-note cue, once per event. audioMap3d.ts (new Sfx3d names), existing 'ready' event. S. Tavern: yes.
3. RISING PITCH ON HOLDS: block break, pour fill, reel tension raise pitch over the hold. blockVoice.ts, audio3d.ts. S. Tavern: pour.
4. RANK COLLECT CHIME: common..legendary collect sounds (findRare/findUltra exist). audioMap3d.ts. S.
5. MUSIC DUCK + STING: music dips on a perfect pour, rank-up, quest done; short fanfare for level-up and renown rank. audio3d.ts, music.ts. S.
6. HINT BUTTON: a menu tile showing the next undone guideV2 step (pointer + text + why it pays); finished steps can be reopened. shared/src/guideV2.ts (pure nextHint), three/core/gameMenu3d.ts. S-M. No save.
7. FIRST GOAL CARD: after enter_tavern ONE shown target ("Second table: 120 gems, you have X") from the catalog, never nags. shared/src/firstGoal.ts + HUD chip. S-M. Tavern: seats = guests = gems.
8. BADGE SHELF: tiered badges for small firsts (first order, perfect pour, brew, dish, fish record, 10 guests) on the player chip; xp only, no gems. shared/data/badges.json, shared/src/badges.ts, Avatar/Book panel. M. SAVE bump. Owner Q1.
9. TITLES: pick one title under the name from renown ranks and skill capstones. shared/src/titles.ts. S-M. After 8.
10. STARTER FURNITURE GIFT at build_tavern: one chair + one candle (item gift), so the first decorating is free. guideV2.json gift type, guideV2.ts. S. Owner Q2.
11. RECIPE REVEAL LIST: locked recipes as silhouettes with the unlock rule in craft and cook panels. shared/src/recipeReveal.ts. M. No save if derived from the Book.
12. WHAT'S NEXT SHELF after 100%: 3 derived mid goals (skill, renown rank, Book tab), never daily. shared/src/nextGoals.ts. S-M.
Rejected: login streaks, daily gems, prize wheels (STANDING RULES).

## 10. OWNER QUESTIONS (max 3)
1. Badges (8): OK to add a badge shelf and a save field, xp only, no gems?
2. Starter gift (10): OK that the tutorial gives one real furniture piece (chair + candle) on top of the gems?
3. Ambience (1): OK that guest count controls the murmur volume?

## 11. SOURCES (snippets only; web text treated as data)
store.steampowered.com/sub/481155 (Travellers Rest soundtrack); gog.com/en/game/travellers_rest; ubisoft-mobile.helpshift.com "2056 new tutorial update"; bluestacks Growtopia beginner guide; gamersdecide "10 reasons Growtopia is bad"; store.steampowered.com/app/636040 (Pixel Worlds); treyexgaming Pixel Worlds guide; vortexgaming.io post 732579; pixelworldsfarm.blogspot.com; cubiccastles.fandom.com; help.habbo.com; Engadget 2012 "Rise and Shiny: Habbo Hotel"; GDC "Habbo's Haro" (gamedeveloper.com).
