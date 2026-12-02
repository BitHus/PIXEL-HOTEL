# TOOLS AND NEW DECISIONS (every manager and worker reads this at startup; the manager keeps it current)

## 30 Nov (newest): characters SIMPLE, BLOCKY, ROUNDED EDGES (made in code); the game combines Travellers Rest, Growtopia, Pixel Worlds, Cubic Castles and Habbo (patterns only, original art); only ONE tester / browser worker, other workers unlimited, Sonnet first, Opus only when needed. All items will be tradeable (docs/ROADMAP.md COMBO ROADMAP).

## 3D (owner 29 Nov, newest, wins over the 2D rules below): the game goes 3D with Three.js and replaces the 2D game when finished; 2D is frozen. Read docs/PLAN-3D.md. Look = smooth miniature, original models only, made in code; BLENDER 5.0 HEADLESS for meshes code cannot do well (avatar body): "C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup --python art-src/blender/<script>.py, scripts checked in, output .glb in client/src/assets/models/, no window needed. "Top-down stays" below is about the 2D game.

Updated 19 Nov 2026.

## Art tools (CLAUDE.md section 14 'Art tools')
- ASEPRITE plugin (owner 15 Nov): one instance only, preflight first, docs/ART-WORKFLOW.md.
- PIXELLAB MCP (owner 18 Nov, NEW): AI pixel art, the owner LOVES the style of art-src/pixellab/refs/couch.png + statue.png (chunky, glossy, bold dark outline, bright flat shading, top-down with slight front angle). Perspective stays top-down: isometric was tested (create_isometric_tile) and rejected as ugly, do not retry.
  Load tools with ToolSearch (select:mcp__pixellab__create_object_pro_flash,...get_object,wait_for_jobs,get_balance,expand_object_to_8_directions,create_ui_asset,create_ui_states). Plan, pipeline and LEDGER: docs/PLAN-PIXELLAB-ART.md.
  Pipeline: generate (64x64 object = 5 generations; the 8-direction expand is cheaper than new creates, 10 per 64x64) -> tools/pixellab-fit.mjs (trim, fit footprint, Endesga 32 snap, ROT=_right|_up) -> client/src/assets/sprites/furniture/<id>.png (only ids in furniture.json) -> node tools/check-palette.mjs (bad 0) -> npm run check. States by pixel edit: tools/gen-pixellab-states.mjs.
  RULES: original designs only (never name Habbo or another game in a prompt); ONE PixelLab worker at a time; budget is shared: check get_balance before and after, stop at the cap in docs/PLAN-PIXELLAB-ART.md (owner cap 19 Nov: about 1500 generations used (+500 on 19 Nov); 200 reserved for the new UI art), update the LEDGER. Contact sheets for the owner go to C:\Users\ajren\Desktop\PocketBarrel-styletest\<batch>\ (4x or 6x nearest neighbour).
- Playwright (browser testing), pixel-critic (aseprite QA), tools/view-sprite.mjs, tools/profile-tavern.ts, `npm run check` (tests + typecheck + build, read the exit code).

## Owner decisions (18-19 Nov) every worker must know
- Look: PixelLab chunky glossy style, top-down. New pixel-art UI is coming (proof set in art-src/pixellab/ui, wiring by the ui worker).
- UI must be CALM (docs/PLAN-UI-DECLUTTER.md): 4 side buttons (Catalog, Build, Dungeon, More); the HOTBAR and Bag stay full size and NEVER fade or hide (gameplay); everything the player uses mid-play stays in view.
- Kitchen = open annex of the tavern; cellar = separate room; dig mine without lantern; trader removed; level cap 30 (12 until SK-2, 20 Nov).
- Model rule: workers are sonnet or opus only. Fewest tokens, quality kept.
- Owner permission (durable): merge, push and deploy after every green batch.

## Startup checklist for any session
1) docs/STATUS.md, top of docs/NEWS.md, this file, docs/PLAN-PIXELLAB-ART.md ledger. 2) git status. 3) Aseprite preflight and PixelLab get_balance only if you do art. 4) Do not start overlapping workers on the same files.

## PixelLab credits (owner 19 Nov)
The artist (and any art worker) MAY spend PixelLab generations within the cap in docs/PLAN-PIXELLAB-ART.md for furniture, UI, logo, icons, props, tiles. No permission needed inside the cap; check get_balance, update the LEDGER. The manager raises the cap only when the owner says so.

## Fonts (owner 19 Nov): better fonts allowed
The owner OKs downloading better fonts. Rules (CLAUDE.md section 12): local open-license (OFL) pixel fonts only, shipped inside the repo (client/src/fonts or @fontsource npm packages, no CDN at runtime), never set font-family without var(--font). Now: Pixelify Sans + Jersey 15. Candidates to try: Silkscreen, Press Start 2P (too wide), m6x11, Pixel Operator, Tiny5, VT323, Bitcount, Jacquard/Pixelify variants; judge readability at 12-16 px on phone 420x760 and the medieval mood (headings may use a more characterful font, body stays very readable). Check ligatures stay off (Pixelify 'fi' bug). PixelLab has create_font (costs generations: ask first).

## ART RULE (owner 19 Nov): NEVER squeeze or stretch sprites
No squeezing, no stretching, no non-uniform or fractional scaling of any sprite to fit a footprint (it ruins proportions: tiny chairs, flat tables). If art does not fit, REGENERATE it at the right size/proportion (PixelLab width/height in multiples of 4), or change the footprint in data. tools/pixellab-fit.mjs must only trim, pad and snap colours (no downscale, no row stretching); a sprite may be taller or wider than its footprint (anchor bottom centre, overlap is fine). Seats must be at least as tall as the plain chair (48) next to the 54 px avatar.

## UI RULE (owner 19 Nov): FLEXIBLE LAYOUT PER SCREEN
Every screen/panel adapts to the device: phone portrait (one column, 44px+ touch, key actions within thumb reach at the bottom, nothing cut off, scroll inside if needed, safe-area insets), phone landscape (side by side), desktop (roomier layout, hover, keyboard). Use the existing size classes (client/src/ui size-class code, docs/UI-REFERENCE.md); test 420x760, a short phone (360x640), phone landscape and desktop 1000x700. Frequent actions near the bottom (thumb reach).

## TEAM TOOLING (coder, 2 Dec): snapshot check, visual regression, icon sheets (each script: --help)
- `npm run verify:snapshot -- [ref] [--quiet] [--keep] [--ci] [--script test]` (tools/verify-snapshot.mjs): runs `npm run check` on a COMMITTED ref (default HEAD) in a temp git worktree under %TEMP%, so other workers' uncommitted edits never colour the result; prints exit code, test count, typecheck errors, build ok, GREEN/RED, then removes the worktree. node_modules = a folder of junctions to the main tree's packages, EXCEPT @pixel-hotel/* (point at the worktree's own client/shared/server) and .vite caches (fresh); linking fails -> `npm ci`. Manager flow: commit one job, `npm run verify:snapshot -- --quiet`, push only on GREEN (about 90 s on HEAD, 3671 tests).
- `npm run shots -- [--update] [--only bag,crypt] [--vp p,l,d] [--max-diff 0.02] [--threshold 0.12] [--build]` (tools/shots/run.mjs + states.mjs): vite preview of client/dist on 127.0.0.1:4791 (in-process, closed at the end), ONE chromium (swiftshader), one tab at a time, a fresh page per state, Math.random seeded. States: title, tavern, bag, travel, menu, settings, realm (?world=one), crypt, mine; viewports p 360x780 touch, l 780x360 touch, d 1280x800 mouse (27 shots, about 4 min). Compares with pixelmatch against e2e/baselines/<state>-<vp>.png; a state fails above max-diff share of changed pixels; failing states write r-diffs/<name>.diff.png + .actual.png. BASELINES ARE GIT-IGNORED (per machine: GPU, fonts and swiftshader differ; refresh with --update after an intended change). It is browser-heavy: only the ONE browser worker (or the manager) runs it. New state = one entry in tools/shots/states.mjs.
- `npm run icon-sheet -- <folder> [--out x.png] [--zoom 4] [--cols 8]` (tools/icon-sheet.mjs): every PNG in the folder at 4x nearest-neighbour with its name under it (default out tools/out/icon-sheet-<folder>.png), runs tools/check-palette.mjs on the icons: off-palette or semi-alpha icons get a red frame and exit 1.