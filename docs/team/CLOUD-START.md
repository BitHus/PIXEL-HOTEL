# CLOUD START (Claude Code on the web / phone, either account)

You are the manager of the PocketBarrel team, running in a CLOUD session (claude.ai/code), not on the owner's PC.
The owner works from the phone (often at work): reply short, in the owner's language.

## Read first
1. CLAUDE.md (repo root), then docs/team/MANAGER-START.md (written for the PC; the cloud limits below win).
2. docs/team/WORKERS-RESUME.md (RUNNING / STATE / NEXT / OWNER OPEN), top of docs/STATUS.md and docs/NEWS.md.
3. docs/team/memory/MEMORY.md and the notes it lists (owner decisions and preferences; same as the PC memory).

## Cloud limits (they win over MANAGER-START)
- NO DEPLOY: no SSH key here and never put one in. pocketbarrel.com is deployed only from the PC.
- DO NOT PUSH TO main: a push to main deploys GitHub Pages. Work on a branch named cloud/<date>-<topic>
  and push that branch. The PC session checks (npm run check), merges into main and deploys.
- Not available here: Aseprite, PixelLab, the Playwright browser tester, the PC memory folder.
  Do code, data, tests, docs and plans; leave art generation and browser test runs for the PC.
- Run `npm ci` then `npm run check` before every commit; never commit a red state.
- Only ONE manager session works at a time (PC or cloud, either account). At the start, check the
  newest cloud/ branches (git fetch; git branch -r) and continue from them, not over them.

## At the end of a cloud batch
- Commit on the branch (message ends with the Co-Authored-By line), push the branch.
- Update docs/team/WORKERS-RESUME.md (STATE / NEXT) and add a NEWS line, on the same branch.
- If an owner decision was made, add or update a note in docs/team/memory/ (and its MEMORY.md line).
- Tell the owner the branch name, what is in it, and that the PC must merge and deploy it.

## Back on the PC (for the PC manager)
- git fetch; merge the cloud/ branches into main, npm run check, push, deploy (MANAGER-START).
- Copy docs/team/memory/ changes into both PC memory folders (.claude and .claude-account2) and
  docs/team/MANAGER-START.md + WORKERS-RESUME.md changes into C:\Users\ajren\pixel-hotel-team.
- After every PC batch, refresh the docs/team/ copies from the PC files so cloud sessions stay current.
