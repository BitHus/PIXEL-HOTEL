# PLAN-ONLINE-3D (online planner, 1 Dec 2026; saved by the cloud manager)
Owner 1 Dec: "what about online? everything is important." This takes docs/PLAN-ONLINE.md (stage A, owner 19 Nov scope, 20 Nov lobby + visit by name) into the 3D game. Plan only; the PC deploys.

## 1. STATUS (checked against the code, branch ccr-d08412c1-dixcpo)
SERVER (server/src, HTTP only: node:http + better-sqlite3 + bcryptjs)
- Endpoints (http.ts): /api/health (returns saveVersion, http.ts:108); /api/register (13+ checkbox age13, 3/h per IP); /api/login (5/min per IP, 10/h per name, bans 403); /api/logout; /api/save GET + PUT (1 upload per 2 s) + /api/save/meta; /api/rooms/mine, /share, /public (board), /block; /api/visit/<code> (misses 10/min per account and IP); /api/visit/report (5/min).
- Visits (rooms.ts): every room private by default; visits by CODE only (rooms.ts:150 visitByCode): the owner's 20 Nov "visit by name" is NOT built. VISITABLE_KINDS = ['hotel'] (roomView.ts), checked on visit, board and report.
- RoomView (roomView.ts buildRoomView) is a whitelist with leak tests, built from the host's accepted save, rebuilt by refreshShares after every PUT.
- `ws` is installed, but there is no socket server, lobby, presence, chat, word filter or mute. The reports table fills, nothing reads it. adminCli: set-password, ban, unban, delete-user; no report listing.
- Tests: server 17, visits 28, hardening 11, admin 2.
SAVE VERSION
- putSave (saves.ts:40) uses shared readSave: version > SAVE_VERSION = 'too_new' (shared/src/save.ts) -> HTTP 409. Older versions migrate in memory. SAVE_VERSION is compiled into the server from shared: THE SERVER MUST BE REDEPLOYED AT EVERY SAVE BUMP, or every upload from a newer client is refused.
- The client does not retry too_new (cloudAutoSync.ts:57 retries network, rate_limited, server_error only).
- tools/deploy.sh uploads the client first, the server only with DEPLOY_SERVER=1, and only warns on a version mismatch.
- PC deploy per SAVE bump: npm run check; DEPLOY_SERVER=1 tools/deploy.sh <ref> (client + server from the same ref); curl https://server.pocketbarrel.com/api/health = the new number; never deploy the client alone after a bump while cloud save is on.
- The realm (B1) adds GameState.realm: RoomView ignores it (whitelist); upload cap PB_SAVE_MAX_BYTES 1 MB; PLAN-REALM-B1 keeps the realm under 300 KB.
CLIENT
- 2D only, behind VITE_CLOUD_SAVE=1 + VITE_SERVER_URL (api/cloudSave.ts:19 cloudConfig, default OFF): ui/accountPanel.ts, ui/saveConflictDialog.ts, wiring game/settingsPanels.ts:134, game/uiShell.ts:111.
- api/cloudApi.ts (share, visit, public, report, block) exists with tests, no UI.
- 3D (client/src/three): NO online code. The 3D save uses the key prefix 'ph3d:' (three/core/storage3d.ts).
- RISK: one Vite build serves both pages (three.html -> index.html, 2D -> team-2d.html): the flag would switch cloud on in the 2D team page too, and both pages would push DIFFERENT saves into one account. O2 fixes this first.
LIVE: check /api/health on the PC (the last server note in NEWS said SAVE 47; the PC may have deployed later). Treat cloud save as OFF in 3D.

## 2. GAPS FOR THE FIRST 3D ONLINE MILESTONE (small private test)
A. LOGIN + CLOUD SAVE IN 3D: an Account tile in the one menu (three/core/gameMenu3d.ts addTile); reuse createCloudSave, createCloudAutoSync, askSaveConflict with storage3d (session + lastsync keys prefixed); 3D LocalGameAPI save calls auto.changed(), tab hide calls flush(); 2D page cloud OFF (guard in settingsPanels.ts); too_new: "Server is updating", retry in 10 min. No new endpoints. Tests: fake-fetch wiring; e2e against `npm run server`.
B. VISIT A HOTEL ROOM BY NAME, READ-ONLY: GET /api/visit/name/<name> (a PUBLIC NAME, owner Q2; the room must be open; same 404 for unknown/closed/blocked, miss limiter); door states (Q48) private/code/public -> closed/open/listed (doorbell later); client: pure adapter viewToRoom(view) for RoomView3d (unknown typeIds skipped), a 3D Visit scene (own avatar walks locally on shared nav; no build/punch/plant/hotbar), Visit tile (name field + board), Leave, Report, Block, own Share setting (Closed / Open / Listed). Tests: visits.test 'by name' (enumeration, block, closed, scope), adapter tests, e2e with two contexts.
C. SHARED LOBBY, LIVE AVATARS + CHAT: /ws upgrade (token auth first message, origin check, 4 KB max, 200 connections, 30 in the lobby); lobby map = fixed data shared/data/lobby.json; server-owned positions (shared nav, full path sent once); chat 120 chars, sanitized, word filter, no URLs, 10 msg/s bucket, slow mode 1 line / 1.5 s, repeated breaches close the socket; server-side mute (player_mutes, migration 4); report with the last 10 lines (chat_log kept 7 days); auto-mute 10 min at 3 reports; emotes. Shared: shared/src/net/lobby.ts, shared/src/net/chatFilter.ts + shared/data/chatBlock.json (corpus test: spacing, leetspeak, allowlist). Client: client/src/net/lobbySocket.ts (backoff, reconnect), remote avatars from look, path animation, bubbles + log, tap an avatar for Report / Mute.
D. REALM AS A VISITABLE PLACE (after B1 S3): buildRealmView whitelist (gen, seed, size, palette, chunk diffs, plant seeds and times; no drops, cracks or bag); 'realm' in VISITABLE_KINDS only on the owner's word; read-only realm scene; Q48: visitors never take or build.

## 3. SLICES (each: npm run check green + server tests; the PC deploys)
- O1 SAVE-bump safety: too_new carries the server saveVersion; cloudAutoSync retries too_new after 10 min with one notice; deploy.sh uploads the SERVER first with DEPLOY_SERVER=1 and stops on a mismatch; test. S. server + 3D client.
- O2 3D cloud save: Account tile, login/register (13+), cloud on storage3d, conflict dialog, autosync hooks; 2D page cloud guard off. M. 3D client. After O1.
- O3 shared chat filter + sanitize (pure, corpus test), also for display names and room titles. M. server/shared.
- [x] O4 (DONE 2 Dec, NOTES ONLINE O4) visit by name + door states (public name claim, /api/visit/name, closed/open/listed, migration 4); codes kept in the DB, no UI. M. server. After O3 + owner Q2.
- O5 3D read-only visit: adapter, scene, Visit tile, board, Leave/Report/Block, Share setting; e2e two contexts. L. 3D client. After O2 + O4.
- O6 moderation: adminCli reports / resolve / mute, retention 90 days; player "Delete my account" (POST /api/account/delete with password); a short privacy page. (4 Dec: the player delete = DONE, server + 3D client, NOTES ACCOUNT DELETE; privacy page + in-game Privacy row DONE; house rules card + gate built, NOT wired: O5 and O8 call `rules.ensure()` first. Still open here: reports CLI, mute, retention.) M. server. Owner Q1.
- O7 ws hub + lobby: server/src/ws/{hub,lobby,presence,chat}.ts, shared/src/net/lobby.ts, mutes, chat_log, reports with context; integration test with two ws clients. L. server. After O3 + O6.
- O8 3D lobby: Worlds card "Square", lobbySocket, remote avatars, bubbles + log, Report/Mute, phrase wheel (C2). L. 3D client. After O7.
- O9 realm visits. M. both. After B1 S3 + owner.
- L8 GUEST-FIRST ACCOUNTS (4 Dec, BUILT behind PB_GUEST_ACCOUNTS + VITE_GUEST_ACCOUNTS, off; docs/PLAN-GUEST-ACCOUNTS.md): DB migration 5; a guest session passes only save / upgrade / logout / delete: EVERY new social endpoint (O5 share UI, O7 ws hub, O8 lobby, trading) is closed to guests by the whitelist in http.ts GUEST_ALLOWED; the ws hub must check `authenticate(...).guest` too.
Order: O1, then O2 + O3 side by side, then O4, O5, O6, O7, O8; O9 later. One server coder + one 3D coder at a time. New flags default OFF: VITE_VISITS=1, VITE_LOBBY=1, server PB_LOBBY=0.
STAYS OFF until the owner says so: lobby on the live build, the public board (Listed), free-text chat beyond testers, realm visits, doorbell / live presence, visitors building, trading and server-owned items (P5), likes, player-hosted events.

## 4. SAFETY CHECKLIST (CLAUDE.md 13)
DONE: username + password only; 13+ checkbox; admin reset and bans; IP stored only as a keyed hash; config refuses an unsafe production start; HTTP rate limits, body limits, CORS one origin; rooms private by default; no PMs or friend lists; no real-money purchases; room report endpoint stored.
MISSING FOR THE PRIVATE TEST: word filter (O3); room titles hidden until O3; report UI + reading reports (O5, O6); mute + chat rate limits (O7); delete-my-account (O6); privacy text; off-box backups (docs/OPS.md target empty).
MISSING BEFORE ANY PUBLIC USE: a named moderator with a daily review and response time (Q66 waits for one too); an age policy (13+ box is not verification); rules / terms page; the 100 ws client load test; CSP + HSTS checked; monitoring with a disk alert; an invite gate removed only on purpose.

## 5. MANAGER DECISIONS (owner: "do what is best for the whole game"; owner may overrule)
1. Reports: the owner reads them daily through the CLI digest (O6); the lobby stays off until a reader is named. (OWNER CONFIRM: you are the reader?)
2. Visit by name uses a unique PUBLIC NAME claimed once in the Account panel, not the login username; closed rooms answer exactly like unknown names.
3. Lobby chat for the private test: phrase wheel + filtered free text for named testers only.
4. Private test entry: an invite word for registration (server env PB_INVITE) and cloud save + visits on for 3-5 named testers. (OWNER: who and when?)
Build now from the cloud: O1, O3 (no live effect: flags off), then O2. The PC deploys server + client together.
</content>
</invoke>
