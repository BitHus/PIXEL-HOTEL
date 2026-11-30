---
name: smooth-feel-requirement
description: "Owner wants everything to feel smooth (movement, input, camera, UI animations, dungeon)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 33e546c2-42c7-44f6-a1a1-adb7e3f744e8
  modified: 2026-11-16T00:40:15.010Z
---

On 16 Nov 2026 the owner said "everywhere it must feel smooth" after reporting that holding or swiping in the dungeon did not move the avatar (only taps worked).

**Why:** vibes and fun first ([[game-values-vibes-fun]]); jerky input and stop-start movement ruin the feel.

**How to apply:** for every input, movement, camera or UI animation task: no stutter on re-path, steady speed, easing, interpolation between ticks, instant tap feedback, touch must never drop input. Hold to walk and drag to steer must work in every mode (also the dungeon); fights stay one hit per tap. A standing SMOOTHNESS PASS is in docs/FIXLIST.md.
