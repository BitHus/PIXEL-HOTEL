# PocketBarrel team handoff

## Resume here

- Live 02175d72. Client 3663118a11e9eb6c, server 81a021ac, SAVE 69. HTTP 200 and Play on touch 360px. Both checks passed 12,549 tests. See tools/out/porter-visit-rebased.log and porter-visit-deploy.log. On 320 both choices now fit before scroll. Compare tools/out/porter-visit/evidence/2026-12-21T00-10-56.409Z/touch and 2026-12-21T00-07-14.148Z/desktop. The bench fixture needs api.setItems to refresh the grid. In Game see Inrichting for the lower pot and Spelgevoel en animatie for the five gem cuts requested by the owner.
- Earlier live 8a3d6f13. Client d78b05d387a77d8a, server 81a021ac, SAVE 69. HTTP 200 and Play on touch 360px. Both checks passed 12,542 tests. Logs in tools/out/winter-visit-rebased.log, winter-visit-deploy.log, crop-browser-winter3-{touch,desktop}.log and crop-browser-winter-candle.log. At Wren, 36 tickets became 40 after a staged fifth serve, then 0 after buying the pot. Placement used the API. Two drinking guests raised their mugs once. In Game see Spelbalans en economie and Inrichting. The last squash route shipped in 02175d72.
- Earlier live 3730facb. Client 2eb04a55803f3d6e, server 81a021ac, SAVE 69. HTTP 200 and Play on touch 360px. Both checks passed 12,528 tests. See tools/out/next-evening-rebased.log, next-evening-deploy.log and crop-browser-{direct-short,direct-desktop,plan,plate}.log. Direct garden return after seeds, one plate and planning a night after closing. In Game open Stamgasten for the next night and Spelbalans en economie for Wren. Both winter serving and Toast shipped in 8a3d6f13.
- Earlier live d0cbeeb0 includes 5a4f1cb7. Client 9aff778b25ed4048, server 81a021ac, SAVE 69. HTTP 200 and Play opened on touch 360px. Both checks passed 12,505 tests. See tools/out/shift-seed-rebased.log, shift-seed-deploy.log, crop-browser-stove.log and crop-browser-queue-desktop.log. At 320 px go through the stove for Walk to garden. Free floor taps can still hit furniture along the bar. Both shortcuts landed in 3730facb. In Game open START, the 5 games by 6 themes in Onderzoeksatlas and Spelregister for source data.
- Earlier live 9427143c includes c57b1ab8. Client d74b09299a348d82, server 81a021ac, SAVE 69. HTTP 200 and Play on touch 360px, 12,430 tests twice. See tools/out/claw-guide-rebased.log and keep-browser-*.log. The claw win used a controlled clock, real clicks and taps. Natural return used two plates and square disabled. Game vault starts at START. Find the visual examples in Werkbank.base under Kijkboek.
- Earlier live f10dbfa2 includes next visit, room fittings and a fix for a single tap opening Renown too. Client 6f0b87f329301666, server 81a021ac, SAVE 69. HTTP 200 and Play on 360px. 12,399 tests twice. See tools/out/visit-touch-rebased.log, trim-browser-stable-fix.log and trim-browser-find-final.log. The Game vault note on Renown has the timing and images. Check choices in Werkbank.base and compare note versions via node tools/out/research/version/check.cjs.
- Earlier live c05c1bd2 includes the garden route, guide gifts, cabinet and seats. Client d523b654f9fc25eb, server 81a021ac, SAVE 69. HTTP 200 and Play on 360px. 12,330 tests twice. See tools/out/garden-rebased.log, garden-browser-cook-*.log and garden-browser-grab.log. The local claw used one free attempt on each screen. No prize won.
- Earlier live a6ea348f includes shared recipe shortages, returning to Regulars and fair prizes. Client 867eeed9adb90295, server 81a021ac, SAVE 69. HTTP 200 and Play on 360px. 12,316 tests twice. See tools/out/prizes-rebased.log and prizes-browser-*.log. Local L2, L3 and cellar passed with a prepared player and a mug.
- Earlier live 870d0325 includes wall recovery. Client 17c428ca3b4d4e8c, server 81a021ac, SAVE 69. HTTP 200 and Play on 360px. 12,307 tests twice.
- Earlier live 4cebae4c includes requested finds. Client 051d32bfd9b9b580, server 81a021ac, SAVE 69. HTTP 200 and Play on 360px, 12,286 tests twice. See tools/out/finds-rebased.log.
- Earlier live 1d8a825e includes the first shift and exact requests. Client c7e9c4340441bd5e, server 81a021ac, SAVE 69. HTTP 200 and Play opened on 360px. Both checks passed 12,283 tests. See tools/out/regulars-rebased.log and regulars-browser-*.log. Local service used a ready mug.

- In Game open START, then 01 Herberg or 05 Speelproeven. The guide probe is De tutorialkikker. See tools/out/frog-collision, frog-visit and drag-probe for local screenshots. The before/after comparison uses fixed starts. Keep automatic table payments distinct from garden pickups.
- Current area is the tavern. Keep the ongoing goal through local commits. Ship completed green bundles under GPT-START.md and verify live. Start the next authorised Goal yourself immediately after the current area is complete.
- Earlier live c8ee3d60, client bc176ba01584d6f7, server 81a021ac, SAVE 69. 12,260 tests, types and build passed. See tools/out/fire-verified.log, fire-dry.log, fire-tonight.log and hearth-play/. Prior full play run in tools/out/inn-verified.log.
- First shift checked through payment. The guide grants 20, the guest pays once after drinking. Use tools/studio-play.mjs to verify the keeper stays in view after closing the bag. Seven layouts and 44 seats passed local path checks. See tools/out/inn-layouts and tools/out/next/wall-visit.mjs.
- Local finds passed on desktop and emulated touch. Two staged visits with the introduction skipped. See tools/out/studio-find/touch.webm. Check concurrent Show Me and Caller work before changing dialogue. Cabinet and curtains passed the staged desktop and touch test with a fixed camera. See tools/out/cabinet/after-hook.log. Check fair prizes in e2e/tools/prize-play.mjs and shared ingredients in e2e/tools/tonight-play.mjs pair. For garden-play use both touch and desktop. The clock skips plant growth. Check the first garden button before scrolling, the harvest shortcut and the resulting stew. The extended garden-play script also advances cooking and seats Hob for a second visit. Check the real order, the tray, the handover and the leftover dish. Keep Next visit distinct from Later. Last-crop warnings tested with keep, spend, brew, three and four turnips. Natural return with square disabled and two plates at the hatch gave one payment of 29 on desktop and 320px. Compare tools/out/keep-browser-natural-*-retry.log. Desktop reached Root ale from an empty seed bag with one potato and a growth skip. The 320px queue test gave Tam the held mug and left two waiting. See tools/out/crop-browser-*.log. Check the user-selected route at the door, then the stove, and keep the normal service choice separate from the automatic tap close. Review both gameplay and the artwork in the local Game vault before shipping.

## Start and resume

Local verification on 20 Dec passed all 12,257 tests, typecheck, build and five browser scripts. See tools/out/inn-verified.log. The studio runner limits Vitest concurrency to six. The phone captures cover emulated input. No real handset or online account was used. The hearth pass adds three tests and a separate browser check. Run node tools/studio-listen.mjs for the offline audio preview. The local Herberg-luisteren.html uses the existing sound layers. The owner still needs to listen before shipping a change to that mix.

On the GPT PC use tools/out/studio in the GPT workspace. Keep its parent Git storage in tools/out/inn60. Run commands below at the studio root. The outer working tree and the other manager's folders have independent work. Never clean them. Check git status -sb, git worktree list, git fetch origin, git branch -r --sort=-committerdate and git log -3 --oneline origin/main. Inspect the outer repository's branch tips read-only too. Check which changes actually reached main before starting a roadmap item.

20 Dec baseline 81a021ac, SAVE 69. Local bundle setup/studio-20dec. The other manager's Show Me (6b370f01) and jewel case (72a32a14, SAVE 70) are separate work. Recheck at sync. Give the guest's pending request and thanks priority over admiring a jewel. Retest both display types if the case lands.

Local c4a8e604 passed 12,239 tests plus service and plinth checks. The next batch combines a dry tap with preparing a favourite for tonight and clearance for the stove. Follow with the first shift through payment, kitchen clarity and the remaining room audit. See [the roadmap](../ROADMAP.md). Stay in the tavern until its work is complete, then fishing, mining, crypt, blocks, items and clothing in that order. Record the last green commit, evidence, remaining risks and next player action at each handoff.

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

## Local preview

On the GPT PC open Speel-herberg.cmd from the outer workspace for the 3D game on loopback port 5187. Online play and cloud saves are disabled there. Team.cmd opens the code viewer. Local audio preview and screenshots stay in tools/out.

## Team view

Run node tools/team-code.mjs for six local source panes. Keys 1 to 6 expand, brackets switch files, arrows scroll, 0 returns, Q exits. Green marks saved edits observed since startup. The status line is the last report by role. Keep file assignments in tools/team-code.mjs current as tasks move. From the studio root use node tools/team.mjs ROLE bezig "short task" and replace bezig with klaar, wacht or fout when the status changes. Roles are manager, art, release (gameplay), motion, ui and tester. The viewer reads local files. It has no access to private conversations. Run only one browser suite at a time on this PC.

## Checks and release

- Install with npm ci in a clean checkout and install Playwright Chromium if missing. npm run dev serves the game at /three.html.
- Run npm run studio:check for the full check and eleven browser runs in series. Inspect tools/out/studio-play, studio-plinth, studio-dry, studio-tonight, studio-find, cabinet, studio-prizes, studio-levels, studio-garden and hearth-play. The disposable brew fixture advances a timer after the player starts brewing. The evening fixture uses Monday UTC to verify known guests and filtered favourites. Phone emulation still needs a real device pass for performance.
- Run node tools/studio-live.mjs to check public HTTP, client metadata, health and SAVE before release. During a release compare the actual asset hash with --client and the server commit with --server only when the server was deployed.
- On release, stage only reviewed paths. Check git diff --cached --check and the complete diff against origin/main. Exclude scratch output and other teams' work. No server, SAVE or API changes in this client bundle.
- Run npm run check before and after a clean fetch and rebase on origin/main. Repeat affected browser checks. If main moved review the delta again. Stop on failure or conflicts. Never force push. Push the reviewed commit to main and back up cloud/gpt-1 only by fast forward.
- Use tools/deploy.sh on the exact pushed commit with the configured host and SSH access. Follow docs/OPS.md. Verify live version, health and the actual interaction. Record live evidence separately from local results. No server data changes.
