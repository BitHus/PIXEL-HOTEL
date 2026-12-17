---
name: gpt-codex-second-builder
description: Since 15 Dec 2026 ChatGPT/Codex also builds and ships to main; fetch and check origin/main before any work
metadata:
  node_type: memory
  type: project
  originSessionId: 0699d231-e469-407d-aa4c-ba33f4d286a1
  modified: 2026-12-17T17:30:16.154Z
---

On 15 Dec 2026 the owner set up a second builder (ChatGPT, which the owner calls Astra 6.3, via Codex) in `C:\Users\ajren\pixel-hotel-gpt`, branch `cloud/gpt-1`, and said it may also ship (push main and deploy). By 17 Dec it had pushed 50 commits to main. Its handoff notes: `docs/team/TRAVEL-17DEC.md`.

**Why:** the local PIXEL-HOTEL checkout can be far behind the live game and may hold uncommitted work that overlaps.

**How to apply:** at startup `git fetch`, compare HEAD with origin/main, and read the handoff before building. Never copy one working tree over another. Do not touch the pixel-hotel-gpt folder. Related: [[push-and-deploy]].
