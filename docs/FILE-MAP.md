# File map and open questions (moved out of CLAUDE.md, 22 Dec 2026)

## Still open for the owner
Contact e-mail (privacy page, Play Store), Play account and testers, a test on his own phone, the three auto-deploy secrets, the 13+ line for guest accounts. Proposals he has not confirmed: the dodge roll and enemy wind-up times, the day caps of the commission board.

## File map
- shared/src: rules (config/, dungeon/, realm/, net/), types.ts, api.ts, save.ts, palette.ts. shared/data: JSON. server/: accounts, saves, live.
- client/src/three (served from client/three.html): core/ (stage, camera, input, HUD, menu), game/ (guide, bag, catalog), tavern/, room/, build/, blocks/, hotel/, castle/, square/, beach/, outdoors/, realm/, mine/, crypt/, mobs/, carnival/, people/, pet/, cat/, charMaker/, models/, fx/, thumbs/, online/, audio/, title/, photo/, ui/.
- client/src/api and client/src/ui serve the 3D game too; the rest of client/src is the frozen 2D game.
- tools/ (simulate, deploy.sh, checks), e2e/ (Playwright), art-src/ (Blender, Aseprite, PixelLab sources). Tests are *.test.ts next to the code; imports use the .ts extension.
- npm: dev (3D at /three.html), check (test + typecheck + build), test, typecheck, build, simulate, e2e.
