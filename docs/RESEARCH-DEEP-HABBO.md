# RESEARCH: HABBO, THE DEEP DIVE (1 Dec 2026)

For the 3D PocketBarrel. Patterns only: original names, art and rules. Proposals only; nothing is decided or built.
Extends RESEARCH-HABBO.md (trading, economy, moderation, 2012 mute: NOT repeated here), RESEARCH-FIVE-GAPS-A/-B and COMBO-COVERAGE (its pick 9 "Cogworks lite" is expanded here).
Marks: [S#] = source below (mostly search-result summaries; page text not always read); [memory] = worker memory, NOT verified. No numbers invented: every PROPOSAL number is ours and marked as such.
Limits of this run: habbox.com did not resolve from the session (network allowlist), so Habbox guides are known only through search summaries. Search found NOTHING reliable on room likes/ratings today, rare-furni price lists beyond RESEARCH-HABBO 1.2, groups' internals, or hosted quiz/hide-and-seek events; those are [memory] or left out.

## 1. SOURCES
- S1 help.habbo.com "What is Wired Furni?": three part types, stacked together, set by double-click; each piece's shop text lists its triggers, effects, conditions.
- S2 habbox.com guides (search summaries): automatic doors, automatic queue, counters (time a game or maze), keyword wired, collision furni, "user walks on furni" for seat assignment in games, bop/kick wired.
- S3 help.habbo.com "Guidelines on user created games": Falling Furni, Costume Change, Telephrase named as player-made games.
- S4 help.habbo.com "What Are Habbo Achievements?": tasks that give badges, rewards and level points; given out automatically; staff cannot hand them out.
- S5 help.habbo.com "The Navigator" + habbox navigator guide: Recommended = public rooms, staff-picked rooms, room bundles, latest game and quest rooms; Explore = staff-led quests with freebies and badges.
- S6 habborator.org/stacking, habbox "How to use a stack tile", help "What is Furni?", habbox inventory builders club: stacking terms, stack tile, group-based build rights, Builders Club.
- S7 PC Gamer, GamesRadar, Engadget, Yahoo (2024) on Habbo Hotel: Origins: 18+, lighter auto moderation, no word censoring in one test, technical launch problems, community votes on development in a room.
- S8 help.habbo.com SnowStorm / Wobble Squabble pages and habbox history of pre-made games: early mini-games were dropped in the Flash move; Freeze came Dec 2010 as a Snowstorm branch; SnowStorm Shuffle Dec 2011.
- S9 habborator.org navigator history (fan site, dated): room score once gave a place in Recommended.
- RESEARCH-HABBO S1..S16: reviews of Origins (loved: nostalgia, community, events, building; hated: dead rooms, little content, money focus, crashes).

## 2. FINDINGS

### 2.1 Room building culture
- Stacking began as exploiting the placement rules; layered furniture made "builds" (new shapes from cheap pieces). Terms: flat stacking (merge items on one tile) and close stacking [S6]. Patches broke known tricks, so old tutorials rot [S6]. A chat command that lists every piece in a room helps pick one out of a stack [S6].
- A dedicated STACK TILE piece exists so builders can stack exactly; Builders Club "borrowed" furniture and colourable building blocks / alphabet blocks gave cheap shape material [S6].
- Rooms are themed spaces (cafe, club, game room, hospital, shop) [RESEARCH-HABBO 2]; furniture gave status [RESEARCH-HABBO S6]. Builders want: exact placement, many cheap shape pieces, undo, a way to show the result.
- Lesson: building culture grew from a PLACEMENT TOOL that was a little too free. We already have exact 32 px cells, stacked blocks (max 3), freeOnSurface decor and 4 px wall snap; we lack a stack/align helper UI, themes and a showcase.

### 2.2 Wired furni
- Model: triggers (things you do), conditions (optional checks), effects (what happens), stacked together, set by double-click [S1].
- Uses: automatic doors, queues, timed races and counters, keyword triggers (say a word), collision games, seat assignment when a user walks onto a tile [S2]; falling floors, costume rounds, telephrase [S3].
- Why loved: players build their OWN games from a few pieces; the room is the creator's stage. Risks: loops and timer spam load the server, keyword triggers can be abused for chat spam [memory]. The platform answered with a guidelines page [S3].
- Lesson: a small closed vocabulary (few triggers, few effects, no money/items moved) gives most of the joy at little of the risk.

### 2.3 Room events and games
- Official mini-games (Battle Ball, SnowStorm, Wobble Squabble, Lido diving) were not carried to Flash; Freeze and SnowStorm Shuffle came back as seasonal draws [S8]. Origins sells classic-game tickets [S7, one 2024 source].
- Player-hosted games run on wired plus a host in chat (a Dodgeball guide exists) [S2]; hosts and guides ran events [RESEARCH-HABBO 2]. Prizes were often rares, which is where betting and scams crept in [RESEARCH-HABBO 1.5]. Our no-chance prize rule is already planned (BUILD-ORDER 5.3, owner Q47).
- Lesson: events work when a HOST has a goal and the room is the stage; they must pay in fame (badge, plaque), not in tradable stuff.

### 2.4 Badges and achievements
- Achievements are leveled tasks giving badges, a reward and level points; automatic, never staff-given [S4]. Event badges are dated bragging rights [memory].
- We have: quests + achievements (shared/src/quests.ts), the Book (book.ts), renown ranks with gift furniture (renown.ts), room stars (roomScore.ts), emotes (emotes.ts). COMBO C12 adds trade badges. Missing: a badge SHELF others can see, and season/event marks.
- Lesson: badges are cheap for us (display only) and strong for pride; never buyable.

### 2.5 Rare furni
- Value comes from scarcity and age; fan value lists exist [RESEARCH-HABBO 1.2]. The economy that follows needs real-money-priced items, which we refuse (CLAUDE.md 9, 13). What transfers is the DESIRE for a piece with a story: we make rares by DEEDS (renown gifts, Book 100%, record fish plaque), not by sale.

### 2.6 Ratings, navigator, groups
- Navigator: Recommended + Explore, categories like Trading / Parties / Role Playing [S5, RESEARCH-HABBO 2]. Room score once drove Recommended [S9]. No current like-system source found.
- Groups: build rights only through a group the owner enabled [S6]; group badges [memory].
- Lesson: a "staff picks" board is the cheap, safe version of a ranking; raw like counts reward farming [memory].

### 2.7 Roleplay rooms
- Players ran cafes, clubs, model agencies, police forces and cafe-job interviews with ranks and uniforms [RESEARCH-HABBO 2, partly memory]. Staff of a player cafe = a role, a uniform, a script of lines.
- We have NPC roles as data (shared/data/npcRoles.json per CLAUDE.md 8), guest looks and talk lines. A "job" game can be played solo: you own the tavern, NPCs are the staff.

### 2.8 Habbo Origins
- Returned 2024 as an 18+ game with community development votes, launch troubles, unfiltered chat in one test [S7]. Proves the pull of a plain room + furniture + chat core and that empty rooms kill it. Do not copy its looser moderation: our audience is 13+.

### 2.9 Safety, love and hate
- Habbo: word filter, report/ignore, volunteer then staff moderators, the 2012 mute, user-game guidelines [RESEARCH-HABBO 1.6; S3].
- Love: building, events, being known (badges, groups), a friendly host. Hate: dead rooms, money focus, scams, forced changes to owned things, bugs [RESEARCH-HABBO 1.4, 2].

## 3. WHAT POCKETBARREL HAS (grep, 1 Dec)
- Has: stacked blocks and per-cell furniture (shared/src/stackedBlocks.ts), room stars (roomScore.ts, themes counted in stars), emotes (emotes.ts; 3D wiring is C2), quests / achievements / Book / renown, tune data (shared/data/tunes.json), tavern night (tavernNight.ts), NPC guest looks and talk (guests.ts, guestLook.ts, npcTalk.ts, npcLines.json), skill-tree trades.
- Not found: any wired/contraption system (only planned as C9), room theme data, badge shelf, stack/align helper UI, hosted events, visits / likes / groups (server, wave 5).

## 4. BUILD FOR POCKETBARREL
Rules for all: gives the tavern something; no gambling, no chance prizes, no streaks, no real money; nothing a visitor can take; all counts capped; plain words for a 13+ audience. Size: S under a day, M a few days. SOLO items need no server. Lanes as BUILD-ORDER (L-S, L-3D, L-ART).

### SOLO NOW
H1 CONTRAPTION KIT "Cogworks" (expands COMBO C9). Player: place plates, levers, bells, lanterns, a timer; link two with two taps and a drawn cord; a plate by the door greets arrivals, a lever calls last round, a timer lights lanterns at dusk. Rules: new shared/src/cogworks.ts, pure `stepCogworks(state, events, nowMs)`; data shared/data/cogworks.json = triggers [step_on, pull, tap, timer, guest_seated], conditions [night, tavern_open, count_below], effects [light_on, ring_bell, play_tune, call_last_round, emote_burst]. CLOSED vocabulary: no effect moves items, gems, avatars or the camera; no chat text. PROPOSAL: max 12 pieces and 16 links per room; timer at least 5 s; one fire per 2 s per link; a loop is cut after 8 fires in 10 s and the link goes dark (toast "The cord is tangled"). 3D/UI: three/ models for 5 pieces + cord line, a link tool in the Build menu. Tests: link validity, loop cut, caps, no-money invariant (wallet and bag identical after any run). Size M rules + M 3D. Save: yes, Room.cogs {pieces, links} (bump SAVE, empty default). Tavern feed: door greeting, last-round bell with tavernNight, mood lights, a song at a table. Safety: never traps an avatar, no text, sound under the master cap. Order: after C3 toy blocks, before H5.

H2 ROOM THEMES. Player: pick a theme for the tavern or hotel (e.g. hunter's lodge, harbour inn, winter hall, herb house); a card lists 4-6 wanted pieces; completing the set gives a mood tint, a small appeal bonus and a badge. Rules: shared/data/themes.json {id, name, needs[{type,count}]}, shared/src/themes.ts `themeProgress(items, themeId)`; roomScore.ts already scores themes (STAR_THEME_POINTS): extend, do not duplicate. PROPOSAL: 6 themes at launch, bonus +2 appeal max, one active theme per room, no gems. 3D/UI: theme card in the Room panel; tint via the lighting preset. Tests: progress, cap, no double count with stars. Size S-M. Save: optional Room.themeId (no bump if optional). Tavern feed: appeal, plus guest comment lines per theme (npcLines). Safety: none. Order: first (data-driven, low risk).

H3 BUILD HELPERS. Player: snap a small decor to the centre of the piece under it; a long-press list of every piece in the room with jump-to (find the lost lantern); a "lift" arrow to raise a piece on a stack of at most 3. Rules: extend stackedBlocks.ts; new shared/src/placeHelpers.ts (pure: snapToCentre, listPieces(room), liftStep). PROPOSAL: lift only within BLOCK_STACK_MAX 3; helpers never allow what the validity rules refuse. 3D/UI: build panel list + ghost guide line in the three/ placer. Tests: snap, list order, refusal. Size M. Save: none. Tavern feed: nicer rooms, faster decorating on phones. Safety: none. Order: with H2 (source: stacking culture, S6).

H4 BADGE SHELF. Player: a shelf on the player chip card and as a placeable tavern piece shows up to 8 badges: trades (C12), Book milestones, renown ranks, records, dated season marks. Never buyable, never tradable. Rules: shared/data/badges.json {id, name, source rule, art key}; shared/src/badges.ts DERIVES badges from existing state (quests.claimed, book, renown, fishRecords): nothing new to cheat. PROPOSAL: 8 pinned, all kept in a list. 3D/UI: chip card + hudIcons. Tests: derive from fixtures. Size S-M. Save: derived; optional Player.badgePins. Tavern feed: shelf piece joins C5 showcase. Safety: shown to others only after the visit step. Order: after C12.

H5 HOSTED EVENING (solo, NPC guests). Player: "Host an evening" from the OPEN sign menu with one of 4 skill formats: Tune night (guests wait for the tune you set with toy blocks), Tasting night (each guest asks for a different house dish; serve all), Quiz night (the chalkboard shows 3 plain game questions), Find-the-cat (cat rule exists). Result card, plaque and badge; no prize that can be sold. Rules: build on tavernNight.ts (NIGHT_MS 6 min, rest 20 min): shared/src/eventNight.ts `eventRules(kind)` with goals and a score from existing counters (served, perfects, variety). Skill, no chance. PROPOSAL: 4 formats, one event per 30 min, 3 score tiers, no money. 3D/UI: picker on the sign menu; chalkboard in three/. Tests: tiers, rest timer, wallet unchanged. Size M. Save: optional TavernState.event + eventRestUntil (bump). Tavern feed: direct (guests served, renown). Safety: rehearsal of the NO-CHANCE PRIZE RULE (5.3). Order: after H1 and C6. Owner Q2.

H6 STAFF JOBS AND UNIFORMS. Player: hire up to 3 NPC staff with a role (barkeep, cook, floor host), a uniform piece and a name from a fixed list, and a posted shift. Overlaps C10 (hired hands that fetch): H6 adds ROLE, UNIFORM, staff board and a line per role; the fetch logic stays C10. Rules: extend shared/data/npcRoles.json (uniform, shift); shared/src/staffShift.ts pure `onDuty(role, timeOfDay)`. PROPOSAL: 3 roles, shifts in tavern minutes, no wage in the first slice (wage = C10 numbers). 3D/UI: role chip over the head, uniform in clothing.json. Tests: onDuty, role list. Size M. Save: optional TavernState.staff (bump). Tavern feed: a lived-in room and work done. Safety: names from a list, never player text. Order: after C10 numbers.

H7 PHRASE CARDS. Player: a toy block or plate that shows one of 8 preset phrases (welcome, last round, cheers): replaces Habbo's keyword wired without free text. Rules: H1 effect `say_phrase` with ids from emotes.ts / npcLines.json. Tests: id validity. Size S. Save: part of H1. Tavern feed: mood. Safety: NO free text on any piece (keeps the chat filter story simple). Order: with H1.

### SERVER LATER (wave 5, after protections 5.1)
S1 VISITS WITH A DOORMAN. Tour another tavern when its owner opens the door (doorbell, open, closed: 5.1). Contents locked, visit log with undo (5.2). New: a visitor may trigger the owner's plates but never edit or take. Server + shared/src/visit.ts. Order: with 5.1.
S2 STAFF PICKS BOARD (not likes). A weekly list picked by a person at the studio, shown on the Worlds screen with theme and stars. PROPOSAL: 5 picks per week. Raw likes invite farming [memory]; Habbo's room score once fed its Recommended list [S9]; here a human picks. Safety: pick only rooms with clean rules. Size M server + S UI. Save: server only.
S3 HOUSE CLUBS (small groups). PROPOSAL: 12 members, 1 club per account, shared notice board, shared build right on DECOR only, never contents; badge from parts. Server-owned membership, shared/src/clubs.ts. Safety: no free-text club chat, names through the word filter, report button. Size L. Order: last.
S4 PLAYER-HOSTED EVENTS. H5 formats with a human host under the NO-CHANCE rule: skill, judged, or the same gift for all, no entry fee (owner Q47). Prize = plaque and badge. Size M. Order: after S1, S2.

## 5. ORDER
1 H2 themes, 2 H3 build helpers, 3 H1 + H7 cogworks and phrases (after C3), 4 H4 badge shelf (after C12), 5 H5 hosted evening, 6 H6 staff jobs (after C10), then server: S1 visits, S2 staff picks, S4 player events, S3 clubs.

## 6. DO NOT COPY
Rares priced in real money; dice furniture and casinos; prize wheels; forced market changes to owned items; free-text triggers; likes as ranking; looser moderation than 13+ allows.

## 7. OWNER QUESTIONS (max 3)
1. Cogworks (H1): OK with 12 pieces, 16 links per room and a closed vocabulary (no free text, no item or money effects)? Recommend yes.
2. Hosted evenings (H5): prize only a plaque and badge, never gems or items? Recommend yes.
3. Staff picks (S2): a person at the studio picks, or no board until a moderator exists? Recommend human picks, later.

## ROUND 2 DEC (2 Dec 2026, auto research round)

Focus: online visits, room rights, safety for 13+, moderation ladder, trading gates, events. Patterns only; every number below is OUR proposal.

### R1. Sources and limits
- Network: help.habbo.com, habbox.com and habbo.fandom.com did NOT resolve from the session (not in the allowlist; WebFetch failed once per host, then I stopped). docs/research-shots/habbo/ does not exist (no pictures to view). Everything below is from WebSearch result summaries of these pages, not read page text:
  - Room moderation tools: https://help.habbo.com/hc/en-us/articles/360011512000-Room-moderation-tools
  - Our moderation system: https://help.habbo.com/hc/en-us/articles/360011620639-Our-moderation-system
  - Tools to surf safely: https://help.habbo.com/hc/en-us/articles/221642468-What-tools-do-I-have-to-safely-surf-Habbo
  - Child safety tools: https://help.habbo.com/hc/en-us/articles/360011511820-What-tools-does-Habbo-use-to-ensure-my-child-s-safety
  - How to report: https://help.habbo.com/hc/en-us/articles/360011619159-How-do-I-report-a-problem
  - Player-to-player trading: https://help.habbo.com/hc/en-us/articles/4408726781842-Player-to-player-trading-in-Habbo
  - About scamming: https://help.habbo.com/hc/en-us/articles/360011619259
  - Origins, giving room rights: https://habbohotelorigins.zendesk.com/hc/en-us/articles/19494503486365-How-do-I-give-rights-to-another-Habbo
  - Habbox room settings: https://habbox.com/guides/basics/habbo-room-settings ; 2020 moderation guide: https://habbox.com/guides/habbo2020/moderation
  - Guest room / The Great Mute (fan wiki): https://habbo.fandom.com/wiki/Guest_room , https://habbo.fandom.com/wiki/The_Great_Mute

### R2. Findings (search summaries)
- ROOM ACCESS: older rooms were Open / Doorbell (visitors ring) / Hidden / Password; the 2020 client simplified to Anyone / Friends and turned doorbell rooms into Friends.
- ROOM RIGHTS: only the owner grants rights; a rights holder can move furni, open hatches, kick and delete sticky writing. The Rights tab also toggles pets and a whole-room mute; the owner chooses who may mute, kick and ban.
- KICK vs BAN: a kick lets the person come back (unless full/closed); a ban is per room, 1 hour / 1 day / permanent (group admins only the short ones), with a banned list and unban.
- ACCOUNT SANCTION LADDER (2020): Alert, 1 h mute, 18 h ban, 7 d, 30 d, then probation.
- PRIVACY: a Follow Me setting limits who can follow you between rooms; "Nobody" hides your location. A safety lock locks the account on suspicious use.
- REPORT: report from the chat history window (the line itself is the evidence).
- TRADING: needs a trading pass (an achievement) first; the other side must accept a request; Habbo help warns of fake-login-page scams. (Lock/confirm steps NOT confirmed for Habbo; our PLAN-TRADE already has lock, 3 s countdown, no look-alike swap.)
- 2012 Great Mute ended in limited chat behind a safety quiz.
- Origins (2024): quick launch rooms, looser moderation (RESEARCH-DEEP section 2.8): do not copy.

### R3. Gaps in our plan (PLAN-ONLINE-3D, CLAUDE.md 13, PLAN-TRADE) and ideas
Our plan has: visit by name, door states closed/open/listed, report + block, mute, chat rate limit, word filter, admin ban. Gaps found:
1. No OWNER-SIDE room control while a visitor is inside: only the visitor can report/block. Pattern: kick / timed ban / ban list / whole-room mute. Our twist: visits are read-only, so this is small: "Show the door" (kick, back after 10 min), ban 1 h / 1 day / for good, list with unban; no rights for visitors at all (Habbo's rights holders move furni; we stay read-only).
2. No privacy over PRESENCE: lobby (O7/O8) will show who is where. Pattern: Follow Me "Nobody". Twist: setting "Show where I am: Everyone / Nobody" (default Nobody for the first week of an account), and a visit never shows the visitor's real login name.
3. Admin sanctions are only ban/unban. Pattern: graduated ladder with a plain reason shown to the player. Twist: data file `shared/data/sanctions.json` (step, length, wording), a player-facing "Why was I muted?" card with the rule text, and a mute that is chat-only (play and cloud save go on).
4. Trade gate: new accounts can trade at once in our plan. Pattern: trading pass. Twist (no quiz, no chance): trade unlocks after a small set of play deeds (account 3 days old or 2 renown ranks, 1 completed commission, "How trading stays safe" card read once). Pure rule `canTrade(player, nowMs)`; gate lives on the server.
5. Report UX: a report should be taken FROM a chat line or a visit, not from a form. Twist: long-press a chat line = Report / Mute / Block with the line + 10 lines of context attached (O7 already stores context; this is the UI); a toast says "Thanks, a person will look".
6. Events: Habbo's Events tab lists rooms whose host pressed an event button. Twist (E/F, wave 5 only): an owner posts ONE preset event sign (Tasting night, Tune night, Open house) for 2 h on the Listed board; no free text, no prize that can be traded (plaque/badge only), capped 1 per day.
7. Account safety lock (suspicious login = locked, e-mail-less here): twist = a new-device login asks for the password again and shows "last sign-in" in the Account panel; cheap, no e-mail needed.
8. Visitor cap: owner sets max guests in a visit (2 / 4 / 8), keeps the room calm and the server light.

### R4. Do not copy
Visitor rights to move furni (theft/grief vector), doorbell with free-text knock, loosened chat filter (Origins), like counts as ranking, quiz as the only chat gate (excludes kids who just want to play).

## REFERENCE NUMBERS 3 Dec (PC): none added. help.habbo.com 403, fandom 402. Prices, badge costs, room sizes stay unverified.
