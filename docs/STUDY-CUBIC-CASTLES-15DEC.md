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

## 16 December follow-up

[Build order and current status](ROADMAP.md#solo-play-first). These design notes describe possible experiments.

Four PocketBarrel experiments after reviewing docs/STUDY-CUBIC-CASTLES-15DEC.md, the older deep and media notes, and docs/ROADMAP.md. The cited mechanics are evidence. The designs and acceptance checks below are proposals. These were proposals at research time. See the roadmap for current implementation status.

### 1. BV1 + D16 | Continue the inn runner up a stair

**Evidence.** The [official item and crafting tables](https://www.cubiccastles.com/recipe_html/recipes.html) list matching checker colours on half blocks and stairs, plus a rug stair recipe. A pattern can identify a route across changes in height.
**Play.** Start a burgundy runner at the inn door. Carry its gold grain motif up two oak steps. A visitor should be able to follow the same stripe to a raised serving terrace.
**First slice.** Make a local three-piece art fixture with a landing and two stairs. Draw a thin stitched border on upward faces, a grain mark on each riser and a finished edge at the top. Rotate texture coordinates with the stair facing. Use existing stair collision and the block atlas. Start in client/src/three/blocks/blockTextures.ts and check the realm mesh in client/src/three/realm/realmChunks.ts. Leave item IDs, sources and costs for the BV1 decision.
**Check.** Turn the stair through four facings, view from both sides, then cross a chunk boundary. Borders meet with no mirrored grain. The walkable edge and draw call count stay unchanged. Compare the preview against the placed fixture on a phone.

### 2. D16 | Match an existing stair in one action

**Evidence.** The [official player FAQ](https://www.cubiccastles.com/recipe_html/faq.html) describes selecting an inventory skin and applying it to a specific door or castle. It also describes crafting choices that respond to the materials supplied. Both connect an action to a compatible object.
**Play.** Aim at a step on Your land and choose Match from the existing action hint. The next ghost uses that material and uphill direction. The first target stays untouched. This lets the keeper widen a garden stairway after switching tools.
**First slice.** Try only plank and oak stairs with an owned stack already in the hotbar. In shared/src/realm/kinds.ts, only stairs store facing. In client/src/three/realm/realmInput3d.ts, let facingFor use the sampled direction for one placement so the preview and realm3d.ts commit agree. Keep normal placement validation and the usual deliberate place action. If the stack is empty, name the piece and leave selection alone.
**Check.** Sample a north-facing stair then approach its neighbour from the side. The preview and placed step must both rise northwards. Cancel restores the old selection. Sampling never walks, punches, grants stock or places a block. Recheck the target after a stale hotbar or room change. A successful placement spends exactly one piece.

### 3. PK1 | Cross the mill chute between flour gusts

**Evidence.** The [developer's Steam description](https://store.steampowered.com/app/317470/Cubic_Castles/) presents player-made obstacle courses with slippery surfaces. [Official block notes](https://www.cubiccastles.com/recipe_html/recipes.html) describe directional acceleration. The [community transcription](https://cubiccastles.community.forum/cc-wiki/page?slug=official-item-and-block-notes) preserves the directional and repeat-trigger details.
**Play.** A flour mill bellows pushes sideways across one landing. A pennant bends before the gust. Wait for the pause or aim into the breeze with a pretend delivery. An adjacent plain path remains available.
**First slice.** Add a single optional solo practice fork to the D13 course fixture. Use shared/src/parkour.ts fixed ticks and a one-shot lateral impulse per crossing. Keep height and jump input unchanged. Draw the warning on the existing flag in client/src/three/outdoors/parkourModel.ts. Keep this fork outside recorded times and rewards.
**Check.** Replay identical inputs at 30 and 60 fps. Crossing during a puff gives one push, waiting on the pad never stacks pushes, a reset clears it, and the bypass is reachable by touch. Use a static arrow for reduced motion. Verify the normal course still produces its old landing sequence.

### 4. 5.7 + O9 | Carry a host's inn sign from the directory to the door

**Evidence.** The [official FAQ](https://www.cubiccastles.com/recipe_html/faq.html) describes finding player realms with the Sky Map. The [official catalogue](https://www.cubiccastles.com/recipe_html/recipes.html) explains that a selected castle skin changes the structure on that map. This suggests testing recognition across the transition into a player space.
**Play.** Two similar names appear in Open doors. One shows a plum lantern and the other a copper sheaf. After entering, the same small sign beside the host name confirms which room opened.
**First slice.** Start with today's visitable suites. Derive a local decorative sign from the normalized public name using a few existing glyphs and colours. Use client/src/three/online/openDoors3d.ts and the confirmed owner returned to visit3d.ts. Keep full names visible. shared/src/net/doors.ts exposes only name and occupancy. Add no visit history, public land data or new access path. A host-selected design can wait for approved land visits.
**Check.** Reorder the list by occupancy and force two names to share one glyph. Names remain distinguishable, tapping opens only the intended room, and a refused visit shows no arrival sign. Leaving or losing access clears it. At 360 px preserve the existing touch target.

**Try first.** The matching tool gives an immediate build action with existing pieces. Compare rebuilding a missing stair before and after the shortcut. Count selection taps, accidental edits and backwards steps.
