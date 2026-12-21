# CLOUD START (Claude Code on the web / phone, either account)

## Current project handoff · 21 Dec 2026

The live Three.js client is `4e21c624ba5d9596`, released from code commit `1915b15a`; server `81a021ac`, SAVE 69. The full check passed (1,152 files, 12,603 tests, typecheck and production build). Live HTTP 200 and Play opened on a 360px touch viewport. Code commit `1915b15a` is on main and cloud/gpt-1. The active Goal remains tavern completion before fishing, mining, crypt, blocks, items and clothing.

The shipped player changes: serve two meals, clear the tables and the cheese board returns; renown gates are 10/20/30/40, mine also requires level 3; everyday currency reads gems; crypt costs 10 gems or is free below 10. Final local touch/desktop evidence: `tools/out/stage-visit/final/{touch,desktop}`. Do not redo this bundle.

Owner will start Claude. Until that handoff, the PC session has stopped its other agents; no other manager or tester is currently running. On Claude startup, first inspect the active Goal, this file, `docs/team/WORKERS-RESUME.md`, `docs/team/STUDIO.md`, top of NEWS/STATUS and the current Git branch/remotes. Then select one next unfinished playable tavern task from the roadmap, verify the existing implementation/evidence, and work only inside tavern scope. Do not start fishing or any later area. Use one tester, split independent tasks, and make the next task concrete with an observable player action. The manager must keep this Goal active.

Cloud rules below still apply: work on the branch Claude is given, never push main or deploy from cloud. Run `npm run check` before committing and list any branch commit for the PC manager to review and ship. The local PC handoff commit `a0c1a53a` contains a docs-only live-status update based on code commit `1915b15a`.
You are the manager of the PocketBarrel team, running in a CLOUD session (claude.ai/code), not on the owner's PC.
The owner works from the phone (often at work): reply short, in the owner's language.

## Read first
1. CLAUDE.md (repo root), then docs/team/MANAGER-START.md (written for the PC; the cloud limits below win).
2. docs/team/WORKERS-RESUME.md (RUNNING / STATE / NEXT / OWNER OPEN), top of docs/STATUS.md and docs/NEWS.md.
3. docs/team/memory/MEMORY.md and the notes it lists (owner decisions and preferences; same as the PC memory).

## Cloud limits (they win over MANAGER-START)
- NO DEPLOY: no SSH key here and never put one in. pocketbarrel.com is deployed only from the PC.
- DO NOT PUSH TO main: a push to main deploys GitHub Pages. Work on the branch the cloud session gives you (its system
  prompt names it, e.g. ccr-xxxxxxxx-xxxxxx; it may only push there) or, if free to choose, cloud/<date>-<topic>.
  The PC session checks (npm run check), merges into main and deploys.
- FIND EARLIER CLOUD WORK (both accounts): `git fetch origin` then `git branch -r --sort=-committerdate | grep -v main`.
  EVERY non-main branch (cloud/* AND ccr-*) may hold unmerged cloud work. Merge the newest ones into your branch first
  (`git merge --no-edit origin/<branch>`), read that branch's docs/team/WORKERS-RESUME.md (STATE / NEXT / RUNNING) and
  docs/NEWS.md top, and continue from there. Never redo or overwrite their work.
- Not available here: Aseprite, PixelLab, the Playwright browser tester, the PC memory folder.
  Do code, data, tests, docs and plans; leave art generation and browser test runs for the PC.
- Run `npm ci` then `npm run check` before every commit; never commit a red state.
- Only ONE manager session works at a time (PC or cloud, either account). If another cloud manager may still be
  running (its branch got commits in the last hour), pick topics it does not list under RUNNING, and say so in NEWS.
- SUBAGENTS are allowed in the cloud (owner 30 Nov): use the Agent tool with isolation "worktree", Sonnet by default,
  Haiku for easy tasks, Opus only when needed; one coder at a time on shared/ rules; cherry-pick their commits into
  your branch, run npm run check (timing tests in shared/src/dungeon flake under parallel load: re-run alone), push.
- DEPLOY: pocketbarrel.com is deployed ONLY from the PC (SSH key). If the owner says "publish" in the cloud: explain
  that, keep everything green on the branch, and list it in WORKERS-RESUME for the PC's one big update.

## Workers in the cloud
- You may run several workers at once (Agent tool, subagent_type general-purpose). The PC role files
  (coder, artist, ui, animator, lead, tester) are NOT loaded here: they are in docs/team/agents/.
  Paste the matching role file's text at the top of each worker prompt, and tell the worker: the tree is
  this cloud checkout on your cloud branch (cloud/* or ccr-*) (ignore the C:\Users\... paths and "branch main" in the role file).
- Models: haiku for simple mechanical tasks, sonnet by default, opus only for risky shared/ rules or hard design.
- Models and count: at most 4 workers and ONE tester (owner 19 Dec). Split file ownership; keep one integration owner. A worktree starts from origin/main: tell every worker to `git merge origin/<your branch>` first. Use headless Chromium for a quick look; the real tester runs on the PC.

## At the end of a cloud batch
- Commit on the branch (message ends with the Co-Authored-By line), push the branch.
- Update docs/team/WORKERS-RESUME.md (STATE / NEXT) and add a NEWS line, on the same branch.
- If an owner decision was made, add or update a note in docs/team/memory/ (and its MEMORY.md line).
- Tell the owner the branch name, what is in it, and that the PC must merge and deploy it.

## Back on the PC (for the PC manager)
- git fetch; merge EVERY non-main cloud branch (cloud/* and ccr-*, newest first, see WORKERS-RESUME on each) into main,
  npm run check, push, deploy (MANAGER-START), then run the one tester on the merged build.
- Copy docs/team/memory/ changes into both PC memory folders (.claude and .claude-account2) and
  docs/team/MANAGER-START.md + WORKERS-RESUME.md changes into C:\Users\ajren\pixel-hotel-team.
- After every PC batch, refresh the docs/team/ copies from the PC files so cloud sessions stay current.

## STANDING OWNER RULES (30 Nov night, both accounts, PC and cloud)
- IMPLEMENT where it can and is needed: research ideas, studies and owner wishes are not left as notes; build them in slices
  (tests first for rules), unless a ranked number, a fixed brief rule, a style lock or money needs the owner.
- BE CREATIVE for the game: the manager and workers may add their own original ideas that fit the five-game combination
  and the tavern focus (every feature gives something to the tavern); write them in docs/ROADMAP.md with a short why.
- EVERYTHING GOES IN THE DOCS by default: every owner wish -> docs/team/memory/ note + MEMORY.md line + ROADMAP item;
  every batch -> docs/NEWS.md line, docs/team/WORKERS-RESUME.md (RUNNING / STATE / NEXT), FIXLIST ticks, NOTES for new
  files and conventions, CLAUDE.md/BRIEF when a rule changed.

## TEAM LIMIT (owner 19 Dec; current)
- At most 4 workers at once and one tester. Give each worker a separate task and file ownership; keep one integration owner. Avoid simultaneous full builds.
- Choose the model that fits the task; only one worker changes shared save/API rules at a time.
