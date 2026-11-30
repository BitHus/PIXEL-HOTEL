---
name: usage-90-rule
description: At about 90% of the usage window (before the reset) wrap up big work, merge and push, then do only small tasks
metadata:
  type: feedback
---

17 Nov 2026 owner: "when hitting 90% on the reset, merge big things and only work on small things".

**Why:** usage is tight; they do not want a big batch cut off half-done when the limit hits, and the work should be safe on main.

**How to apply:** when usage is about 90% of the window (a warning from the harness, or the owner says so; the manager cannot see the meter itself): stop starting big tasks and new big workers, let running workers finish at a safe point (PAUSE NOTE), run `npm run check`, commit, merge to main and push (push permission as in [[push-and-deploy]]), update docs/STATUS.md, then only small tasks (bug fixes, data tweaks, docs) until the reset. Related: [[worker-rules]].

17 Nov follow-up: act when the harness usage warning shows (no need to ask). After the wrap-up keep working on small tasks and use the remaining usage right up to 100%; do not idle: the owner always comes back after the reset. Keep docs/STATUS.md current so the next session continues at once.
