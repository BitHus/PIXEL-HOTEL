# ARCHIVE, HISTORY ONLY: docs/BRIEF.md section 14 until 22 Dec 2026
Replaced by CLAUDE.md section 14. Word for word below the line.

---

14. WORKING RULES FOR YOU (the AI)
- Do one step at a time. Do not build things from later steps.
- Keep files small and named by purpose. Constants go in shared/config.ts, not in code.
- Before you finish a step: run the type check and the tests, then tell me how to run the
  game and what to try by hand.
- If a request conflicts with this brief, tell me and ask. Do not silently change the brief.
- If I paste an error, find the cause first, then fix it. Do not rewrite unrelated code.
- Before coding a step, write a short plan (the files you will touch and the order) in at
  most 8 lines. Write the tests for the rules first or together with them. Before you say a
  step is done, run the full test suite and the type check.
- Before writing a system yourself (hit testing, sprite sheet loading, a ticker, path
  helpers), check whether PixiJS or another library we already use does it. If it does, use
  it and tell me.
- At the end of each step, update the CURRENT STATE in CLAUDE.md (at most 15 lines) and any
  rule that changed (in CLAUDE.md and docs/BRIEF.md), and put new files, conventions and
  measurements in docs/NOTES.md under the right heading. Keep CLAUDE.md under 250 lines. Out of
  date notes confuse later sessions.
- The order of work is docs/ROADMAP.md. Step prompts are in docs/NEXT-STEPS.md. Details of
  earlier steps are in docs/NOTES.md: read the part you need, not the whole file. After each
  step, tick it in docs/ROADMAP.md.
- Do not generate art with any tool unless I ask for it in that step.
- I work with Claude Code on my phone or on my PC. The repo is on GitHub and every push to
  main is deployed by GitHub Pages (https://bithus.github.io/pixel-hotel/), so I can test the
  game on my phone through that link. Commit and push at the end of every step.


