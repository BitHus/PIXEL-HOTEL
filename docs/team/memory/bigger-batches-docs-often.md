---
name: bigger-batches-docs-often
description: Owner 17 Dec - ship finished work in bigger bundles, update docs more often
metadata:
  type: feedback
---
Owner 17 Dec 2026: ship in bigger batches (several finished jobs in one check + deploy) and update the docs more often.
**Why:** every ship costs a full check run (time, PC load); frequent docs mean nothing is lost.
**How to apply:** collect finished worker branches and ship them together; only a real breakage goes alone. After every worker report write the state to docs/STATUS.md + pixel-hotel-team/WORKERS-RESUME.md. Related: [[push-and-deploy]], [[owner-17dec-delegation]].
