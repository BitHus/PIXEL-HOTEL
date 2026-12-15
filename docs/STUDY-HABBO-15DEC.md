# Habbo study | Making a room worth entering

15 December 2026 · PocketBarrel 3D · Research and design only

**First play check.** Ask a new keeper to find a neighbour's door and then an open player room.
Watch whether they can predict where each tap will take them before pressing it.

## Evidence and limits

- [Habbo's Navigator guide](https://help.habbo.com/hc/en-us/articles/360011619999-The-Navigator) separates staff recommendations, popular spaces, events and personal history. These categories answer different questions about what a visitor can do next.
- [Official room event instructions](https://help.habbo.com/hc/en-us/articles/360011619899-Events-Promotion) describe paying for visibility. They establish how listing works and provide no evidence that a listed host is still running a game.
- [Wired documentation](https://help.habbo.com/hc/en-us/articles/360011620099-What-is-Wired-Furni) separates actions, conditions and results. Its troubleshooting advice reveals that a layout can look complete while missing a required link.
- [Habbox's queue walkthrough](https://habbox.com/guides/wired/guide-automatic-queue) is a community example of assigning seats as guests enter. It illustrates the coordination problem. It cannot tell us how common such rooms are.
- [Builders Club support](https://help.habbo.com/hc/en-us/articles/360011621659-What-is-Builders-Club) explains trying layouts and the visitor restrictions that can follow membership expiry. [Room bundle rules](https://help.habbo.com/hc/en-us/articles/4402386473874-Sellable-room-bundles) distinguish furniture eligible for reproduction from special items and trophies.
- One [returning player](https://www.reddit.com/r/habbo/comments/1vshvv9/are_there_any_guides_for_new_players/) found the dense HUD and several unfamiliar resources confusing. Treat this as anecdotal motivation for a comprehension test.

## Compare the December 1 studies with the current client

The [deep study](RESEARCH-DEEP-HABBO.md) proposed alignment tools. [Build mode](../client/src/three/build/build3d.ts) now imports alignment, aisle warnings and seat feedback.
The [media study](RESEARCH-MEDIA-HABBO.md) proposed four saved looks. D24 already has four device-local outfits. A mannequin remains open.
[Local neighbours](../client/src/three/hotel/hotelSource.ts) populate Travel's Rooms list. [Open doors](../client/src/three/online/openDoors3d.ts) separately lists players who opted in.
[Online visits](../client/src/three/online/visit3d.ts) already allow a guest to walk and sit in a read-only suite. Townsfolk still have a doorstep interaction.
The [December 15 checks](COMBO-COVERAGE.md) already cover a guest sketch, bandstand notes, revisits, pinned badges and a quiz.
Use the following proposals within existing [roadmap tasks](ROADMAP.md). No additional room browser is needed.

## Five experiments

### 1. FH-S · Give a townsfolk room a street address

[Rooms](../client/src/three/game/travelMap3d.ts) labels townsfolk but only [after travel](../client/src/three/hotel/hotel3d.ts) does the player learn that visits end at their doors.
Put “Find door · Lantern 3” beside the existing townsfolk label, using the actual landing and one-based slot from [doorOfNeighbour](../shared/src/grandHotel.ts).
**Dependency.** Resolve local rows only. Preserve My room and real player destinations. Avoid making a promise to enter.
**Check.** Search one resident per floor at 360 px. Walk from the lift using the printed address, then compare with the row shortcut.

### 2. F-TR5 · Rehearse serving the table

While aiming a tabletop decoration, briefly outline where a plate would land for each chair. Let the builder spot a conflict before placing a tall vase.
Keep [comfort feedback](../client/src/three/tavern/seatGlowPlan.ts) distinct. A comfortable seat can still have an awkward sightline.
**Dependency.** Use current seat assignments and the displayed plate positions in [living tables](../client/src/three/tavern/livingTables3d.ts). One preview at a time, no new placement rule.
**Check.** Rotate the table, remove a chair and cancel. Only the remaining place settings should appear. No real dish, score or order changes.

### 3. SQ13 · Give a quiet square a social starting point

The [empty door list](../client/src/three/online/openDoorsModel.ts) currently suggests opening your own room. Offer a public alternative on that same card.
When the square has seating, give directions to a paired bench by a landmark. A newcomer can meet someone while keeping their suite closed.
**Dependency.** Use a fixed public landmark. Keep the existing member-only list and its disabled state. Do not promise anyone is waiting.
**Check.** Start alone with a private door. Find the bench, seat a second player and leave. Neither account changes door settings.

### 4. D24 · Explain a mannequin's outfit piece by piece

Give each displayed outfit a local fitting card. Mark pieces already owned and show one existing acquisition hint for the first missing piece.
A keeper can reproduce the apron from a festival display without being told to buy an unavailable hat.
**Dependency.** Wait for the mannequin model and approved display data. Use the viewer's wardrobe locally. Never publish wardrobe counts or grant copies.
**Check.** Preview with one worn item, one spare and one unavailable item. Closing leaves all counts and the equipped look unchanged.

### 5. 5.8 · Tell late arrivals when to join

Give a hosted evening three preset sign states. “Seats open” invites a join, “Round in progress” offers observation and “Finished” removes the listing.
Show the same state on arrival so an expired invitation cannot put someone into a game halfway through.
**Dependency.** Requires 5.3, moderation and server-owned event state. Joining stays voluntary. Nobody gets moved into a seat automatically.
**Check.** Start the round while a second player has the listing open. Then disconnect the host. A stale card cannot seat anyone or charge anything.

**Leave out paid placement.** Prefer active sessions with an available next action. Selling a place at the top would favour spending even when the host has left.
**Validation scope.** Source review only. Try the address and plate preview on 360 and 412 px widths and desktop. Reserve live occupancy tests for two consenting accounts.
