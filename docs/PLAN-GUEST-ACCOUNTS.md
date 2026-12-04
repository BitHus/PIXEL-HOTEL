# PLAN-GUEST-ACCOUNTS (L8, 4 Dec 2026)
Owner 3 Dec (ROADMAP L8): a new player plays AT ONCE as a guest, progress kept on the server under a hidden id + this device; a gentle 'Save your game' prompt later upgrades the SAME account to a username + password. CLAUDE.md 13 stays: username + password only, no email / real name / birthday, ages 13+ ONE checkbox, no real money for gems or packs.
Everything is behind the cloud flag AND a new flag that defaults OFF on both sides: server `PB_GUEST_ACCOUNTS=1`, client `VITE_GUEST_ACCOUNTS=1` (GUEST_ACCOUNTS_ENABLED false). With either off nothing changes for anyone.

## 1. DATA MODEL (DB migration 5, no GameState change, no SAVE bump)
A guest is a ROW IN `accounts` (the same integer id that saves, backups and sessions already hang on), so an upgrade changes columns, never moves data.
New columns on `accounts`:
- `is_guest INTEGER NOT NULL DEFAULT 0`
- `device_hash TEXT` (unique where not null): sha256 of the DEVICE SECRET. The secret is 32 random bytes (base64url, 43 characters) made by the client with crypto.getRandomValues and kept in device storage (`pixel-hotel-cloud-device`, on the 3D page under `ph3d:`). The server never stores the secret itself. It is as strong as a session token, so a plain sha256 is enough (no bcrypt needed for 256 random bits).
- `last_seen INTEGER`: the last authenticated request, written at most once an hour (cleanup reads it).
- `recovery_hash TEXT`: sha256 of the recovery code (section 4); null = none.
- `upgraded_at INTEGER`: when a guest became a real account (null = never a guest or still one).
`username` and `pw_hash` stay NOT NULL (SQLite cannot drop NOT NULL without rebuilding the table that every other table points at; too risky for a live DB). A guest row gets the HIDDEN ID `guest:<16 hex>` as username (a ':' can never pass usernameProblem, so it cannot collide with or be registered as a real name) and pw_hash `!` (not a bcrypt hash). checkLogin, admin set-password and the recover endpoint refuse guest rows by `is_guest`, so nobody logs in to a guest by name. The hidden id is never sent to any client: a guest session answers `{ token, guest: true }` without a name.
`age_ok` = 0 and `age_ok_at` = 0 for a guest who has not ticked 13+ (section 5).

## 2. ENDPOINTS (they do not exist while PB_GUEST_ACCOUNTS is off: 401 without a session like any unknown path, 404 with one)
- `POST /api/guest` `{ device, age13? }` -> 201 `{ token, guest: true }`: creates the guest for this device secret. IDEMPOTENT: the same secret again signs in to the same guest (200), so a lost answer on a bad phone line never makes a second guest.
- `POST /api/guest/session` `{ device }` -> 200 `{ token, guest: true }`: a new session for an existing guest (sessions last 30 days; the secret is the long-lived key). Unknown secret, upgraded account = 401 `bad_device` (one answer).
- `POST /api/guest/upgrade` (guest session) `{ username, password, age13: true }` -> 200 `{ username, recoveryCode }`: the same row becomes a real account: username + bcrypt hash set, `is_guest` 0, `age_ok` 1, `device_hash` NULL (the device secret stops working: after the upgrade only the password opens the account), recovery hash stored. The session token keeps working. SAME ACCOUNT ID, so the cloud save, its backups and (inside the save) the items and the ledger are untouched. Errors: the register ones (`age_required`, `username_taken`, name / password problems), `not_guest` 409.
- `POST /api/recover` `{ username, code, password }` -> 200 `{ token, username, recoveryCode }`: the code + a new password. Sets the password, ends every session, uses the code up and answers a NEW code (the player always holds exactly one). Wrong name, wrong code, no code = 401 `bad_recovery` (one answer, same cost in time).
- `POST /api/account/delete`: a guest sends `{ device }` instead of `{ password }` (the secret is the guest's password). Same function underneath as delete-user: account, sessions, save, backups go.
- Existing endpoints for a guest session: logout, save GET / PUT / meta, account delete. Everything social (public name, share a room, public board, block, visit, report) answers 403 `guest_not_allowed`.

## 3. GUEST LIMITS
- NO public name, NO shared room, NO visits, NO reports, later NO chat, NO trading, NO lobby presence until upgraded: one server rule (a path whitelist for guest sessions), so a new social endpoint is closed to guests by default.
- QUIET RATE LIMITS (the client never shows them; it just stays local and tries again later): create 5 an hour and 20 a day per IP; guest session 10 a minute per IP and 30 an hour per device; upgrade 5 an hour per account and 10 an hour per IP; recover 5 a minute per IP and 5 an hour per name; save upload as for everyone (1 per 2 s, 1 MB).
- STORAGE CAPS: a guest keeps `PB_GUEST_BACKUPS_KEPT` 2 replaced saves (accounts 10); at most `PB_GUEST_MAX` 20000 guest rows, then create answers 503 `guests_full` (quiet on the client) until cleanup frees room.
- A guest save is device-bound: there is no way to open it on a second device before the upgrade. Clearing the browser data loses the secret, so the cloud copy becomes unreachable (the cleanup removes it). The save prompt says this plainly.

## 4. RECOVERY CODE
Shown ONCE on the upgrade screen: 20 characters in 5 groups of 4 (`K7QX-2MHD-...`) from the visit-code alphabet (no 0 O 1 I L; about 99 bits). Stored only as sha256. The screen has a Copy button and the game goes on only after 'I wrote it down'. Nobody, not even the admin, can show it again; a lost code + a lost password = the admin sets a new password by hand (OPS 8) as today. Using the code gives a new one. Accounts made the old way (Create account) have no code (OWNER OPEN 3).

## 5. THE 13+ CHECKBOX (OWNER OPEN 1)
PROPOSAL (built as the default): ONE LINE AT FIRST START: a small bar 'Save online on this device? [ ] I am 13 or older' with 'Not now'. Until the box is ticked NO guest is made and nothing leaves the device; the game plays as it does today. The server then records `age_ok` at guest creation (`PB_GUEST_AGE_AT_START=1`, the default: `POST /api/guest` without `age13: true` = 400 `age_required`).
ALTERNATIVE (built, off): fully silent guests, the box only on the upgrade sheet (`PB_GUEST_AGE_AT_START=0` + `VITE_GUEST_AGE_AT_START=0`). Smoother, but the server then holds a save of a player who never confirmed 13+; privacy.html would have to say so.
Either way the upgrade sheet carries the box again and the server refuses an upgrade without it.

## 6. CLEANUP
`cleanupGuests(db, now, days)` deletes guest rows (never upgraded accounts) whose `last_seen` (or creation) is older than `PB_GUEST_INACTIVE_DAYS` (default 60), with sessions, save and backups (cascade). It runs once a day inside the server while the flag is on and by hand: `adminCli.ts cleanup-guests [days] [--dry-run]`. The nightly backup files keep a deleted guest until they are pruned (14 days), as for accounts.

## 7. CLIENT (3D page only; the 2D page keeps cloud off)
- Flags on + no session: the device makes its secret and calls create / session quietly at start (after the 13+ line in the default mode). The automatic save then pushes as it does for accounts. A failure of any kind is silent; the local save is never touched.
- `username()` stays null for a guest; `isGuest()` is true. Menu > Account shows 'Playing as a guest on this device' with 'Save your game' (the upgrade sheet), 'I already have an account' (login; the unused guest is deleted from the server), 'Stop saving online' (delete, section 2) and Privacy.
- SAVE PROMPT RULE (pure, shared/src/net/savePrompt.ts): for a guest, after the first finished tavern night OR the first opened pack OR level 3; never during a dungeon run or a running tavern night; at most once per 24 h; 'Later' is always there and nothing is blocked; after 3 'Later' it waits 7 days between asks. The record (last shown, count) is a device setting.
- UPGRADE SHEET (account sheet look): name, password, 13+ box, what it gives; then the RECOVERY CODE screen (Copy, 'I wrote it down').
- After 'Stop saving online' or a deleted guest the device remembers `guest off` and never makes a guest again by itself (Menu > Account > 'Save online' turns it back on).

## 8. ABUSE CASES
- Mass guest creation to fill the disk: per-IP create limits (hour + day), PB_GUEST_MAX, 2 backups, 1 MB saves, 60-day cleanup; nginx 10 req/s per IP in front.
- Guessing device secrets: 256 random bits; misses are rate limited per IP anyway.
- A stolen device secret (malware, shared PC): it opens only that guest's save, which has no name, no social reach and nothing tradeable until P5; the upgrade kills the secret. A stolen SESSION of a guest can upgrade the account (it is the same power as the secret); accepted, a guest has nothing else.
- Throwaway guests for chat or trade abuse: guests cannot chat, trade, share or visit at all.
- Name squatting through upgrades: upgrade limits per account and IP; the register limit (3 an hour per IP) is not bypassed in bulk because each upgrade first needs a guest (5 an hour per IP).
- Ban evasion: a banned player can play as a guest (alone, offline-like); the ban matters only where others are, and guests are not there.
- Recovery code guessing: 99 bits, 5 tries an hour per name; a used code is gone.
- Child safety: no free text of a guest reaches anyone; the 13+ line comes before any server data (default mode).

## 9. PRIVACY PAGE (client/public/privacy.html, EN + NL)
New part in section 3: with online play on, a GUEST save is kept on the server before any name exists: a random id, a hash of a random key stored on the device, the game save, the 13+ tick, the keyed IP hash of sessions; removed after 60 days without play, or at once with Menu > Account > 'Stop saving online'; the recovery code is kept only as a hash. Section 2 ('nothing is sent') now names the guest case. Section 9 names the guest delete path. PLAN-PLAY-STORE data safety: 'User IDs' now also covers a guest id; 'account creation' answer stays yes.

## 10. OWNER OPEN
1. 13+ line at first start (proposal, default) or only at the upgrade?
2. Inactive days before a guest is removed: 60?
3. Give a recovery code to accounts made with 'Create account' too (and a 'new code' button when signed in)?
4. Prompt moments and pace (first night / first pack / level 3; once a day; 7 days after three 'Later')?
5. May a guest VISIT rooms read-only later (now: no)?

## 11. BUILD ORDER
1 this plan. 2 shared rules (net/guest.ts, net/savePrompt.ts) + tests. 3 server: migration 5, guests.ts, endpoints, cleanup, CLI, tests. 4 client: cloudSave guest calls, save prompt, upgrade + recovery sheets, cloud3d wiring. 5 privacy.html, OPS, NEWS, NOTES, ROADMAP.
DEPLOY: SERVER FIRST (migration 5 runs at start; back up the DB before), flags stay off; the client flag goes on only after the owner answers OPEN 1.
