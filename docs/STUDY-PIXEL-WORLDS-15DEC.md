# Pixel Worlds study | 15 December 2026

**PocketBarrel question**

Can a keeper see what they can do right now, before they spend a dish, buy seeds or swing a pick?

Start with the empty bait tray. A player with an empty bag can already fish. The tray sends them to cook first.
The five proposals below extend [existing work](ROADMAP.md). They are design suggestions, with play checks still to run.

## Evidence and limits

The [Steam store](https://store.steampowered.com/app/636040/Pixel_Worlds_MMO_Sandbox/) describes player-built worlds,
crossbreeding, trading and weekly fishing tournaments. The useful connection is how players move between activities.

Three entries in the [official Steam announcements](https://steamcommunity.com/app/636040/announcements/) give specific examples.

- 2.1.70 (17 November) makes Auto-Aim available in Settings. It leaves the player a choice.
- 2.1.41 (23 October) offers item details wherever items are listed and reports smoother movement interpolation for other players.
  The notes give no algorithm, latency measurements or results on crowded phones.
- 2.1.28 (12 October) shows the item rotation schedule both in event information and inside the event world.

In an [April player discussion](https://steamcommunity.com/app/636040/discussions/0/805722431784445342/), the marked reply
describes slow farming, costly mine entry and limited lures. The writer suggests funding fishing through another activity.
That is one player's route. Current costs, other players' experiences and any effect on retention remain unverified.

The [deep dive](RESEARCH-DEEP-PIXEL-WORLDS.md) already noticed item inspection. The [media notes](RESEARCH-MEDIA-PIXEL-WORLDS.md)
and [combined shortlist](COMBO-COVERAGE.md) cover the catch card, personal records, aquarium and beach barter.
The additions below come from reading the local client. No live session or device comparison was performed.

## Five small changes in priority order

### 1. Make the first cast obvious | FH-S, EUI12 and MI-12

In `client/src/three/game/baitRowTray3d.ts`, the zero-offer branch suggests a roasted turnip.
Lead with “You can fish without bait.” Keep the turnip tip if space allows and include the cue in the accessible text.
Leave the remembered dish and the hook picker alone.

**Play check** Open the tray with no dishes, cast, then use the last bait and cast again. At 360 px the hint must fit
without covering the water or suggesting a trip to the stove is required.

### 2. Show time to harvest at the Seed Barrow | T14-2

The stove and barrel already point to supplies. In `client/src/three/square/stallPanel3d.ts`, seed cards show price
and ownership. Add a line such as “Base growth 2 min” from `shared/data/crops.json` via the existing crop lookup.
Include it in the card's accessible name. Skip unknown seeds. Keep the existing purchase confirmation.

**Play check** Follow the missing ingredient hint to the barrow. Compare two seeds with different times. Check a shortfall
and a stocked bag at 360 px. Price, quantity and Buy should stay readable on both the front table and the full list.

### 3. Preview the block under the thumb action | 2.21, pending Q84

In `client/src/three/mine/mine3d.ts`, the thumbs trial already computes a visible cell with `aheadDig` to choose
the action label. Keep that result and draw one thin stationary mark on the cell only while the action means Dig.
Preserve the enemy ring, ladder priority, tap controls and all reach rules. Drop this proposal if the trial is retired.

**Play check** Face two adjacent rocks, rotate and press Dig. The marked cell should take the hit. Approach a ladder,
turn toward fog and switch controls. No stale mark or hidden block should appear.

### 4. Check for disappearing neighbours at the crowd limit | SWITCH ON TOGETHER, PB_PARK

`client/src/three/online/onlineSpace.ts` selects the nearest avatars with a session tie-break. Smoothing movement
cannot keep an avatar visible if the draw list drops it. First simulate two walkers repeatedly crossing the last slot.
Only if they flicker, retain the previous occupant within a small distance margin at that boundary. Keep the hard cap,
visibility filters, departure rules and network updates intact.

**Play check** Use a full synthetic list for the boundary case. Verify a clearly nearer arrival wins and a departure frees
the slot immediately. On two phones check ordinary walking and a long jump. Two phones alone cannot prove crowd behaviour.

### 5. Show when the featured fish changes before casting | GA6 and 5.6

When weekly fish lands, show one change date on the expanded bait tray and repeat it on the existing catch card.
Use the same week boundary as the feature. `shared/src/cravings.ts` offers a Monday UTC precedent if a clock is needed.
Keep the next species hidden and omit a ticking countdown.

**Play check** Hold the tray open across a simulated rollover. Catch immediately afterwards. Both views must agree
on the new date across time zones, with the old personal best intact.

**Leave out** A loop where players sell fish to finance the next lure would make a quiet free activity depend on cash.
Keep the free cast and let food influence which fish turn up.

## 16 December follow-up

[Build order and current status](ROADMAP.md#solo-play-first). These design notes describe possible experiments.

These are design hypotheses. I checked the 15 December study, ROADMAP, RESEARCH-PW-NETHERWORLD, PLAN-TRADE-WORLDS and the visit and winter clients. Official video evidence below comes from indexed descriptions and chapter headings. Wiki details come from indexed excerpts. I could read the Steam changelog directly. No live play, video frame review or independent confirmation of current event rules. No effect on player behaviour has been measured.

### 1. Midwinter | A frost picture that appears as you light the lamps

[Community event history](https://pixelworlds.wiki.gg/wiki/X-Mas_Event) describes snowflakes appearing inside players’ own worlds. [An older account](https://pixelworlds.fandom.com/wiki/X-Mas_Event) ties breaking one to a present. This puts a seasonal discovery where people already play. The timing and prizes for the current edition are unverified.

- **First playable slice, recommended first.** Make the existing lantern row on the Midwinter card a little frosted window. Each lit lamp clears one fixed pane to reveal a continuous picture of the keeper’s inn. The last pane reveals smoke curling above the chimney in the drawing. Reopening the card restores the picture immediately.
- **Fit.** The three world lanterns in client/src/three/realm/midwinterLanterns3d.ts already glow. The picture in client/src/three/game/midwinter3d.ts would let the keeper see the combined result away from the door. Use the same authoritative lit flags, even out of order. Draw once on change. Retain the text count and land unlock message.
- **Limits and check.** No new task, random drop, ticket, save field or animation. Light the far lamp first, reopen at 360 px, send a duplicate response and relaunch. Check only its pane clears. Light all three, then cross event close with an unclaimed reward. Claim still works once.

### 2. Player worlds | One private return ticket for a room

The [game guide](https://pixelworlds.wiki.gg/wiki/Game_Guide) describes adding the current world to favourites from its menu. [The studio’s World of the Week stream](https://www.youtube.com/watch?v=6r7esMS-R84) documents a separate public discovery format. A private choice can bring someone back to a small build without requiring a high rating.

- **First playable slice, O5 / DH7.** While visiting a suite, choose “Remember this door”. A single named return ticket on the existing visit panel can be replaced or cleared. Try it after a friend rearranges their room. Keep it independent of the visit log, friendship, hearts and BW1.
- **Limits.** In memory for this signed-in session only. Clear on sign-out or block. Store the public name only. Reuse visit(name) in client/src/three/online/visit3d.ts with a fresh server permission check on every tap. No room snapshot, online status, background polling, build rights or owner notification. A name is a destination, never proof of identity.
- **Check.** Remember A, visit B and return to A. Close A’s door, block or rename and retry. A missing or restricted destination must yield the same neutral response. Verify replacement, keyboard removal and account switch.

### 3. Co-op runs | Let friends signal whether they want to head home

[The studio’s dungeon introduction](https://www.youtube.com/watch?v=26yb5Oe0-B8) promotes exploring with friends. The [Netherworld guide](https://pixelworlds.wiki.gg/wiki/Netherworld) describes a four-key exit. A shared exit objective creates a decision once the route opens. One keeper may want to bank a find while another wants to explore.

- **First playable slice, CO-OP RUNS / 3.19.** Prototype a two-person exit card with a scripted companion on a cleared floor. Once the exit opens, each may show “Heading home” or “Still looking” next to their portrait. The companion changes their mind once. Ask each tester which action actually ends their run.
- **Limits.** NW4 already covers joining. This choice is advisory at departure. The existing Leave action alone banks the player’s bag. No majority vote, auto-exit, fee, map reveal, chat or new countdown. Real sharing waits for server-run steps and party checks.
- **Check.** One leaves with loot while the other stays. Changing a signal moves no items. Clear stale signals on disconnect, floor change and run replacement. A solo player sees no extra prompt.

### 4. Economy | Compare whole bundles for one garden project

[Official Steam notes 2.1.41](https://steamcommunity.com/app/636040/announcements/) mention a price chart scaling fix and broader item inspection. [The developer Q&A at 18:40](https://www.youtube.com/watch?v=WW8wC4zBJmI&t=1120s) explicitly raises price manipulation. Putting price context next to an item can help a decision. A chart alone cannot answer what the buyer must give for a particular project.

- **First playable slice, BV1 / EC9 / 5.11.** In a local mock stall sheet compare two offers for the exact shortfall from the border planner. For seven blocks, a bundle of six for five tokens needs two bundles costing ten with five spare. Four for four needs two costing eight with one spare. Tokens stand for the same approved barter item in both fixtures. Show the total given, received and left over. A lower unit rate can cost more today.
- **Limits.** Only compare identical item variants and payment kinds. Use whole bundles and current stock. Never estimate an exchange rate, publish a fair value, preselect quantity, reserve stock or auto-buy. Real use waits for EC1, safety gates, EC7 and versioned stalls. A mock item is no promise that blocks are tradeable.
- **Check.** Toggle the garden opening to reduce the shortfall from seven to six. Totals now favour the six-pack. Test a zero shortfall, inadequate stock and a changed offer. Invalidate the comparison before allowing a fresh confirmation. Keep the existing two-buyer conservation test.
