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
