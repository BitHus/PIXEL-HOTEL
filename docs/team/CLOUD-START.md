# CLOUD START (Claude Code on the web / phone, either account)

> **STAND 22 dec ~07:45 (nieuwste, gaat voor alles hieronder)**
> - MODELKEUZE (eigenaar 22 dec laat): Opus 5.6 voor regels, saves/online/veiligheid, 3D, art, UI, speelgevoel en al het bedenken (ontwerp, roadmap, ideeën). Sonnet 5.6 alleen voor docs bijwerken, samenvoegen en kleine duidelijke reparaties. Bij twijfel Opus.
> - LIVE = 7c5e4846 (server, site, GitHub main), SAVE 69: mijn, keuken, crypte, vissen, markt, land, nieuwe herberg, stad als dorp.
> - In de bundel claude/bundle-21dec (pb-agent-bundle), nog NIET live: bos (SAVE 70; back-up, server eerst), herbergtexturen en goedkoper tekenen. Eerst `npm run check`.
> - Lopen nog: voedselbalie (pb-agent-loop1, SAVE 71) en bos-afwerking (pb-agent-woods2). Eerst git status/log daar.
> - Gereedschap: Ponytail-skill (alleen tekst), TypeScript-hulp (typescript-lsp), Graphify-kaart (zie AGENT-TOOLS.md). Geen OmniRoute. CLAUDE.md: bestandenkaart staat nu in docs/FILE-MAP.md.
> - Manager mag een gecheckte bundel live zetten, niet te vaak. Team tot 3 werkers, zuinig met gebruik.
> - 23 dec: eigenaar wil een viewer van de agents (botjes die blokjes afleveren); eerst `/myoffice` laten zien.


## NIEUWSTE STAND 22 december ~08:00 (wint van alle blokken hieronder, ook van de overdracht van ~07:00)
- Samengevoegd in de bundel sindsdien: nieuwe herberg (kelderdeur links van de bar, linkervleugel weg, start 1 tafel en 1 stoel, naambord; oude saves kiezen zelf; geen SAVE-bump; 119-120 van 120 tekenopdrachten).
- Lopend: mine3, mobs1, town1, woods1, loop1 (buffet bij de bar, rijpende kaas, overzicht).
- Volgorde hierna: draw1 (slimmer tekenen: samenvoegen, kopieen, texturen, gebakken schaduwen) -> ALLES SAMEN testen en LIVE -> story1 (kikker) -> staff1 -> vibe1 (sfeer overal).
- Engine blijft Three.js (manager, 22 dec): eerst het tekenen verbeteren en meten.
- Spin: advertentieblokker aan; Fandom en wiki.gg weigeren bezoek (blokkade laten staan); wikis die mogen: Wikipedia, minecraft.wiki, habborator, help.habbo.com.


## OVERDRACHT 22 december ~07:00 (als het gebruik opraakt: hier beginnen)

**Live:** 784fdd40. **Niet live:** bundel `claude/bundle-21dec` in C:\Users\ajren\pb-agent-bundle (alleen op deze pc, niet gepusht; cloud-sessies zien hem niet). Erin: mijn M1+M2, keuken, crypte-zicht (fight2), vissen F3+F4, markt M2, eigen land, 3D-gem, hotbar-knipper. Daarop nog GEEN volle check.

**Werk dat liep (eigen werkmap C:\Users\ajren\pb-agent-<naam>, tak claude/<naam>-22dec). Gestopt halverwege = kijk in de map met git status en git log; nooit weggooien, laat een nieuwe agent het afmaken:**
tavern2 (kelderdeur, herberg opnieuw, start 1-2 tafels, gezellig) - town1 (rond plein, dorp in de natuur, bos, paden) - mobs1 (vijandmodellen, cryptewereld) - mine3 (aders en keuzes) - woods1 (bos, rivier, brug). hotel1 is vroeg gestopt.

**Daarna in volgorde:** loop1 (buffet bij de bar, rijpwaren, overzicht) - story1 (kikkerverhaal) - staff1 (personeel). Volledige rij: C:\Users\ajren\pixel-hotel-team\AREA-QUEUE.md (onderaan).

**Samenvoegen en uitbrengen:** bash /c/Users/ajren/pixel-hotel-team/merge-into-bundle.sh <tak>; controleer op conflictmarkeringen; dan VITEST_MAX_WORKERS=4 npm run check; korte speeltest (ook: slepen met de muis naar de hotbar); databaseback-up; deploy met DEPLOY_SERVER=1 (server eerst); /api/health; push naar main; pocketbarrel.com laden. Niet te vaak; nooit rood. (docs/OPS.md)

**Richting van de eigenaar:** zie de blokken 'STAND' en 'Aanvulling' hieronder en de Game-vault (START, 03 Ontwerp, 04 Onderzoek, Beelden/stijl-referenties).

**Crawler (spin):** C:\Users\ajren\pb-spider; wachtrij queue.txt (alleen toevoegen, gedeeld met de plugin); wiki's eerst. Herstart: 'stop' in stop.txt, 12 s wachten, start-spider.cmd verborgen starten.


## Aanvulling 22 december, later (manager)
- Herberglus: halen (loot, boeren, vissen, mijnen, vechten), koken op meerdere fornuizen, brouwen, rijpen in de kelder, buffet bij de bar bijvullen, eruit halen op max of eerder, verkopen aan gasten.
- Start: 1 of 2 tafels, weinig klanten. Alles verdienen, kopen, craften of upgraden. Ver genoeg = personeel inhuren, dan niet meer zelf barman/bediening.
- Poppetjes blijven klein en zoals ze zijn. Stijlbeelden staan ook in de Game-vault: Beelden/stijl-referenties.
- Wachtrij na het lopende werk: loop1 (buffet, rijpwaren, overzicht), woods1, story1 (kikker), staff1.
- Vault: 03 Ontwerp 'De herberglus', 'Spelen per onderdeel', 'Verhaal met de kikker'.


## STAND 22 december, ochtend (manager; wint van oudere blokken hieronder)

**Versie:** LIVE = 784fdd40 (pocketbarrel.com en server). Bundel `claude/bundle-21dec` in pb-agent-bundle: mijn M1+M2, keuken, crypte-zicht, vissen F3+F4, markt M2, 3D-gem, rustiger hotbar. Nog niet live; eerst volle check en korte speeltest.
**In bouw (max 5):** tavern2 (kelderdeur, herberg opnieuw, start met 1 tafel en stoel, gezellig), town1 (rond plein, dorp in de natuur), mobs1 (vijandmodellen en cryptewereld), mine3 (aders en keuzes), land1 (eigen land). Daarna: woods1 (bos, rivier, brug), story1 (kikkerverhaal), staff1 (personeel), hotelkamers.

**Richting van de eigenaar (22 dec):**
- Manager beslist alles; het moet aanvoelen als de vijf games. Alleen echt geld en save-risico vragen.
- Uiterlijk = Travellers Rest, in 3D, eigen kunst: stad, bos, paden, herberg ('deze style vind ik het mooiste'). Voorbeeldbeelden: pixel-hotel-team\reference-owner-22dec (nooit in de repo, nooit kopiëren).
- Blokken en bouwen: Cubic Castles, Growtopia, Pixel Worlds.
- Herberg: begin met 1 tafel en 1 stoel; de speler bouwt en richt zelf vol, blok voor blok; later serveerder en barman inhuren. Gezellig en persoonlijk.
- Tutorial wordt een verhaal met de kikker; huisdier een eigen lijn.
- Elk onderdeel: duidelijk wat je doet, wat je kiest, wat het oplevert.
- Veel bouwen, kort testen.

**Vault (alleen de Game-vault):** 03 Ontwerp 'Spelen per onderdeel', 'Verhaal met de kikker'; 04 Onderzoek 'Voorbeelden van de eigenaar 22 dec', 'Vijf games - personeel en groei 22 dec'.


## Current project handoff · 21 Dec 2026

PocketBarrel is now played in its Three.js 3D build. Last live `1915b15a` (client `4e21c624ba5d9596`), server `81a021ac`, SAVE 69. Since 21 Dec (owner) EVERY area gets an agent, not the tavern alone: tavern, fishing, mine, crypt, town, blocks, items, clothing and on (PC: at most 5 agents, one tester, one researcher). Start by checking `AGENTS.md`, the current Goal, `docs/team/STUDIO.md` (“Resume here”), `docs/STATUS.md`, `docs/NEWS.md` top and the active part of `docs/ROADMAP.md`.

The vase/cheese-board service fix and the early pillar gates (10/20/30/40 renown; mine also needs level 3) are live. The PC holds a bundle `claude/bundle-21dec` that is not live (state: `docs/team/WORKERS-RESUME.md` top block). Check Git branches and the current handoff before choosing an independent task. The Game vault is `%USERPROFILE%\VST-Studio\Obsidian\Game`: start with `START.md`, `Team.md`, `Overdracht.md` and `Werkbank.base`. Vault research supports the project; `GPT-START.md` and repo instructions remain authoritative. Cloud-only push/deploy limits below still apply to cloud work.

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
- SUBAGENTS are allowed in the cloud (owner 30 Nov): use the Agent tool with isolation "worktree", Opus by default,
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
  (owner 3 Dec: no tavern gate, fun and fit with the five games decide); write them in docs/ROADMAP.md with a short why.
- EVERYTHING GOES IN THE DOCS by default: every owner wish -> docs/team/memory/ note + MEMORY.md line + ROADMAP item;
  every batch -> docs/NEWS.md line, docs/team/WORKERS-RESUME.md (RUNNING / STATE / NEXT), FIXLIST ticks, NOTES for new
  files and conventions, CLAUDE.md/BRIEF when a rule changed.

## TEAM LIMIT (cloud: owner 19 Dec; the PC has max 5 agents, one tester, one researcher since 21 Dec)
- At most 4 workers at once and one tester. Give each worker a separate task and file ownership; keep one integration owner. Avoid simultaneous full builds.
- Choose the model that fits the task; only one worker changes shared save/API rules at a time.
