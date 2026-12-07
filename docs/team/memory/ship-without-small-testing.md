---
name: ship-without-small-testing
description: "Owner 7 Dec - keep building after online; no extra test rounds for small things, the owner finds issues while playing"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 17b9f35e-787b-44a5-84c0-e318544e2215
  modified: 2026-12-07T22:33:00.780Z
---

Owner, 7 Dec 2026: "daarna gewoon door met de game, ik speel af en toe wel gewoon de game. gaande weg test ik wel, heeft geen zin om met elk klein ding eerst te testen voor mij. dat is onnodig veel werk"

**Why:** testing every small thing first costs more than it brings; the owner plays now and then.

**How to apply:** after each batch go straight on with the roadmap. Small changes: npm run check green, then ship; no tester round, screenshot sheets or "please try this" lists for them. Still verify properly what could hurt players or data (saves and migrations, online, accounts, money, safety). This reading of the sentence is mine; the owner was told it and may correct it.
