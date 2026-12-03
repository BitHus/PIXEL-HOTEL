# PC RESEARCH QUEUE (kept by the manager; the PC crew works it top to bottom)
Why: cloud sessions cannot open wikis, Steam, Reddit or YouTube (network allowlist). Cloud research rests on search snippets and is tagged [inferred] / [known] / [M] (memory). The PC can read the real pages: verify, add hard numbers, correct the doc IN PLACE (change the tag to [s: url]), and add one NEWS line per doc. Patterns only, never copy names/art/numbers 1:1.

## HOSTS (the list the manager proposed for the cloud network, 3 Dec; not granted in the cloud)
Wikis: growtopia.fandom.com, pixelworlds.fandom.com, cubiccastles.fandom.com, wiki.cubiccastles.com, habbo.fandom.com, travellersrest.fandom.com, travellers-rest.fandom.com, travellersrest.wiki.gg, static.wikia.nocookie.net (wiki images)
Stores / community: store.steampowered.com, steamcommunity.com, steamdb.info, cdn.akamai.steamstatic.com, www.reddit.com, i.redd.it
Official: www.growtopiagame.com, pixelworlds.pw, cubiccastles.com, www.habbo.com
Video: www.youtube.com, i.ytimg.com
Own sites (deploy checks): pocketbarrel.com, www.pocketbarrel.com, server.pocketbarrel.com, bithus.github.io
Optional for the owner: add these to the cloud environment's allowed hosts (claude.ai environment settings, network) so cloud researchers can read pages too. Only the owner can do this; the cloud request was not approved.

## PC HOST REACHABILITY (3 Dec test): WORKS travellersrest.wiki.gg, growtopiawiki.com (use instead of fandom). ALSO WORKS (3 Dec, one fetch): pixelworlds.wiki.gg. BLOCKED: *.fandom.com (402), reddit, help.habbo.com (403), steam store/community (no content), wiki.cubiccastles.com (refused), wiki.mixelpixel.net (404).`n`n## QUEUE (most useful first; count = unverified claims)
1. [DONE 4 Dec (R6: real titles via api.php; still unverified: PW auction house + drop rates, TR 3-star + market); earlier 3 Dec partial: TR + GT wikis read, rest unreachable; see CORRECTIONS] docs/RESEARCH-NEXT-BUILDS-3DEC.md (17) — dyes/glass, pond stocking, tool tiers, market stalls, nameplates. Builds RUNNING or next (ST3-3, GP3-5, CS3+, WG8, SH1/SH4): verify first. Wikis: GT dyes/glass + pickaxes, PW fishing/aquarium, CC dyes + tools, TR market/town shop, Habbo furni dye.
2. [DONE 3 Dec, partial] docs/RESEARCH-EVENTS-3DEC.md (12) — event calendar EV3-1..17 (Midwinter Lights runs 15 Dec - 5 Jan). Verify GT WinterFest / Valentine / Anniversary, PW events, CC events (search found none), TR seasonal events, Habbo campaigns; what players hated (FOMO) on Reddit/Steam.
3. [DONE 3 Dec, partial: GT/TR/PW-dailies verified in place; CC, Habbo, PW item pages unreachable or unfetched] docs/RESEARCH-ITEMS.md (9) and docs/RESEARCH-DEEP-EVENTS-SOCIAL.md (8) — items/rarity and social events.
4. docs/RESEARCH-ONE-WORLD-DESIGN.md (7) and docs/RESEARCH-CONTROLS-CAMERA.md (7) — one big world, controls.
5. [DONE 3 Dec, partial: GT, TR, PW dailies got numbers; CC + Habbo none (blocked); PW worlds/inventory/fishing/WotW/clans DONE 3 Dec late (R5); still open: TR quality tiers + events (guessed URLs 404), GT gem packs / vending / display (need real titles via wiki search), PW drop rates] docs/RESEARCH-DEEP-*.md (GT, PW, CC, TR, HB) — "page fetches were blocked": add hard numbers (prices, drop rates, grow times, world sizes) as REFERENCE only.
6. docs/RESEARCH-ICON-STYLE.md, RESEARCH-GROWTOPIA-PIXELWORLDS.md, RESEARCH-GAPS.md (4-5 each).
7. Screenshots: docs/research-shots/README.md — the owner may add more pictures (same folder per game); a researcher files new lessons into RESEARCH-SHOTS-3DEC.md (SH15+).
8. [DONE 3 Dec, partial] docs/RESEARCH-THREE-GAMES-3DEC2.md (PW, TR, CC, Habbo; CC and Habbo mostly [snippet]/[unverified]) - retry cubiccastles.com, gameshub, help.habbo.com when reachable.
Add new rows here whenever a cloud study ends with [inferred] claims.

## NOTHING GETS LOST (where things live)
- What happened: docs/NEWS.md (one line per batch, newest on top).
- Where we are + NEXT: docs/STATUS.md line 3 (manager rewrites after every batch).
- Plan/order: docs/ROADMAP.md (+ PLAN-BUILD-ORDER.md); research ideas are filed there as pointers.
- Owner decisions: docs/OWNER-DECISIONS.md (L4 limited tradeable event items, L5 Midwinter, L6 manager picks).
- Bugs from testers: docs/FIXLIST.md (newest tester section on top).
- Player-facing news: shared/data/updateLetters.json (Quill's letter; one per deploy batch; Midwinter letter due 14 Dec).
- Team rules/memory: docs/team/memory/MEMORY.md (+ manager-owns-roadmap.md).
- PC handover of the day: docs/team/PC-HANDOVER-3DEC.md.
