# PocketBarrel handoff for Claude, 17 December 2026

The owner wants one game across destinations. Keep the same character, camera angle, controls, inventory and hotbar throughout a trip. See docs/OWNER-DECISIONS.md.

## Sync safely
- Codex integration copy is `C:\Users\ajren\pixel-hotel-gpt\tools\out\inn60` on `cloud/gpt-1`. Leave this copy and the outer workspace untouched.
- In your own checkout, read CLAUDE.md and docs/STATUS.md. Run `git status -sb`, `git fetch origin` and `git log -3 --oneline origin/main`. Verify the latest published letter and build via version.json.
- On a clean main branch use `git merge --ff-only origin/main`. If dirty or divergent, preserve the work and use a separate clean checkout. Never copy a whole working tree over another.

## Developer map
- Under client/src/three, core/cameraPrefs.ts and cameraRig.ts share turns. firstView3d.ts keeps the initial square view facing north until the player chooses a direction.
- square/beachBridge.ts, beachPlay3d.ts and beachMove3d.ts handle the beach scene, input and return to town. Opening the bag must keep the visit alive.
- game/inventory3d.ts controls public browsing and prevents building in the room behind it. Keep the mine and crypt trip bag separate in client/src/ui/runBar.ts.
- tavern/mixedRound.ts and night3d.ts track the optional 45-second challenge. client/src/ui/ordersStrip.ts highlights the exact guests.

## Before release
- Test tavern → square → South Beach → square → tavern on desktop and touch. Rotate and zoom before and after each crossing. Tap Into your tavern at the door. Check compass reset, movement direction and visibility of the avatar.
- Open and close the bag by button and I. Check a find, the hotbar and Nella's counter. Confirm the player stays in place and inventory actions cannot build behind the beach.
- Test the mixed round from the till and invitation, including a later drink order. Check that the gold marks clear after delivery or timeout.
- Run `npm run check` on the integrated revision. Follow the project release rules and verify the deployed build against version.json and a fresh browser session.

## Kitchen follow-up for Claude
- Check the current live letter before starting. Another helping adds the till refill and Put on menu. From stove to barrel adds split cooking and a two-stove guide fix. At the hatch adds the route back to a remembered recipe, a pass bell and visible brewing.
- Start with a ripe bed and no raw turnips. Harvest, return via Tavern, use the Prep table, stock the hatch and serve the last plate. With no more of that dish in the bag or other slots, let the notice expire and tap Recipe on the empty slot. Verify the player can change direction and leave safely.
- With two stoves, leave the wrong stove open until the other finishes. Check Close, Collect and Carry to hatch. Split a harvest and try a free barrel, a busy one and a full bag. The walk spends nothing. The remaining ingredients stay available for other recipes until you choose Brew.
- Remaining device checks include offscreen markers, moving between serving and cooking, sound balance and the level-three cutaway. No server or save changes are required for these checks.

## Bag and door regression
- Leave the inn closed and disable the guide. Fill all four hatch slots with other dishes. Collect two roast turnips and try Carry to hatch. Open the bag and check both portions. Repeat after collecting a brew without loading it. Opening the normal bag refreshes it even if no coins changed.
- Turn across the entrance in a level-three hall. Look for the mug on the low wall and inside the raised wall. Player decorations take priority on the inside. Keep the runner and path to the square clear.
