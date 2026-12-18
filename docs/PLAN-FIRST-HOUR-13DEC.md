# PLAN: first hour + farming and fishing on My Land (OW-4, OW-5, OW-6)

13 Dec 2026, planner (Fable). From reading the code; NOT played, minute marks are estimates. Owner questions at the end are OPEN.

## Today, brand-new save: where a newcomer gets stuck
- 0:00-1:30 maker ends with a hotel room shape choice before any room was seen.
- 1:30-4:00 walk, pour, first coins, start a brew: good.
- 3:00-5:00 cook step: four hidden sub-actions under one line, "hatch" and "food stash" are one thing, no wait line (OW-2).
- 5:00-8:00 "set prices" (a chore with no reason), then "hang a piece" (Catalog, Build and letter pop in together).
- about 8:00 "walk to the square", then the guide ENDS: big town, no goal.
- 7:00-9:00 mugs run out; collecting the brew and loading the tap are not guide steps.
- 10:00-15:00 the land is taught by one text card (its 8 guide steps carry movedTo = off); two farming pins (land + farm); up to 4 New cards in 5 minutes.
- 15:00-25:00 THE CLIFF: turnips gone, nothing servable, no guests, nothing says turnips come from the land.

## Reworked first hour (one story, one pointer, lines max 8 words)
1. Tavern (1-5 min): "Tap the floor to walk" / "Pour ale for your first guest" / "Serve two more thirsty guests" (new) / "Start a brew of root ale".
2. Your land, fills the brew wait (5-14): "Go out the door to your land" / "Plant your turnip seeds in the soil" / "Catch a fish in your pond" / "Hold to punch a dirt block" / "Punch the grown turnips to harvest". Hidden meanwhile: today card, quest chip, finds, forage, landmark toasts, pond tile, people.
3. Back to the bar (14-22): "Your ale is ready: tap the barrel" / "Put the mugs on the tap" (new event tap_loaded) / "Cook a roasted turnip at the stove" with state lines ("Tap Cook", "Cooking: 0:14", "Take the dish from the stove", "Put the dish in the food stash") / "Hang a piece on the tavern wall".
4. Town (22-30): "Walk out to the castle square" / "Buy turnip seeds at the Seed Barrow". End card "You run a tavern now" opens Try next.
Later: at most one New card every few minutes, never while a guest waits; when nothing can be served: "Out of turnips: grow more on your land". "Set your prices" moves to the cravings card.

## Farming and fishing into My Land
Already there: planting any seed, splicing, harvest drops, companion rows (cap 120), gen 2 field with soil bed, pond, dock, well, pond fishing (no rod), bucket, stocking, trees, forage, finds.
Missing: tavern-to-land door (oneWorld.ts trial, flag off), land teaching and marks, farm/garden wording and Go targets, a switch for the land's people (realmRoadFolk3d.ts). No online farming exists; the park's fishing is solo.
To verify while building: bait tray on the land, land catches write fishRecords with ledger reason 'fish', awaySummary counts realm plants.

Existing players (nothing is ever lost):
- Farm plants (seed, splice partner, timers) and blocks, precious ones too, go into a "moving crate"; timers keep running; ripe ones harvest from the crate; one tap replants.
- Old room kept verbatim as `farmArchive` for one version (repair path); upgrade levels recorded, no refund now.
- Lakeside / town park unchanged ("fish with others"). Book, trophies, legendary road, quests: by item, unchanged. Staging ids unchanged.

Migration SAVE 56: pure `retireFarm(state, at)` (idempotent), crate never straight to the bag, fast-check conservation + fixtures (fresh, mid, late, precious, legendary mid-growth, full bag, migrated twice); DB backup, server first.

CLAUDE.md rules that change: sections 1, 5 (room kinds, BLOCKS places, BLOCK REALM), 9 (farm upgrade sinks), 10b (first bullet), 10d, 14 (STAGED DISCOVERY, TUTORIAL), CURRENT STATE, SAVING, FILE MAP (and BRIEF).

Risks: crate is new item-touching code (keep C2 and C3 apart); gen 1 lands have no soil bed (guide targets "soil or grass"); the flat plate has no pond or soil (FIXLIST L4); plant capacity drops 80 + 120 -> 120 (rerun simulate); returning players need a "Moving day" card; land phone cost during the tutorial not measured; e2e walk scripts must update with the guide.

## Build slices
A. No owner decision, no SAVE bump
- A1 cook step lines: new shared/src/guideCookWait.ts + test (like guideBrewWait.ts); progress3d.ts, guideCard3d.ts, guideFocus.ts, guideV2.json.
- A2 barrel + tap steps: guideV2.json, tavern/tavernPanels.ts, guide tests. DONE 13 Dec (NEWS; order today: brew, collect_brew, load_tap, cook, the barrel step steps aside while brewing).
- A3 New cards never starve or flood: pure `stageCardNow` in shared/src/staging.ts (waits for the guide only until the first pour; one per gap; never while an order waits); game/staging3d.ts.
- A4 out-of-turnips line: new shared/src/supplyHint.ts + test (reads guideStock.ts), small client module, one line in progress3d.ts.
- A5 guide end card opens Try next ('trynext-open'). DONE 13 Dec as a toast + auto-open (no separate end card).
- A6 land calm: flag in shared/src/config/realmLife.ts, shared/src/realm/lifeFlags.ts, realm/realm3d.ts; road folk off, animals stay.

B. Land chapter (needs Q1, Q2, Q5)
- B1 garden door opens the land for everyone (oneWorld.ts, rooms3d.ts, places3d.ts, travelMap3d.ts).
- B2 guide rework (guideV2.json + .ts, squareStart.ts, realm/guideMarkPlan.ts, realm3d.ts, hudReveal.ts, progress3d.ts) + e2e first-hour walk to minute 30 at both phone sizes.
- B3 ladder texts and pins (staging.json, travelMap3d.ts: no farm pin for staged saves).

C. Farm retirement (needs Q3)
- C1 wording and targets (quests.json, awaySummary.ts, hints.ts, try-next), no SAVE bump. DONE 18 Dec: awaySummary land line, Try next land goal, welcome card Go (quests count land plants by ledger reason already; hints.ts has no farm wording).
- C2 crate rule, pure, not wired: shared/src/farmToLand.ts + test, GameAPI getCrate / crateTake / cratePlant. BUILT 18 Dec as pure rules (packFarm, crateTake, crateHarvest, crateReplant, crateCounts / farmCounts); the GameAPI calls wait for C3 (the crate needs a place in the state). C1 part built: awaySummary counts land plants.
- C3 SAVE 56: save.ts + fixtures, "Moving day" card + crate panel, remove farm pin / door / rows, CLAUDE.md + BRIEF.
- C4 one version later: delete farmScene.ts and farmPond3d.ts, drop farmArchive, rerun simulate.

## Owner questions (OPEN) with recommendation
1. Tavern's garden door straight onto your land for everyone? YES.
2. Tutorial land: today's island or the flat plate? ISLAND now (has soil and pond).
3. Old farm rooms into a moving crate, timers kept, all blocks back once, no refund now but recorded? YES.
4. Is the town park enough as "online" for now, online farming later? YES.
5. Remove "set your prices" from the first steps, no people on the land (animals stay), hide finds/forage/landmarks until the land chapter is done? YES. Optional: move the hotel room shape choice to the first hotel visit (changes a section 8 rule).
