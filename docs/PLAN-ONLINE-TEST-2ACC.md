# PLAN-ONLINE-TEST-2ACC (designer, 3 Dec 2026; ROADMAP I6; docs only, nothing built)
Goal: the SHORTEST SAFE PATH to really test online play with TWO ACCOUNTS on two phones against server.pocketbarrel.com.
Seven small steps (S0-S6), each shippable alone behind a flag that defaults OFF, each with a two-phone checklist.
Sources: CLAUDE.md 3, 9, 11, 13; PLAN-ONLINE (stage A/B, P1-P5, schema, safety list); PLAN-ONLINE-3D (O1-O9 status);
PLAN-TRADE (window flow, anti-scam, P5 swap); PLAN-3D-ECONOMY (gems everyday, gold rare, server must own the wallet);
OPS.md (VPS, deploy, backups, 2 Dec DNS incident); OWNER-DECISIONS L4 (limited event pieces, tradeable once the server owns items);
ROADMAP WAVE 5 + ECONOMY EC1/EC7/EC15.

Current status and priorities live in [the main roadmap](ROADMAP.md#team-priorities-for-15-dec). This plan predates live chat, read-only suite visits and limited gifts. Use it for test scenarios. Server-owned item exchange remains future work.

## 0. WHAT EXISTS (checked in the code, 3 Dec)
- server/src (HTTP only, node:http + better-sqlite3 + bcryptjs; `ws` is a dependency but unused): register (13+ box), login, logout,
  cloud save GET/PUT with revision CAS + backups + too_new refusal (O1), public name claim, door states closed/open/listed,
  visit by code and by NAME (O4), the Rooms board (PB_PUBLIC_BOARD, off), block, room report (stored, nobody reads it), adminCli
  set-password / ban / unban / delete-user. DB migrations 1-4 (db.ts). VISITABLE_KINDS = ['hotel'] (roomView.ts).
- shared: net/protocol.ts (paths + shapes), net/chatFilter.ts (sanitize, links, contact details, block words, public names),
  chat.ts, trade.ts (full window state machine, look-alike guard, value gap, applyTrade on two GameStates + conservation test),
  ledger.ts applyChange (reason 'trade' is a no-find reason), grandHotel.ts (lobby scene, publicPath), square.ts (castle square, flag off).
- client 3D: cloud3d.ts (O2 cloud save, behind VITE_CLOUD_SAVE + VITE_SERVER_URL), cloudApi.ts (visitByName etc., no UI),
  trade3d.ts window against a LOCAL test partner, chatDrawer3d + chatBus (local lines only), hotel3d lobby, square3d.
- Missing: any socket, presence, live chat, mute, report reader, server-owned items, server ledger, trades, admin audit tools.
- Live: VPS fine; DNS was down 1-2 Dec (registrar contact verification, OPS.md INCIDENT): check /api/health before every test.

## 1. THE KEY CHOICE: A SERVER POUCH, NOT A FULL P5
Full server authority (EC1 / P5: every rule on the server, the whole bag and wallet owned there) is weeks of work and blocks the test.
The shortest SAFE path is a SERVER POUCH: a small, separate, server-owned holding per account for a FEW test item kinds that ONLY the
server creates (admin grant; later event rewards checked by the server). The solo save keeps its own bag and wallet exactly as today
(stage A, cheating it only hurts that player). Pouch items NEVER come from the local save (a client-owned save can be edited, so a
deposit would mint dupes) and do NOT flow into it during the test (they stay visible in a "Pouch" section of the bag, cloud badge).
That keeps CLAUDE.md 3 for everything that has value between players: the server is authoritative, the client only sends requests,
every pouch change is a server ledger row. When EC1 lands, the pouch becomes the start of the real server bag (no data thrown away).
No real money anywhere; gems and gold never enter the pouch or a trade in this test (owner: no money in the first window).

## 2. FLAGS AND GATES (all default OFF)
- Server env (read at start, plus a runtime table so an admin can switch off without a restart): PB_WS, PB_PRESENCE, PB_CHAT,
  PB_POUCH, PB_TRADE; table `server_flags(name PK, on, changed_at, by)`; adminCli `flag <name> on|off` (an OFF wins over the env).
- TESTER GATE: `accounts.tester` (0/1, migration 5) set by adminCli `tester <username> on|off`. Every new socket and endpoint refuses a
  non-tester with 403 `not_tester`. Registration for the test stays behind an invite word PB_INVITE (manager decision 4, PLAN-ONLINE-3D).
- Client build flag VITE_ONLINE_TEST=1 (needs VITE_CLOUD_SAVE=1 + VITE_SERVER_URL): without it no tile, no socket, no code path runs.
  The Menu gets ONE tile "Online (test)" that holds Square / Visit / Pouch / Trade; nothing new on the HUD.
- Deploy: the PC (or the AUTO DEPLOY workflow) ships SERVER first, then client, same ref (OPS.md O1 order). Cloud sessions never deploy.

## 3. THE STEPS

### S0 TEST HARNESS (S; server + ops; before everything)
- What: migration 5 (accounts.tester, server_flags), adminCli `tester`, `flag`, `flags`, invite word on /api/register, /api/health adds
  `flags` (names only). A local two-client script `npm run e2e:online` (server on a random port + two Playwright contexts) that every
  later step extends. A one-page tester sheet (docs/team/ONLINE-TEST-SHEET.md: build link, 2 test accounts, how to report a bug).
- Server: server/src/db.ts (migration 5), flags.ts (new: env + table, `isOn(name)`), testers.ts (new), adminCli.ts, http.ts (gate, invite).
- Client: none (only the build flag constant in client/src/api/cloudSave.ts cloudConfig).
- Local saves: untouched. No SAVE bump.
- Risks: a leaked invite word (rotate it in the env; tester flag still needed for every online feature).
- Two phones: A and B register with the invite word, both log in; without the tester flag the Online tile says "Not in the test";
  admin sets both as testers; the tile opens. /api/health shows the flags.
- Done when: server tests green (tester gate on every new route; flag OFF in the table beats env ON).

### S1 PRESENCE: SEE EACH OTHER IN ONE SHARED SPACE (L; server + three; after S0)
- What: a WebSocket at wss://server.pocketbarrel.com/ws (nginx block already in PLAN-ONLINE 2). First message `{t:'auth', token}`;
  origin check; max 4 KB per message; 200 sockets; ONE shared space of at most 25 (owner D1: the Grand Hotel lobby, recommended; or
  the castle square). Server-owned positions: the client sends `walk {x,y}`, the server checks it with the shared nav
  (grandHotel.ts publicPath, or square.ts), sends the full path ONCE to everyone (`avatar_path`), clients animate. Join/leave, look
  (AvatarLook) + public name, emotes (fixed list, 1 per 2 s), sit on lobby seats (server checks the seat is free). No chat yet.
  Ping every 25 s, close at 60 s silence; reconnect with backoff (1, 2, 5, 10, 30 s).
- Server: server/src/ws/hub.ts (upgrade, auth, caps, bucket 10 msg/s per socket, close after 3 breaches), ws/space.ts (members,
  positions, seats, broadcast), index.ts (attach hub to the http server).
- Shared: shared/src/net/live.ts (message types + one validator per `t`, tested): C->S auth, join, leave, walk, sit, emote, ping;
  S->C hello {you, minClientVersion}, space_state {members}, joined, left, avatar_path, sat, emote, error.
  Member = { sid (socket-scoped number, never the account id), name, look, x, y, seat? }.
- Client: client/src/three/online/liveSocket.ts (connect, backoff, queue), online/remoteAvatars3d.ts (avatars from look, path
  playback, name plate near only, ST3-3), online/onlineTile3d.ts (tile, Square entry, Leave). Solo lobby code reused for the scene.
- Local saves: untouched (the lobby is a data room, never saved). No SAVE bump.
- Risks (13+): following / crowding (no collisions by rule; later owner room tools), offensive public names (already filtered at claim;
  admin `rename` lands in S6), position spoofing (server paths only), socket floods (bucket + caps), leaking who is online
  (no list of online names outside the space; no "where is X").
- Two phones: A enters the Square; B enters; each sees the other's avatar with the right look and name within 2 s. A walks: B sees the
  same walk (start and end cell). A sits on a bench: B sees it; B taps the same bench: refused ("Taken"). A emotes: B sees it.
  A puts the phone in the pocket 1 minute: B sees A leave; A comes back: rejoined at the door. Flag PB_PRESENCE off: both get "The
  square is closed" and stay in their own game.
- Done when: integration test with two ws clients (join, walk, refused bad path, 11th msg/s dropped, non-tester refused) + e2e two contexts.

### S2 VISIT A ROOM READ-ONLY (M-L; three + small server; after S0, parallel to S1)
- What: = O5. A visits B's SUITE by B's public name (O4 endpoint exists): the 3D read-only scene built from RoomView (whitelist:
  floor, walls, furniture of that room, blocks, plants, owner look + name, stars; no wallet, bag, ledger, other rooms). Own avatar walks
  locally on the shared nav; no build, punch, plant, hotbar. Leave, Report, Block. B sets the door Closed / Open in the Account panel.
  TAVERN visits are OUT: owner scope 19 Nov keeps the tavern closed to visitors (VISITABLE_KINDS = ['hotel']). If the owner lifts that
  (D2), a tavern view is a separate whitelist (layout + decor + open sign + appeal + stars; never coins, menu prices, stock or guests).
- Server: nothing new for the suite (visitByName, roomView.ts); a `visit_log(host_id, visitor_id, at)` row (migration 6, kept 30 days)
  so B later sees "visited by" (DH7); report keeps working.
- Client: client/src/three/visit/viewToRoom.ts (pure adapter, unknown typeIds skipped, tested), visit/visitScene3d.ts, the Visit entry
  in the Online tile (name field), Share setting in the Account panel.
- Local saves: untouched (the host's RoomView comes from B's last accepted cloud save: B must have cloud save on).
- Risks: name guessing (same 404 for closed / unknown / blocked; miss limiter 10/min); a host's room showing an offensive build
  (Report sends room key + view revision; admin can close a share); visitor sees stale room (shows "as of <time>").
- Two phones: B plays with cloud save on, opens the door. A types B's name: B's suite appears with the same furniture and blocks. A
  walks, cannot build or punch (no hotbar). B closes the door: A's next try says "No room by that name" (same as a typo). A blocks B's
  room: it never shows again for A. A reports: a report row exists (admin S6 `reports`).
- Done when: adapter + leak tests, e2e two contexts, both phones see the same room.

### S3 LIVE CHAT WITH THE SAFETY RULES (M; server + three; after S1 AND a named report reader, owner D3)
- What: public chat in the shared space only (and later in a visited room). Text max 120 (sanitizeText), filterChat on the SERVER
  (links, contact details: phone-like digit runs, handles, "add me on"; block words; spacing and leetspeak), refused lines are not
  sent to anyone ("That line can't be sent"). Rate: 10 msg/s socket bucket + SLOW MODE 1 line per 1.5 s + 3 identical lines in a row
  refused. Per-player MUTE (server side, persists: `player_mutes`), REPORT a line or an avatar (keeps the last 10 lines of the space as
  context), AUTO-MUTE 10 min at 3 reports from 3 different accounts in 24 h. Chat log kept 7 days (only for reports). Phrase wheel
  (fixed lines) always works; free text only for testers (owner D5).
- Server: server/src/ws/chat.ts (filter, buckets, slow mode, repeat, broadcast, chat_log), moderation.ts (mute, report with context,
  auto-mute), migration 7 (player_mutes, chat_log, reports.context JSON, mutes_until on accounts), prune job (daily, in the hub timer).
- Shared: net/live.ts adds C->S chat {text}, mute {sid}, unmute, report {sid, lineId?, kind}; S->C chat {sid, lineId, text, at},
  chat_refused {reason}, muted_until.
- Client: core/chatDrawer3d.ts gets remote lines (chatBus source 'live'), bubbles over remote avatars, tap an avatar or a line =
  card with Mute / Report (one tap each, confirm only for Report), phrase wheel entry.
- Local saves: untouched; the mute list is server-side (not in GameState).
- Risks (13+): grooming / moving off-platform (contact + link filter, no PMs, public only, report with context, a reader within a day),
  bullying (mute, auto-mute, ban), filter evasion (corpus test grows with every report), spam (buckets, slow mode, repeat guard),
  over-collection (7-day log, no IPs in chat rows).
- Two phones: A says "hi" -> B sees the bubble and the line. A sends a blocked word / a link / "my number is 0612345678" -> refused for
  A, nothing at B. A sends 5 lines fast -> 2nd within 1.5 s refused with a calm note. B mutes A -> B sees nothing more from A (A is not
  told); B unmutes -> lines come again. B reports A -> admin `reports` shows A, the line and 10 lines of context. Three reports (a third
  test account) -> A muted 10 min ("You can chat again at hh:mm").
- Done when: chat corpus + rate tests, integration test (filtered line not broadcast, mute persists across reconnect), e2e.

### S4 SERVER POUCH: WALLET + BAG FOR A FEW ITEM KINDS (M; server + shared + three; after S0)
- What: the server holds a pouch per tester for a SHORT ALLOWLIST of item kinds (owner D4; recommended: 3-4 test-only decor pieces of a
  limited set "First Trade 2026" in the L4 sense + 1 plain material stack, all inCatalog false, never sold). Created ONLY by the server:
  adminCli `grant <user> <itemId> <qty> <note>` for the test (later: event rewards checked server-side). Limited pieces carry a serial
  (#n of N) fixed at mint. A server WALLET row (gems 0, gold 0) exists for the shape and the audit, but nothing moves money in this test.
- Server: migration 8: `pouch_stacks(account_id, item_id, qty, PK(account_id,item_id))`, `pouch_pieces(uid PK, account_id, type_id,
  serial, minted_at, held_by_trade NULL)`, `wallets(account_id PK, gems, gold)`, `server_ledger(id PK, at, account_id, reason, delta JSON,
  trade_id NULL, by NULL, note)`; server/src/pouch.ts (read, grant, ONE `applyServerChange(db, accountId, change, reason)` that writes the
  holding AND the ledger row in one transaction, refuses negatives), GET /api/pouch (own pouch only).
- Shared: shared/src/pouch.ts (pure: Pouch type, POUCH_ITEM_KINDS allowlist, applyPouchChange(pouch, change) like applyChange, conservation
  helper `pouchFromLedger(rows)`), tested; shared/data: the test pieces (furniture/limited.json, icons code-drawn).
- Client: three/online/pouch3d.ts: a "Pouch" section at the end of the bag drawer (cloud badge, serials, item card "Online test item:
  stays on the server"); read only. No placing in the test (D4 may allow placing later via a server check).
- Local saves: UNTOUCHED, no SAVE bump; the pouch is not in GameState. Later EC1 migration: the server bag starts from the pouch, solo
  items get reissued once by the server (EC1 plan), never the other way.
- Risks: dupes (only the server writes; every write in a transaction with its ledger row; uid PK), admin mistakes (every grant is a
  ledger row with `by` and a note; S6 can revoke), item value hype for limited serials (no money exists to buy them; L4: earned only).
- Two phones: admin grants A 2 lanterns + 10 test planks, B 1 banner. A opens the bag: Pouch shows exactly that with serials; B sees
  only its own. A reinstalls / logs in on a second browser: same pouch. A edits the local save (debug grant): the pouch does not change.
  Flag PB_POUCH off: the Pouch section hides, nothing is lost.
- Done when: server tests (grant, negative refused, ledger row per change, conservation: sum of ledger = holdings) green.

### S5 A TWO-PERSON TRADE: BOTH CONFIRM + LEDGER (L; server + shared + three; after S1, S4, and S6 part A)
- What: the PLAN-TRADE window, now real for POUCH items only. Request (tap an avatar in the shared space: Trade), 30 s to answer; open
  window; offers only from the pouch; lock (2 s after any edit), 3 s countdown, BOTH accept the SAME version; then the server swaps.
  Every rule is shared/src/trade.ts run ON THE SERVER (tradeStep with the server clock); the client only sends actions and draws the
  session the server sends back. ESCROW: a locked line marks its rows (`held_by_trade`); cancel, disconnect, leaving the space or 5 min
  idle frees them. SWAP: re-check both offers against the DB, then ONE SQLite transaction: move stacks/pieces, two server_ledger rows
  (reason 'trade', trade_id, partner), one `trades` row (both offers, both versions, times, state 'done'). Kept from PLAN-TRADE: no drop
  trading, value-gap warning, look-alike refusal, new-account gate (3 days; testers may be exempt by flag), 20 trades a day, legendary
  off, received items no finds. "Trade done" card lists in/out + Report.
- Server: server/src/ws/trade.ts (sessions in memory keyed by trade id, one open trade per account, version check, timers), trades.ts
  (escrow, the swap transaction), migration 9 (`trades(id PK, a_id, b_id, offer_a JSON, offer_b JSON, version, state, opened_at, done_at,
  reversed_at NULL, report_id NULL)`).
- Shared: trade.ts gets `applyPouchTrade(pouchA, pouchB, session)` beside applyTrade (same checks, conservation test); net/live.ts adds
  C->S trade_request {sid}, trade_answer {yes}, trade_offer {lines, version}, trade_lock {version}, trade_accept {version}, trade_cancel;
  S->C trade_state {session as seen by that side}, trade_done {in, out, tradeId}, trade_refused {reason}.
- Client: three/game/trade3d.ts with a `RemoteTradePartner` (same interface as tradePartner.ts, backed by liveSocket); the test partner
  stays for ?tradetest. Trade entry on the avatar card from S3 (or S1 if S3 is not live yet).
- Local saves: untouched (only pouches change). No SAVE bump.
- Risks (13+): scams (lock, version, countdown, look-alike, value gap, card shown before accept), pressure / begging (Decline is one tap,
  Block stops requests from that player, 3 declined requests from the same player in 10 min = 10 min request cooldown), alt farming
  (tester gate now; account age + daily cap later), race dupes (one open trade per account, escrow, re-check inside the transaction,
  version on accept), account selling / real money (rules page + report kind 'selling'; no money in the game to settle in), wagers (no
  minigame trades). A minor trading away a limited piece by mistake: S6 reversal within 24 h on report.
- Two phones: A requests, B gets the card, B says No -> A sees "declined". Again, B says Yes: both see the window. A offers 1 lantern; B
  offers 5 planks; A locks; B edits -> A's lock drops, the change glows. Both lock, 3 s countdown, both accept: "Trade done" on both;
  pouches swapped exactly; admin `ledger A` and `ledger B` show one 'trade' row each with the same trade id. A tries the same lantern
  again on another phone during a lock -> refused ("Held in a trade"). A closes the app mid-countdown -> B sees "Trade cancelled", both
  pouches unchanged. A swaps a lantern for a look-alike after a lock -> refused. Flag PB_TRADE off mid-window -> cancelled, nothing moved.
- Done when: shared tests (applyPouchTrade conservation), server integration (two sockets: full trade, stale version refused, disconnect
  frees escrow, double-spend across two trades refused, transaction all-or-nothing with an injected failure), e2e two contexts.

### S6 ROLLBACK AND AUDIT TOOLS (M; server; part A before S5 goes on, part B with it)
- Part A (before any real trade): adminCli `reports` (open reports with context, newest first), `resolve <id> <note>`, `mute <user>
  <minutes>`, `rename <user>` (resets a public name), `ledger <user> [--since]`, `pouch <user>`, `audit` (for every account and item:
  sum of server_ledger deltas = holdings, and no piece held by two accounts; prints differences, exit code 1 on any), `freeze <user>`
  (no trades, no chat; pouch kept), `flag trade off` (instant kill switch). A daily audit run in the backup timer; failures written
  to the journal (later an alert).
- Part B (with S5): `trade <id>` (both offers, versions, times), `reverse <tradeId> <reason>`: only within 24 h (PROPOSAL, PLAN-TRADE
  undo window) and only if every moved thing is still in the receiver's pouch (else it lists what is missing and stops); writes reversal
  rows (reason 'trade_reverse', same trade id, `by` = admin) in one transaction and marks the trade reversed. `revoke <user> <item> <qty>`
  for a bad grant (ledger row 'revoke'). Every admin action also lands in `audit(id, at, admin, action, detail)`.
- Files: server/src/adminCli.ts (commands), audit.ts (pure-ish checks over the DB, tested with :memory:), reversal.ts; shared/src/types.ts
  LedgerReason adds 'trade_reverse', 'revoke', 'grant' (server ledger only; the solo ledger never uses them).
- Restore drill (once, before S5): take the nightly backup, restore it on a copy (`PB_DB=/tmp/copy.sqlite`), run `audit` = clean.
- Risks: an admin tool used wrongly (every command needs --yes for writes, prints a dry run first, writes audit rows), reversal of a
  later re-trade (refused while items moved on; then a manual revoke + grant, both ledgered).
- Two phones: after S5's trade, admin reverses it: A and B get their items back (pouch reload) and a short card "A trade was undone by
  the team"; ledger shows the reversal rows; `audit` prints "0 differences". B trades the lantern on to a third account, then admin tries
  to reverse the first trade: refused with the list of missing items.
- Done when: audit + reversal tests green; the restore drill was run once.

## 4. ORDER, SIZE, WHO
S0 (S) -> S1 (L) and S2 (M-L) side by side -> S4 (M) -> S6A (S-M) -> S3 (M, needs D3) -> S5 (L) with S6B.
S3 can move before S4 when the report reader is named early; S5 never ships before S6A and the restore drill.
Rough: S0 0.5 day, S1 3 days, S2 2-3 days, S3 2 days, S4 1.5 days, S5 3 days, S6 1.5 days (one server coder + one 3D coder).
Every step: npm run check green + server tests + `npm run e2e:online`; then the PC deploys server then client; then the two-phone
checklist with two testers; bugs into docs/FIXLIST.md tagged ONLINE-TEST.
After the test: decide per flag whether it stays on for testers; pouch items stay (owner D4) and become the seed of EC1.

## 5. GENERAL SAFETY RULES FOR THE WHOLE TEST (CLAUDE.md 13)
Username + password only, 13+ checkbox, invite word + tester flag; no PMs, no friend lists, no name search beyond O4's own-door rule;
public chat in the space only; a named person reads reports daily; no real money, gems and gold out of every trade; every server-side
item change = one server_ledger row inside the same transaction; kill switch per feature that works without a restart; IPs only as
keyed hashes; chat log 7 days; testers know it is a test (sheet + "Online (test)" label); delete-my-account (O6) before any tester
who is not the owner's own circle.

## 6. OWNER DECISIONS NEEDED (5; recommendation first)
- D1 Shared space for S1: the GRAND HOTEL LOBBY (exists, 24 seats, indoor; recommended) or the castle square (CS1, flag off).
- D2 Tavern visits: keep the 19 Nov scope (suite only; recommended for the test) or allow a tavern read-only view (layout + decor only).
- D3 Who reads reports (= Q97) and who the 2-5 testers are. S3 (free chat) and S5 (trade) stay off until a reader is named.
- D4 The pouch item kinds: recommended a limited test set "First Trade 2026" (3-4 decor pieces + 1 material), admin-granted to testers,
  KEPT after the test (they become tradeable limited pieces per L4); alternative: wiped after the test.
- D5 Chat for testers: phrase wheel + filtered free text (recommended, manager decision 3) or phrase wheel only.
Already decided, not asked again: no money in trades (PLAN-TRADE), limited pieces earned not sold (L4), server-first deploy (OPS O1).
