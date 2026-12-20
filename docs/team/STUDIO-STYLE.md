# PocketBarrel visual review · tavern

Start with the [owner's direction and material rules](../ART-TAVERN-STYLE.md). Keep the approved indoor lighting. These 20 December game captures illustrate specific decisions. Use a fresh capture of the current build for each comparison.

| Kitchen light | Furniture scale | Waiting order | Pour in progress |
|---|---|---|---|
| <img src="../art-sheets/tavern-style-20dec/after-412-04-kitchen.png" width="175" alt="Oven light spilling across warm kitchen tiles"> | <img src="../art-sheets/tavern-style-20dec/after-pieces-412-07-pieces.png" width="175" alt="Bar with stools, chairs, tables and hearth"> | <img src="../art-sheets/calm-screen-20dec/after-order-360x780.png" width="175" alt="A single centred mug and Tap to pour prompt"> | <img src="../art-sheets/calm-screen-20dec/after-pour-360x780.png" width="175" alt="Pour gauge with a clear target and room around the guest"> |

## Build for the room

- **Light.** Follow the kitchen oven. Fire lights the tiles closest to it and fades towards the door. Keep flames brightest. Leave quiet shadows between light sources.
- **Materials.** Use the [game palette](../../shared/src/palette.ts). Give timber a walnut foot, oak body and worn tan edge. Keep big surfaces matte. Use small brass glints and crimson cloth. See the material limits and cloth exceptions in the tavern rules.
- **Scale.** One cell is one unit. The doll stands 1.36 high, seats reach 0.45–0.5, tables 0.75–0.85 and the bar about 1.0. Match the rounded silhouette of neighbouring furniture. Show how a prop stands or hangs when the camera turns.
- **Attention.** Compare the [old crowded order screen](../art-sheets/calm-screen-20dec/before-order-360x780.png) with the centred mug above. Empty tray slots and the glowing book competed with the order. Reuse the existing dark panels, font and 44 px minimum touch targets. Hide secondary prompts while the player aims.
- **Motion.** Tie feedback to the action. Watch the hand, mug and guest during a pour. Check that the target stays visible through the effect and the next order is easy to spot when it ends.

## Review before release

1. Capture the old and new builds with the same save, time of day, camera and viewport. Include desktop and narrow touch views. Check the room at normal play size first.
2. Play the changed action. Inspect idle, active and result frames, turn the camera, open and close the bag and repeat. Look for floating props, clipped text, blocked taps and effects that outstay the action.
3. Keep the paired captures with the test output. Record what you saw, the device or emulation used and any untested states. Fix visible regressions and repeat the same route.
