# Cubic Castles study | Finding a way in and building a way back

15 December 2026 · PocketBarrel 3D · Research and design only

**First play check.** Start with seeds, an empty barrel and the one-world trial. Follow Try next.
Can the keeper plant a turnip and find the tavern again using only instructions visible in that mode?

## What the sources establish

- [Raptisoft's Steam description](https://store.steampowered.com/app/317470/Cubic_Castles/) ties building to exploring someone else's creation and running an obstacle course. A build can be evaluated by walking it.
- [Official announcements, 2 December, Best Realms of 2026](https://steamcommunity.com/app/317470/announcements/) include farms and workshops alongside scenic builds and courses. The [event rules reproduced on the forum](https://cubiccastles.community.forum/threads/event-best-realms-of-2026.373/) require a category and a way to travel to the entry. This supplies contest details missing from the December 1 research.
- The [24 November developer roadmap in the same feed](https://steamcommunity.com/app/317470/announcements/) describes putting client and event infrastructure ahead of major holiday events. These were plans at publication. The [App Store review “Fun but Repetitive”](https://apps.apple.com/us/app/cubic-castles-sandbox-mmo/id898651223) gives one player's anecdotal reason to try that order. They enjoyed player activities but tired of repeated seasonal hunts.
- The [community beginner guide](https://cubiccastles.community.forum/cc-wiki/page?slug=your-first-steps) describes a home symbol and follow-up quests. A [returning player](https://steamcommunity.com/app/317470/discussions/0/3104642254772654444/) struggled to find home. That older anecdote suggests a test for changed routes.
- A [player's controls critique](https://steamcommunity.com/app/317470/discussions/0/3810659147974923794/) describes unwanted walking when aiming at blocks. It is anecdotal. Check the same intention on touch before changing movement.

## What has changed here

The [deep study](RESEARCH-DEEP-CUBIC-CASTLES.md) relied on snippets and raised questions about airborne placement and realm sound.
[Realm input](../client/src/three/realm/realmInput3d.ts) now has airborne placement, a face preview and hold-to-draw.
The [media study](RESEARCH-MEDIA-CUBIC-CASTLES.md) proposed musical paths. [Toy models](../client/src/three/realm/realmToys3d.ts) already include playable keys, a spring and a bell.
[Arrival](../client/src/three/realm/realmArrivalPlan.ts) has its own introduction and signpost. [D13](../client/src/three/outdoors/parkourModel.ts) already draws practice flags.
Keep the [five existing checks](COMBO-COVERAGE.md) for occlusion, roof previews, deliveries, lanterns and contest framing. These experiments answer different questions.
The IDs below refer to [the roadmap](ROADMAP.md). They add no scheduled work or approved rewards.

## Five experiments

### 1. FH-S / T14-2 · A route that survives a mode change

[Try next](../client/src/three/game/tryNext3d.ts) directs a keeper with seeds to the land pin. [Travel](../client/src/three/game/travelMap3d.ts) hides it in the [one-world trial](../client/src/three/game/oneWorld.ts).
Use the garden door as the landmark in that mode. In the tavern point to the door. Elsewhere, point to Your tavern first. Keep the existing map shortcut where available.
**Dependency.** Use the active travel mode and current place. Door availability alone cannot distinguish the modes.
**Check.** Repeat from the suite and tavern in both modes. Every named target must exist. On the land itself give the planting action immediately.

### 2. D16 · Show when a placement will move the keeper

A dim ghost currently signals distance. Add a pair of bootprints to the existing action hint only when a distant placement will first walk closer.
Keep the selected face exact. A nearby fence should still place at once. A blocked face keeps its refusal reason.
**Dependency.** Reuse the input decision in realmInput3d and the current movement mode. No second pathfinder or new action.
**Check.** Aim at the same face from just inside and outside reach. Compare tap-to-walk with thumbs. A stationary control mode must never promise a walk.

### 3. BV1 · Count a garden border before laying it

When inspecting a path block, offer a tiny example of a three-by-four vegetable bed. Mark corners once and show “10 edge pieces, 7 in bag”.
The builder can plan a crop patch for the tavern without spending blocks to learn the shape.
**Dependency.** Static diagram in the existing item card and a count from the bag. No automatic placement or purchase.
**Check.** Try zero, seven and ten pieces. The diagram always has ten occupied edge cells and two empty centres. Closing leaves selection unchanged.

### 4. PK1 · Rehearse one difficult turn

Before publishing a course, let the builder try the jump immediately after a selected checkpoint. Use the existing flag with a striped practice ribbon.
**Dependency.** Wait for editable checkpoints. Reuse D13 movement locally. Keep practice outside the timed run and visitor results.
**Check.** Start at the middle flag and reach the finish. Record no time. Remove the flag during editing and ensure the old practice start disappears.

### 5. BW1 / O9 · Give visitors a practical judging prompt

For a working garden theme, ask “Can you find the harvest basket from the gate?” Let the entrant preview the visitor's first walk before submission.
Show one preset prompt with the existing contest card. A local preview should reveal a blocked sightline even before voting exists.
**Dependency.** A real entry needs approved read-only land visits, moderation and an owner submission. Keep the tavern interior private.
**Check.** Put a hedge across the route. Visitors can walk and leave but cannot remove it or collect crops. A closed entry drops out of the tour.

**Leave out third-party submissions.** The 2026 rules allow nominating someone else's build. A PocketBarrel farm can contain a personal layout. Let its keeper choose whether to publish.
**Validation scope.** Source review only. Run the first two checks at 360 and 412 px and with a mouse before scheduling any multiplayer work.
