# PLAN-TAVERN-FEEL: what the tavern can still take from Travellers Rest and Stardew Valley (17 Dec 2026)

Docs only. Nothing was run, no browser, no tests. Code was READ in `C:\Users\ajren\pb-work` (live line, SAVE 57, head 12c7ec2d).
Patterns only: no names, art, numbers or texts from either game.

## 0. The honest starting point

**Almost every Travellers Rest pick is already built.** The three TR studies proposed 18 picks (D-TR1..18); in the code now:
door line + waiting bench, house cheer, packed house, wipe-down, house signature, calendar wall, aisle check, Book counts, catch plaque,
regulars with hearts / story / usual / keepsake, notables, botanist, critic, odd guests, singer, pairings, on the house, pitcher, big tray,
cravings, commissions, renown, tavern night, cellar ageing with tier bands on the mug, stations that show their state.

So the tavern does not lack systems. It lacks three things a player feels:

1. **People in the first hour.** The best thing we built (regulars) reaches a new player only by chance (section 1, item 1).
2. **Rhythm.** Nothing in the tavern differs between a Tuesday and a Friday except the craving. Stardew's pull is that people have a week.
3. **Quiet.** Each feature added its own row, badge or card. On 17 Dec three were switched off (Mixed round, night goals, rematch) and the
   Bar Menu got one More fold. That fold still holds nine sections, and the first hour still opens five New cards (section 4).

This plan therefore adds no system, no currency, no board, no timer and no SAVE bump. It moves, connects and removes.

### What Stardew adds that the TR studies did not (the gap that was researched)
The Stardew wiki refused every fetch (403), like the TR wikis did before. Marks: [search] = a search summary this session (weak),
[memory] = known from the game, not re-checked today.

- The saloon is a place where the same named people turn up on a known evening; the big crowd is Friday after 18:00 [search, one source].
  It is open every day at fixed hours, with a jukebox and two arcade machines as fixed objects in the room [search].
- Friendship is a slow, visible meter per person: a little for a daily chat, more for a gift they love, capped per week so it cannot be
  ground out; a birthday multiplies it [search: 20 a talk, 80 a loved gift, 2 gifts a week, birthday x8, 250 a heart].
- Friends answer back: letters with a recipe or a small gift arrive by mail, and heart levels unlock short scenes [memory].
- Ageing raises quality in visible steps and the top step doubles the value; players argue whether stopping early is smarter
  [search]. We have this (casks.ts) and the mug already shows its tier.
- It is player-paced: no leaderboard, the only clock is the season, which comes round again [search, commentary]. Its own maker hears it
  called a "chore simulator" when daily tasks stack up [search]. That is the same warning the owner gave us.

**The lesson for us:** TR gave us the service loop; Stardew's part is that the guests are PEOPLE WITH A WEEK who answer back. We already
own the data for that (10 regulars, friends pairs, stories, the calendar wall, the mail bird). It needs wiring, not building.

## 1. Ranked: 8 improvements the player would feel

Rank = felt per unit of work, first hour first. "Exists" was checked in code; "new" is what the batch really adds.

| # | What the player feels | Exists (checked) | New | Size |
|---|---|---|---|---|
| 1 | **A FACE IN THE FIRST TEN MINUTES.** Right after the three teaching serves a named regular walks in, greets you, takes "his" bench, and comes back. His first request becomes your first errand. | regulars.ts, regularsStory.ts, regulars3d.ts (name tag, hearts over the head, story lines), firstGuests.ts | The first regular is CERTAIN instead of luck. Today `pickRegular` needs a guest who arrives alone AND whose id is a multiple of 4, and with ale + turnip on the menu guest 4 is Maudie, Hob only at guest 8; pairs and groups skip it entirely. | S |
| 2 | **A QUIET SHIFT.** An ordinary shift shows order marks, the tray and the coin pill. Nothing counts, scores or races unless you rang the bell. | night3d.ts badge + card rows, menuGroups3d.ts More fold | Subtraction only (section 4). | S |
| 3 | **REGULARS HAVE EVENINGS.** Hob comes on his days, the fishers on theirs, and one evening a week the house is full of people you know. The calendar wall shows faces, so you can stock what they like. Miss it and nothing is lost: they still drop in on other days. | 10 regulars with favourites and tastes, `friends` pairs with lines, tavernCalendar.ts (2 weeks), cravings week clock | A `days` field per regular and one argument to `pickRegular`. The share of guests who are regulars stays 1 in 4, so no money moves. | S-M |
| 4 | **THE ROOM SWELLS.** As seats fill, the murmur grows and a lute joins; when the house is "roaring" the hearth burns higher. The gauge row in the panel goes: you hear and see the mood instead of reading it. | houseCheer.ts (CHEER_WARM 50, CHEER_ROARING 80), ambience beds, hearth flames; ROADMAP D19 lists the musical layer as open | Drive two existing things (music layer, flame size) from the cheer value. Owner must LISTEN before it ships. | S-M |
| 5 | **A LETTER BACK.** When a regular's second and fourth heart fill, the mail bird brings a short note in their voice with a small thing from their trade. | hearts (REGULAR_HEART_STEPS 1 / 4 / 8 / 13 / 20), mail bird + letters, ledger | Ten regulars x 2 letters, once each, ever. A tiny lifetime-bounded gift: needs the owner's yes and a faucet gate. | S |
| 6 | **SUPPER FOLLOWS THE WEATHER OUTSIDE.** In the cold weeks the craved dish is a warm one and guests say so; in summer a cold drink. Same craving rule, same pay. | cravings.ts, riddleTags.json (warm / cold already tagged), seasons.json (only Midwinter today) | A pool filter by season in `cravings()`. Needs the open owner answer on seasons by real calendar month (D-TR8 Q1). | S |
| 7 | **ONE TAP SERVES in the first shift.** Tap the guest: you pour, then you carry. The tray stays as the skill for busy nights. | One-tap carry behind Settings / `?autocarry` (serveLoop.ts), default off | Default on for a new game; owner decision (he made it a trial on 4 Dec). | S |
| 8 | **YOUR REGULARS EXIST OUTSIDE.** The regular whose evening it is strolls the square or sits in the park by day; a tap gives one line ("Save me the bench tonight"). | parkLife townsfolk, REGULAR_PLACES (mine, lake, crypt, garden), ROADMAP TW-NPC (open) | Looks only, after item 3; folds into TW-NPC instead of a new line. | M |

Not in the list on purpose (already built, do not build twice): aged drinks look aged (carryModels3d tier bands), hearts over a regular's
head (regulars3d), stations show state (brewBubbles, plate on the stove, mug on the barrel), guests glance at your display (catchGlance).

## 2. Slice A (one batch): "A face in the first ten minutes" + the quiet shift

Items 1 and 2. No SAVE bump, no server change, no balance change.

**Player story:** serve three guests (as now). The next guest is Hob Wicket, alone, by name, on the bench. He drinks the ale you already
pour, says his first line, a heart shows. A few guests later he is back and asks for a potato stew you cannot make yet: the guide's
existing "go out to your land" chapter is now somebody's wish instead of a card. No badge, no score, no race on screen meanwhile.

**Order of work**
1. `shared/src/firstGuests.ts` (+ test): `firstRegularDue(seen, renown)` = true once `servedTotal >= FIRST_GUESTS_PATIENT` and no regular
   was ever met (`regularsMet(seen) === 0`). Pure, reads Player.seen only.
2. `shared/src/guests.ts` arrival: when it is due and the tavern is open with his favourite on offer, the next arrival is a group of ONE
   and `pickRegular` is bypassed for the regular marked first. Same guest cap, same interval: it replaces an arrival, it does not add one.
3. `shared/data/regulars.json`: `"first": true` on hob_wicket (favourite root_ale = the starter tap). Check his `asks[0]` (potato_stew:
   2 potato + 1 turnip) against the starter bag (1 potato, used by the first brew): it is NOT makeable at once, which is right for an
   errand, but the ask line must name where potatoes come from. If the tester finds it a wall, swap ask 1 and ask 2 order in data.
4. `client/src/three/tavern/regulars3d.ts` + `regularsText.ts`: the first-meeting toast waits while a guide card is speaking (tutorial
   rule: never two voices at once); nothing else changes.
5. `shared/data/guideV2.json`: no new step. One line of the existing land chapter may read "Hob asked for a stew" when his request is
   open (text only). Check the guide still ticks when the player ignores Hob.
6. Quiet shift, `client/src/three/tavern/night3d.ts` + `nightSummary.css`: the rush badge shows only inside a bell night (it does today;
   verify no chip on a plain shift); the night card drops "Opening rush / Last rush / Fastest rush / first and best" rows and keeps three
   lines: guests served, coins, and ONE warm line (the regulars who came, `nightRegularsLine`, exists).
7. `client/src/three/tavern/menuGroups3d.ts`: the More fold keeps Bell, Renown (with the gift), Regulars, Cravings. Variety line, house
   cheer row and signature row leave the panel (rules stay, they still pay / count); Tavern fun rows show only for a fun piece that is
   actually placed in the room.

**Numbers that already exist (no change):** FIRST_GUESTS_PATIENT 3, FIRST_GUESTS_RENOWN 30, REGULAR_EVERY 4, REGULAR_FAV_GEMS 2 inside the
house-bonus cap, REGULAR_HEART_STEPS [1, 4, 8, 13, 20], REGULAR_REQUEST_EVERY 2, REGULAR_REQUEST_POINTS 3, RUSH_MS 90 s, RUSH_TARGET 3.
**Numbers that need the owner:** none. One choice the manager can make: which regular is first (advice: Hob, he drinks the starter ale).
**Balance:** `REGULAR_SHARE_MAX` in balanceFaucets.ts assumes at most 1 guest in 4; one forced regular in a whole save does not move it,
but the first-hour gate (`firstHourGold`, limit 500) must be rerun because REGULAR_FAV_GEMS can add +1 on a 9-coin ale.
**Tests:** firstGuests.test (due / not due / old save with renown never due), guests step with a seeded rng (arrives alone, once, never
twice, never when closed or the tap is empty), guideV2.test unchanged green, nightBadge.test for the plain shift.
**Tester look (one pass, 360 and 412):** new game to minute 12: does Hob arrive, is his tag readable next to the guide card, does the
card for his story cover an order mark; a plain shift shows no score.

## 3. Slice B (one batch): "Regulars have evenings"

Item 3, with the calendar faces. No SAVE bump (data + pure rule), no money.

**Player story:** the calendar wall shows small faces on the days of this week. Tonight shows Tam and Nell (they are friends: the data has
their lines). You load the perch they like. They come in, sit near each other, and say their friend lines. On the week's big evening most
faces you have met are on the wall. On other days they still appear, just not first.

**Order of work**
1. `shared/data/regulars.json`: `"days": [n, n]` per regular (0-6, UTC like cravings.ts). Friends pairs share one day (`friends` exists).
   One day of the week is on every regular you have MET at least once.
2. `shared/src/regulars.ts` `pickRegular(guestId, offerIds, present, extra, dayOfWeek?)`: among the regulars that can come, those whose
   `days` hold today go first in the rotation; with no day given the old order holds (old tests stay as they are). Still only every
   REGULAR_EVERY-th solo guest: the count of regulars per hour does not change.
3. `shared/src/guests.ts`: pass the day from the time it already receives (no Date.now in rules).
4. `shared/src/tavernCalendar.ts` (+ test): `regularsOn(dayMs, seen)` = the met regulars of that day; unmet ones are not shown (no grey
   "???" row: that would be one more checklist).
5. Client calendar panel + `regulars3d.ts`: faces on the day cells (reuse the regular look thumbs), one arrival line "It is my evening".
6. `shared/data/npcLines.json` / regulars lines: one "see you <day>" leave line per regular.

**Numbers that already exist:** REGULAR_EVERY 4, CALENDAR_WEEKS 2, the Monday 00:00 UTC week of cravings.ts, friends pairs, GUEST_MAX 8.
**Numbers / choices that need the owner:**
- The big evening: which weekday (advice: Friday). Note the rules clock is UTC: Friday evening in the Netherlands is still Friday UTC.
- Days per regular (advice: 2). It is data, the manager can set it; listed because it changes how often you see a favourite.
- Should a regular ever come WITH their friend as a pair (today regulars only come alone)? Advice: not in this slice; same-evening is enough.
**Guardrails:** no streak, no "you missed Hob" line, nothing counts visits per week, no reward for a full evening. A regular's day only
changes who is first in a rotation that already exists.
**Tests:** pickRegular with and without a day (old behaviour identical without), a week walk shows every regular at least once,
calendar edge at Monday 00:00 UTC matches cravings.test, balanceFaucets REGULAR_SHARE_MAX untouched.

**After B, in this order:** item 4 (the room swells; needs the owner's ears, ROADMAP D19), item 5 (letters; needs a yes), item 8
(regulars outside, inside TW-NPC), item 6 (needs the seasons answer), item 7 (owner call).

## 4. What to simplify away

Done already on 17 Dec (keep it that way): Mixed round, night goals, rush rematch off; Lantern Eye and Lantern Glass off; price setting gone.
"Chairs on the tables" at closing: the live line's moments.ts says furniture stays in place; confirm on the deployed build that it is gone.

Proposed now, most felt first. None deletes rules or data; all are a flag, a threshold or a row.

| What | Why it reads as a pile | Proposal | Needs owner |
|---|---|---|---|
| Five New cards in the first ~35 guests (staging.json: land 80, commissions 150, great hall 170, tailor 185, park 220 renown, at about 12 a guest) | The first hour is the tavern plus one errand; this is five destinations | Space the ladder: keep land at 80, move the others so at most ONE card opens per 20 minutes of serving | Yes: new thresholds |
| Commission board at rank 1 (150 renown = minute 16) with 3 slots, 3 hand-ins a day and a day cap | A daily list with a cap, inside the first hour | Out of the first hour: COMMISSION_FROM_RANK 1 -> 2 (with cravings), or fold it into regulars' requests later | Yes: rank number |
| Night card rows: opening rush, last rush, fastest, first vs best | A scoreboard after a cosy evening | Three lines (Slice A step 6) | No |
| More fold with nine sections | Nine things to read in a bar panel | Four: Bell, Renown, Regulars, Cravings (Slice A step 7) | No |
| House cheer gauge, variety line, signature row | Three numbers that say "your tavern is nice" | Keep the rules, drop the rows; item 4 turns cheer into sound and fire | No |
| Tavern fun rows (mug tower, bowling, bard beat, bests) in the bar panel | Minigames listed in a menu; owner decision L14 already sends them to the carnival | Show a row only when its piece stands in the room | No |
| Cellar rats (a timed round in the middle of a night) | The same kind of interruption as the Mixed round | Off with the other three (CELLAR_RATS_ENABLED), until it has its own place | Yes / manager |
| Colour-matched identical orders and the score that lights up (17 Dec) | Not seen by this author; reads like the Mixed round's leftovers | One tester look on a plain shift; if it shows outside a bell night, gate it there | No |
| Crumbs (wipe-down) | Positive only and they fade, but it is one more mark on a table | Keep; cap visible marks at 2 on screen if the tester calls it noisy | No |

Do NOT build from the older studies (they would re-grow the pile): recipe pages that lock recipes (D-TR5), wicks and burning-out candles
(D-TR3), hired hands and wages (D-TR10), a runner who serves for you, mop or stains, a needs-view button, house projects after rank 6.

## 5. Open questions for the owner (short)

1. First-hour ladder: may the New cards be spaced to one per about 20 minutes, with the commission board moving to rank 2? (Advice: yes.)
2. Regulars' big evening on Friday, two home days each? (Advice: yes.)
3. Letters from regulars with one small common thing at heart 2 and 4, twenty in a whole save? (Advice: yes, behind a faucet gate.)
4. Seasons by real calendar month, used only to flavour the weekly craving? (Advice: yes; nothing expires.)
5. One-tap serve as the default for a new game? (Advice: try it on the tester first; it removes the tray from the first shift.)

## 6. Limits of this document

- Nothing was played. "Exists" means the file and its flags were read, not that it works or looks right on a phone.
- The Stardew wiki could not be opened; its numbers come from search summaries, the letters and heart scenes from memory.
- `C:\Users\ajren\PIXEL-HOTEL` (SAVE 56, CLAUDE.md) is behind `pb-work` (SAVE 57, Calm UI, calm night); this plan follows pb-work.
- The first-hour gold gate and REGULAR_SHARE_MAX were read, not run: rerun `npm run simulate` in Slice A.

## 7. Sources

Read in the repo: docs/ROADMAP.md, NEWS.md, STATUS.md, FIXLIST.md (testers 15 Dec B and D), KEUZE-14DEC.md, OWNER-DECISIONS.md,
RESEARCH-DEEP-TRAVELLERS-REST.md, RESEARCH-INN-16DEC.md, STUDY-TRAVELLERS-REST-15DEC.md, RESEARCH-KITCHEN-POLISH-15DEC.md,
PLAN-TAVERN-DEEP.md, PLAN-TAVERN-FLOW.md, PLAN-TAVERN-LOOK-10DEC.md (headings), INN-PLAN.md; shared/src/config/tavernDeep.ts,
tavernTidy.ts, houseCheer.ts, visitors.ts, pitcher.ts, regulars.ts, regularsStory.ts, firstGuests.ts, tavernRush.ts, tavernCalendar.ts,
seasons.ts, shared/data/regulars.json, staging.json, food.json; client/src/three/tavern/menuGroups3d.ts, night3d.ts, moments.ts,
regulars3d.ts, carryModels3d.ts.

Web, search summaries only (17 Dec):
- https://stardewvalleywiki.com/Friendship (points, gifts, weekly cap, birthday)
- https://stardewvalleywiki.com/The_Stardrop_Saloon (hours, jukebox, arcade, rotating dishes)
- https://stardewvalleywiki.com/Friday (evening crowd at the saloon, one source)
- https://www.stardewvalleywiki.com/Cask and https://www.destructoid.com/how-to-mature-pale-ale-stardew-valley/ (ageing steps)
- https://gamerant.com/stardew-valley-friendship-point-system-guide/
- https://medium.com/kitfox-games/designing-for-coziness-d33d2519a59e and https://www.npr.org/2025/01/24/g-s1-44510/the-legacy-and-future-of-the-farming-game-stardew-valley (pace, "chore simulator")
