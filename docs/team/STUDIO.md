# PocketBarrel: one game, checks and release

Short since 22 Dec 2026. Old handoffs and evidence paths: docs/archive/STUDIO-tot-22dec.md (history).

## Resume here

State, order of work and what is in the bundle: docs/ROADMAP.md (NOW). Running agents: C:\Users\ajren\pixel-hotel-team\WORKERS-RESUME.md, top block. All areas are worked on at once and the tavern always has an agent. Do not keep a second state here.

## One game

Start with [the five studies and play checks](../COMBO-COVERAGE.md). Tavern work also uses [tavern feel](../PLAN-TAVERN-FEEL.md) and [the visual examples](STUDIO-STYLE.md); other areas use their own mood from Art direction and the area spec. Translate a pattern into a decision in the current room. Use original names, art and wording.

| Reference | PocketBarrel test |
| --- | --- |
| Travellers Rest | Work backwards from a guest's order. Can you prepare, carry and serve it without losing sight of the room? |
| Growtopia | Can you turn a find into something you can grow or build and show in your inn? Check what remains when you cancel. |
| Pixel Worlds | Does a rare find suggest a next use in your existing bag or Book? |
| Cubic Castles | Can you walk around what you made, rotate the camera and still reach its working side? |
| Habbo Hotel | Can someone recognise whose room this is and what to interact with just by looking? |

For a new place, compare the doorway and return trip side by side. Walk there via the square and back on desktop and touch. Keep doll scale, camera angle, lighting logic, movement, bag, hotbar and controls. Turn, open and close the bag and use the destination. Avoid a separate interface for the same action.

## Checks

- Install with npm ci in a clean checkout and install Playwright Chromium if missing. npm run dev serves the game at /three.html.
- Agents run their own tests while working and npm run check once at the end; the manager runs one full check per bundle. Read the exit code.
- npm run studio:check adds the browser runs in series for the tavern. Run only one browser suite at a time on this PC. Phone emulation still needs a real device pass for performance.
- Local, published and live evidence are three different things. Record them apart.

## Release (manager only)

- PUSH AND DEPLOY ONLY AFTER THE OWNER'S YES, ONCE PER BUNDLE (owner, confirmed 22 Dec 2026). Agents commit on their own branch and never push or deploy. Never with a red check, never a force push.
- Stage only reviewed paths. Check git diff --cached --check and the complete diff against origin/main. Exclude scratch output and other teams' work.
- Run npm run check before and after a clean fetch and rebase on origin/main. Repeat affected browser checks. If main moved, review the delta again. Stop on failure or conflicts.
- Use tools/deploy.sh on the exact pushed commit (docs/OPS.md). A SAVE bump or server change: database backup, then server first, then client.
- node tools/studio-live.mjs checks public HTTP, client metadata, health and SAVE. Compare the actual asset hash with --client, and the server commit with --server only when the server was deployed. Then try the changed action live.
