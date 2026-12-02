---
name: push-and-deploy
description: "Durable owner permission: push main and deploy after every green batch; never a red state"
metadata:
  type: feedback
---

Owner (17 Nov, repeated later): push to GitHub main and deploy to pocketbarrel.com after every green npm run check, without asking, as separate commands.

**Why:** the owner wants the live game to follow the work.
**How to apply:** never push or deploy red or half-finished work. The 3D game goes live once a rough version is playable, see [[game-goes-3d]].

**Update 2 Dec (owner, "also for future things"):** the standing rule is CONTINUOUS: every time a job or batch is finished and a green snapshot exists, merge it, push main and deploy to the live site (server first when SAVE changes; DB backup first), without asking again. Do not let finished work pile up in the tree: integrate per finished job (commit by file list, verify the committed state with tools/verify-snapshot.mjs when it exists, push, deploy, check the site answers 200). Never push or deploy a red state.
