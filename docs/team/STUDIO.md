# PocketBarrel team handoff

## Start and resume

On the GPT PC use tools/out/studio in the GPT workspace. Keep its parent Git storage in tools/out/inn60. Run commands below at the studio root. The outer working tree and the other manager's folders have independent work. Never clean them. Check git status -sb, git worktree list, git fetch origin, git branch -r --sort=-committerdate and git log -3 --oneline origin/main. Inspect the outer repository's branch tips read-only too. Check which changes actually reached main before starting a roadmap item.

20 Dec baseline 81a021ac, SAVE 69. Local bundle setup/studio-20dec. The owner wants one combined release later. The other manager's Show Me (6b370f01) and jewel case (72a32a14, SAVE 70) are separate work. Recheck at sync. Give the guest's pending request and thanks priority over admiring a jewel. Retest both display types if the case lands.

Current work is RB4 and BIG-TAV-0 glass. Follow with service in the first shift, kitchen clarity and the remaining room audit. See [the roadmap](../ROADMAP.md). Stay in the tavern until its work is complete, then fishing, mining, crypt, blocks, items and clothing in that order. Record the last green commit, evidence, remaining risks and next player action at each handoff.

## One game

Start with [the five studies and play checks](../COMBO-COVERAGE.md), [tavern feel](../PLAN-TAVERN-FEEL.md) and [the visual examples](STUDIO-STYLE.md). Translate a pattern into a decision in the current room. Use original names, art and wording.

| Reference | PocketBarrel test |
| --- | --- |
| Travellers Rest | Work backwards from a guest's order. Can you prepare, carry and serve it without losing sight of the room? |
| Growtopia | Can you turn a find into something you can grow or build and show in your inn? Check what remains when you cancel. |
| Pixel Worlds | Does a rare find suggest a next use in your existing bag or Book? |
| Cubic Castles | Can you walk around what you made, rotate the camera and still reach its working side? |
| Habbo Hotel | Can someone recognise whose room this is and what to interact with just by looking? |

For a new place, compare the doorway and return trip side by side. Walk there via the square and back on desktop and touch. Keep doll scale, camera angle, lighting logic, movement, bag, hotbar and controls. Turn, open and close the bag and use the destination. Avoid a separate interface for the same action.

## Checks and release

- Install with npm ci in a clean checkout and install Playwright Chromium if missing. npm run dev serves the game at /three.html.
- Run npm run studio:check for the full check and both browser scripts in series. Inspect tools/out/studio-play and the plinth captures. Phone emulation still needs a real device pass for performance.
- Run node tools/studio-live.mjs to check public HTTP, client metadata, health and SAVE before release. During a release compare the actual asset hash with --client and the server commit with --server only when the server was deployed.
- On release, stage only reviewed paths. Check git diff --cached --check and the complete diff against origin/main. Exclude scratch output and other teams' work. No server, SAVE or API changes in this client bundle.
- Run npm run check before and after a clean fetch and rebase on origin/main. Repeat affected browser checks. If main moved review the delta again. Stop on failure or conflicts. Never force push. Push the reviewed commit to main and back up cloud/gpt-1 only by fast forward.
- Use tools/deploy.sh on the exact pushed commit with the configured host and SSH access. Follow docs/OPS.md. Verify live version, health and the actual interaction. Record live evidence separately from local results. No server data changes.
