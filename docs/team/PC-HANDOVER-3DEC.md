# PC HANDOVER 3 DEC (18:00) — the cloud manager prepared this; do it top to bottom
Written by the cloud manager (branch ccr-d08412c1-dixcpo). Everything below is already on main unless marked RUNNING. SAVE_VERSION is still 53 (no bump today), so a client-only deploy is safe unless a later merge bumps it (check `grep SAVE_VERSION shared/src/config/player.ts`).

## 1. AUTO DEPLOY secrets (5 min, owner) — FIRST
docs/OPS.md "AUTO DEPLOY": make the deploy key, add it on the VPS, add 3 GitHub secrets (POCKETBARREL_HOST, POCKETBARREL_SSH_KEY, POCKETBARREL_KNOWN_HOSTS), then Actions > "Deploy to pocketbarrel.com" > Run workflow (server: auto). Green + site 200 + health = done; then delete the PINNED line in CLAUDE.md, docs/STATUS.md, docs/team/WORKERS-RESUME.md.
If it fails: paste the failing step's log to the PC session; meanwhile deploy by hand: `git pull && npm run check && POCKETBARREL_HOST=<ip> tools/deploy.sh origin/main`.

## 1b. Cloud network: allow the research sites (owner, on the PC only; the phone app cannot do it, and the cloud approval card was refused twice)
claude.ai (browser on the PC) > this project's cloud environment "Default" > Edit > Network access: keep Limited, add every host under docs/team/PC-RESEARCH-QUEUE.md "HOSTS" to Allowed domains (keep "Allow package managers" ticked), save. Docs: https://code.claude.com/docs/en/cloud-environments#network-access. After this, cloud researchers can read the wikis too and the PC research queue can also be worked from the phone.

## 2. Deploy today's main to pocketbarrel.com (if step 1 is not done)
pocketbarrel.com is still on ebccb5f8 (2 Dec). Today on main: update letter (Quill), bag badges / hotbar row / Sort / ready dot, toy blocks, tester fixes (first view, roof fade, target depth), Midwinter Lights (starts 15 Dec, preview ?season=midwinter), castle square CS1 (flag off, ?square=1), furniture R4, realm water 3D + bucket + fish any water. Plus whatever the running workers land (see STATUS line 3).

## 3. Look on a REAL phone (owner, 10 min) — the cloud can only test headless
- Login: does Quill's letter appear and read nicely?
- ?season=midwinter: snow, lanterns, the Midwinter card in the Menu.
- ?square=1: walk to the Seed Barrow, buy a seed. Does the square feel like a market?
- Realm: water, a forged bucket (scoop/pour), fishing in a pond. Spring cushion bounce (toy blocks).
- Tell the manager what feels wrong; the cloud fixes it.

## 4. Deeper research (PC only: the cloud network blocks wikis, Steam, Reddit) — full list + hosts: docs/team/PC-RESEARCH-QUEUE.md
Cloud researchers work from search snippets. On the PC a researcher can read the real wiki pages. Worth it for: docs/RESEARCH-NEXT-BUILDS-3DEC.md (dyes, pond stocking, tool tiers, market stalls, nameplates; RUNNING in the cloud) — check its [inferred] claims against fandom wikis / Steam guides and correct the doc.
Optional: allow the hosts for cloud research in the environment network settings (only from the PC; the cloud cannot change it).

## 5. Merge anything the cloud left on branches
`git fetch --all && git branch -r | grep -E "cloud/|ccr-"` — everything finished is already merged into ccr-d08412c1-dixcpo and main; a branch newer than main = still in progress, leave it to the cloud manager.

## 6. Open with the owner (none urgent)
- L6 picks were made by the manager (crown green, lava-free door zone, Jump/Punch stay, Midwinter numbers as built). Veto if you disagree.
- Castle square: when 4+ stalls are open the manager proposes turning the flag on and shrinking the menu shop to packs (CQ5: after the tester + your 10 minutes).
- 14 Dec: Midwinter letter (the manager adds it; on the PC just deploy).
