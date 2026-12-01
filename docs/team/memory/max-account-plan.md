---
name: max-account-plan
description: Owner 1 Dec night: owner now has Claude Max (5x usage); more workers in parallel, Fable allowed for certain tasks
metadata:
  type: feedback
---
Owner (1 Dec, cloud): "I now have a Max account, so Fable could even be used for certain things. Adjust your plan now that I have Max and go on with the game and the research."

**Why:** about 5x the usage window; the owner wants faster progress on the game and more research.
**How to apply:**
- Run more workers in parallel (5-8 at once is fine), still with separate file ownership and ONE tester / browser-heavy worker on the PC.
- Models: Haiku for mechanical tasks, Sonnet by default, Opus for shared/ rules, save migrations and risky refactors, FABLE for big design and creative synthesis (specs from many studies, original content: names, recipes, guest lines, quests) and hard planning. Say which model in WORKERS-RESUME.
- shared/ rule coders: up to TWO at once when their files do not overlap (e.g. shared/src/realm/ vs shared/src/dungeon/); SAVE_VERSION bumps stay one at a time (the second takes the next number at merge).
- Keep the wrap-up rule at about 90% of the (bigger) window.

Measured 1 Dec night: about 28% of the 5-hour Max window after ~30 worker tasks; keep ~8-12 workers running, wrap up at ~90%.
