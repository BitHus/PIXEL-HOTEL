# OPS: server for server.pocketbarrel.com (ON-6 / ON-7)

Everything here is PREPARED, not run. The manager runs the commands below on the VPS after review. No secret is in the repo: the VPS holds `/etc/pocketbarrel.env`. Files live in `tools/ops/`. Stage A server: accounts and cloud saves over HTTP (docs/PLAN-ONLINE.md).

Assumed on the VPS (Debian/Ubuntu, root via ssh key): nginx and certbot already serve pocketbarrel.com (PB-2/PB-3). Node 20+ installed (`node -v`), plus `sqlite3`, `rsync`, `curl`.

## 0. DNS
Add an A (and AAAA) record `server.pocketbarrel.com` pointing to the VPS. Check: `dig +short server.pocketbarrel.com`.

## 1. User, folders, env (as root)
```
apt-get install -y sqlite3 rsync curl
useradd --system --home /opt/pocketbarrel --shell /usr/sbin/nologin pocketbarrel
install -d -o pocketbarrel -g pocketbarrel /opt/pocketbarrel /opt/pocketbarrel/releases /var/lib/pocketbarrel /var/backups/pocketbarrel
# on your PC: scp tools/ops/pocketbarrel.env.example root@HOST:/etc/pocketbarrel.env
sed -i "s/^PB_IP_KEY=.*/PB_IP_KEY=$(openssl rand -hex 32)/" /etc/pocketbarrel.env
chown root:pocketbarrel /etc/pocketbarrel.env && chmod 640 /etc/pocketbarrel.env
```
The unit reads the env file as root (systemd) so 640 root:pocketbarrel is enough for the backup service and the admin script.

## 2. Firewall and fail2ban (once)
```
scp tools/ops/setup-firewall.sh root@HOST:/root/ && ssh root@HOST bash /root/setup-firewall.sh
```
Opens 22, 80, 443 only (port 8080 stays closed, nginx proxies to 127.0.0.1). WARNING: be sure ssh is on 22 or edit the script first, or you lock yourself out. Check: `ufw status`, `fail2ban-client status`.

## 3. First server release (from your PC)
```
POCKETBARREL_HOST=<ip> DEPLOY_SERVER=1 tools/deploy.sh <git-ref>
```
This also redeploys the client (as before). The server step uploads shared/ server/ and root package files to `/opt/pocketbarrel/releases/<time>`, runs `npm ci` there (builds better-sqlite3; needs build-essential and python3: `apt-get install -y build-essential python3`), points `/opt/pocketbarrel/current` at it, restarts, checks that `/api/health` answers with `build` = the deployed commit (29 Dec) and rolls back to the previous release when that fails; then the client is not deployed either. A checked backup is made just before the switch (no backup = no switch). The rollback does NOT put the database back: migrations only add (db.test.ts guards it), so the previous release runs on the newer database and no save is lost. Five releases are kept. Without `DEPLOY_SERVER=1` the script does what it did before.
The very first run needs the unit (step 4) installed first, so do step 4 before step 3 or the restart fails (then it just reports the failure).

### Deploy order for a SAVE_VERSION bump (O1)
The server refuses uploads from a client with a higher SAVE_VERSION (409 `too_new`, body carries the server's `saveVersion`), so the SERVER ships first, then the client. `DEPLOY_SERVER=1 tools/deploy.sh <ref>` does exactly that and STOPS (client not deployed) when `/api/health` saveVersion differs from the built SAVE_VERSION after the server step. Without `DEPLOY_SERVER=1` the script refuses a client whose SAVE_VERSION is above the live server's (set `FORCE_CLIENT_ONLY=1` to override). Players on the old client who meet a newer server keep playing; players on a new client meeting an old server see one notice ("The server is updating; your game is saved on this device") and the auto sync retries every 10 minutes; local saves are never touched.

## 4. systemd units (as root)
```
scp tools/ops/pocketbarrel-server.service tools/ops/pocketbarrel-backup.service tools/ops/pocketbarrel-backup.timer root@HOST:/etc/systemd/system/
systemctl daemon-reload
systemctl enable --now pocketbarrel-server
systemctl enable --now pocketbarrel-backup.timer
systemctl status pocketbarrel-server --no-pager
curl -s http://127.0.0.1:8080/api/health
```
The server runs as user `pocketbarrel`, restarts on failure (3 s, max 5 in 60 s), cannot write outside `/var/lib/pocketbarrel`. A deploy brings the scripts of tools/ops along, NOT the unit files, the nginx file or the env: copy those by hand when they change.

## 5. nginx and certificate (as root)
```
scp tools/ops/nginx-server.pocketbarrel.com.conf root@HOST:/etc/nginx/sites-available/server.pocketbarrel.com
# move the two limit_req_zone lines and the map line to /etc/nginx/conf.d/pb-limits.conf, delete them from the site file
ln -s /etc/nginx/sites-available/server.pocketbarrel.com /etc/nginx/sites-enabled/
```
The cert files do not exist yet, so nginx -t fails on the 443 block. Get the cert first: temporarily comment the 443 server block, `nginx -t && systemctl reload nginx`, run `certbot --nginx -d server.pocketbarrel.com`, restore the block, then `nginx -t && systemctl reload nginx`. Check: `curl -s https://server.pocketbarrel.com/api/health`.
Rate limits: 10 req/s per IP on /api (burst 20), 1 req/s on login and register (burst 5); the server has its own per-IP and per-name limits too. nginx overwrites X-Forwarded-For, which is why `PB_TRUST_PROXY=1` is safe.

HEALTH PATH (checked live 19 Nov): `https://server.pocketbarrel.com/api/health` (200 `{ok,time,saveVersion}`). `/health`, `/` and anything on the root domain pocketbarrel.com answer nginx 404: that is expected, point an external pinger at /api/health.

## 6. Turn the cloud client on
Build the client with `VITE_CLOUD_SAVE=1 VITE_SERVER_URL=https://server.pocketbarrel.com` (flag default stays off in the repo). `PB_ORIGINS` must be `https://pocketbarrel.com` (CORS). OPEN (19 Nov live check): https://www.pocketbarrel.com serves the game too (200, no redirect) but is NOT an allowed origin, so cloud calls from www fail as 'network'. Either redirect www -> apex in nginx (preferred: one origin = one local save) or set `PB_ORIGINS=https://pocketbarrel.com,https://www.pocketbarrel.com` and restart.

## 7. Backups
REVIEW 6-9 (17 Nov): `/api/health` also returns `saveVersion`; deploy.sh compares it with the client SAVE_VERSION and warns on a mismatch (deploy the server with `DEPLOY_SERVER=1`). The server health check retries about 20 s; a failed FIRST deploy removes the `current` link, later ones roll back only to an existing previous release. The ops .sh files are mode 755 in git and the backup unit runs `bash` on the script. The backup refuses a missing or empty DB or one without the accounts table, uses umask 077 and rsync WITHOUT --delete (prune the remote yourself).

SAVE BACKUPS PER ACCOUNT (27 Dec, server/src/saves.ts backupsToDrop): table `save_backups` keeps the newest `PB_BACKUPS_KEPT` (10) replaced saves plus the last one of each of the newest 24 hours, 14 days and 8 weeks that have one (at most 56 rows). No DB migration; rows already there stay under the same rule. Guests keep only the newest ones.

`pocketbarrel-backup.timer` runs `tools/ops/backup-db.sh` daily at about 03:30 as `pocketbarrel` (changed 29 Dec):
1. Room first: it needs twice the database plus `PB_BACKUP_MIN_FREE_MB` (200) free; else it fails, writes nothing and removes nothing (make room by hand). One backup, restore or server switch of a deploy runs at a time (a lock on the database folder; a `systemctl restart` by hand does not know it: not during a restore).
2. sqlite `.backup` into a `.tmp-pb-*` file (safe while the server writes), integrity check, tables there. A failed run leaves no temp file; one that was cut off is cleaned by the next run.
3. ROW CHECK against the last good backup (`.last-good` in the backup folder: named accounts, their saves; guests do not count). Nothing left, or more than 20% and at least 3 gone, or no earlier backup that can be read to compare with (only the very first backup may do without) = the run FAILS, the copy is kept as `pb-suspect-<time>.sqlite.gz` (newest 3, gone after 14 days once backups are good again) and no good backup is removed.
4. gzip into `PB_BACKUP_DIR`; files older than `PB_BACKUP_KEEP` days (14) go, but the newest 7 always stay.
Test: `systemctl start pocketbarrel-backup && ls -la /var/backups/pocketbarrel`; why did it fail: `journalctl -u pocketbarrel-backup -n 20`; timers: `systemctl list-timers pocketbarrel-backup.timer`.
"accounts and saves collapsed": FIRST find out why (wrong `PB_DB`? an empty new file?). Do not deploy, do not delete backups. Only when the drop was meant, once: `sudo -u pocketbarrel bash -c 'set -a; . /etc/pocketbarrel.env; PB_BACKUP_ACCEPT_DROP=1 bash /opt/pocketbarrel/current/tools/ops/backup-db.sh'`.
OFF-BOX TARGET (open, owner decides): set `PB_BACKUP_REMOTE=user@host:/path/` in `/etc/pocketbarrel.env` (rsync over ssh; the `pocketbarrel` user needs its own key) or any other target. Empty = local only, which does NOT survive losing the VPS. Until then `bash tools/backup-to-desktop.sh` on the PC is the only copy elsewhere, and only as often as somebody runs it (29 Dec: it now starts the checked server backup and fetches that file).

RESTORE (29 Dec; never unpack over the live file by hand). As root on the VPS, `R=/opt/pocketbarrel/current/tools/ops/restore-db.sh`:
- `bash $R /var/backups/pocketbarrel/pb-<time>.sqlite.gz` = CHECK ONLY: unpacks beside the live database, checks it, prints accounts, saves and the newest save of the backup and of the live one, cleans up. The server keeps running, nothing changes. REHEARSE THIS MONTHLY.
- the same with `--swap` = the same checks, then: stop the server, give the live database a second name in `/var/lib/pocketbarrel/before-restore-<time>/`, rename the checked copy over it (there is always a whole database in place, also after a power cut), start, wait for `/api/health`. When that does not answer the old one goes back, and the restored one with anything saved on it is kept in `restore-failed-<time>/`. When the server does not stop, nothing is moved. The script deletes no database.
- "a database restore was cut off" (the server refuses to start; `pb.sqlite.swapping` is there): the power went while a BROKEN database and its `-wal` were being moved. The file names the folder with the whole old one. Run the restore again with `--swap --accept-drop`; it clears the mark.
- `--accept-drop` is needed when the backup has far fewer accounts or saves than the live one, or when the live one is missing or broken and cannot be counted: compare with `/var/backups/pocketbarrel/.last-good` first. After a real drop the next backup needs `PB_BACKUP_ACCEPT_DROP=1` once (above).
- Accounts deleted after the backup was made come back with it: delete them again (`adminCli delete-user`). Remove `before-restore-*` and `restore-failed-*` by hand when all is well. What players saved after the backup is gone from the cloud, not from their device: the game asks which one to keep.

WATCHING (29 Dec). `/api/health` has `storage`: `disk` ok / low (under `PB_DISK_MIN_FREE_MB`) / unknown, `writes` ok / failing (SQLite refused a write in the last 15 minutes; the server tries a small one every minute) / failed (in the last 8 hours, so the 6-hourly watch cannot miss it; a restart forgets it, the log does not), `backup` ok / old (no good backup for 26 hours) / unknown (`PB_BACKUP_DIR` is not in the env). Words only, everybody can read it; the numbers are in the log. The plain answer stays 200; `/api/health?strict=1` answers 503 when one of them is wrong: point a pinger at that one.
- `.github/workflows/health-watch.yml` asks it every 6 hours and checks that both certificates are good for 14 more days; a red run is a mail from GitHub. OFF until the repository variable `HEALTH_WATCH` = `1`.
- Certificates (once, on the VPS): `systemctl list-timers | grep -i certbot` and `certbot renew --dry-run`.
- Errors that repeat: `journalctl -u pocketbarrel-server --since -1day | grep -E "step failed|server error|disk:"`.

## 8. Admin: new password for a user
No email reset exists. On the VPS as the pocketbarrel user (or root):
```
sudo -u pocketbarrel /opt/pocketbarrel/current/tools/ops/set-password.sh <username>
```
It asks for the password (hidden, read from stdin, never argv), applies the same rules as register (8 to 72 bytes), and ends all that user's sessions. Pure rule + tests: server/src/admin.ts, admin.test.ts.

Ban, unban, delete (19 Nov; run in `/opt/pocketbarrel/current` as `pocketbarrel` with the env loaded: `set -a; . /etc/pocketbarrel.env; set +a`):
```
node --import tsx server/src/adminCli.ts ban <username> <days 1..3650> <reason>
node --import tsx server/src/adminCli.ts unban <username>
node --import tsx server/src/adminCli.ts delete-user <username> --yes
```
A ban ends every session at once; login with the right password then answers 403 `banned` until it runs out. delete-user removes the account, its save, backups and shared rooms (reports keep the row). Tests: server/src/hardening.test.ts.
DELETE MY ACCOUNT (4 Dec, the player's own delete; Play account-deletion rule): `POST /api/account/delete` with the session token and body `{ "password": "..." }`. It checks the password again and then runs the same function as `delete-user` (account, sessions on every device, save, backups, shared rooms, public name, blocks; reports keep the row). Limits: 5 tries a minute per IP, 10 an hour per account; a wrong password = 403 `bad_password`, nothing deleted, the session stays. No DB migration, no new env, no nginx change (it is under /api/). DEPLOY ORDER: SERVER FIRST, then the client (`DEPLOY_SERVER=1 tools/deploy.sh <ref>` does both in that order); a new client on an old server gets 404 and shows 'The server does not know that yet', nothing breaks. Check after the deploy with a throwaway account: `curl -s -X POST https://server.pocketbarrel.com/api/account/delete -H "authorization: Bearer <token>" -H "content-type: application/json" -d '{"password":"<pw>"}'` = `{"ok":true}`, then login = 401. A deleted account is also gone from the NEXT nightly backup, but stays inside older backup files until they are pruned (privacy.html section on backups). A banned player cannot use it (no login): delete by hand with `delete-user` when they ask by e-mail. Tests: server/src/accountDelete.test.ts.
GUEST ACCOUNTS (L8, 4 Dec; docs/PLAN-GUEST-ACCOUNTS.md; BUILT, flags OFF, nothing deployed). What a deploy of this code does and needs:
- DB MIGRATION 5 runs by itself at the first start of the new server (it only ADDS five columns and two indexes to `accounts`: is_guest, device_hash, last_seen, recovery_hash, upgraded_at; no row is rewritten). BACK UP FIRST: `systemctl start pocketbarrel-backup` (or `sqlite3 /var/lib/pocketbarrel/pb.sqlite ".backup /var/backups/pocketbarrel/pb-pre-m5.sqlite"`). ROLLBACK: an older release still starts on a version-5 DB (its migrate() does nothing, its INSERTs name their columns), which is fine WHILE NO GUEST ROW EXISTS. Once guests were on, an older server would treat a guest session as a normal account (no guest limits): before rolling back past this release run `cleanup-guests`-style removal of all guests (`sqlite3 ... "DELETE FROM accounts WHERE is_guest = 1"` with `PRAGMA foreign_keys = ON;` first) or restore the pre-migration backup.
- DEPLOY ORDER: SERVER FIRST (`DEPLOY_SERVER=1 tools/deploy.sh <ref>`), flags untouched. With `PB_GUEST_ACCOUNTS` unset the four guest endpoints do not exist (401 / 404) and nothing else changes, except: every account now gets `last_seen` written at most once an hour, and login / set-password ignore guest rows (there are none).
- ENV (/etc/pocketbarrel.env; tools/ops/pocketbarrel.env.example has the lines): `PB_GUEST_ACCOUNTS=1` turns guests on; `PB_GUEST_AGE_AT_START=1` (default) = a guest is made only with the 13+ tick, `0` = the tick only at the upgrade (OWNER OPEN, privacy.html describes the default); `PB_GUEST_INACTIVE_DAYS=60`; `PB_GUEST_BACKUPS_KEPT=2`; `PB_GUEST_MAX=20000` (past it `POST /api/guest` answers 503 guests_full). Then `systemctl restart pocketbarrel-server`.
- CLIENT: build with `VITE_CLOUD_SAVE=1 VITE_SERVER_URL=... VITE_GUEST_ACCOUNTS=1` (and `VITE_GUEST_AGE_AT_START=0` only together with the server's 0). A guest client on a server without the flag stays quiet and local (it gets 401, shows nothing).
- NGINX: the site file limits login and register to 1 req/s; add `/api/guest`, `/api/guest/session`, `/api/guest/upgrade` and `/api/recover` to that same strict `location` (PC, when the flag goes on). The server has its own limits either way (create 5 an hour + 20 a day per IP, session 10 a minute per IP + 30 an hour per device, upgrade 5 an hour per account, recover 5 a minute per IP + 5 an hour per name).
- CLEANUP: runs once a day inside the server while the flag is on (journal line `guest cleanup: N inactive guests removed`). By hand (env loaded, as `pocketbarrel`, in /opt/pocketbarrel/current): `node --import tsx server/src/adminCli.ts cleanup-guests --dry-run` (count only), `... cleanup-guests` (PB_GUEST_INACTIVE_DAYS), `... cleanup-guests 30`. It never touches a named account. Count guests: `sqlite3 /var/lib/pocketbarrel/pb.sqlite "SELECT is_guest, COUNT(*) FROM accounts GROUP BY is_guest"`.
- A guest in the admin tools: its username is the hidden id `guest:<16 hex>`; `delete-user 'guest:...' --yes` and `ban` work on it, `set-password` refuses it. A LOST RECOVERY CODE + a lost password = `set-password.sh <username>` as before (nobody can show a code again; the next upgrade-style code comes only from using the old one).
- CHECK after the flags are on (throwaway device secret = 43 base64url characters): `S=$(openssl rand 32 | basenc --base64url | tr -d '=')`; `curl -s -X POST https://server.pocketbarrel.com/api/guest -H 'content-type: application/json' -d "{\"device\":\"$S\",\"age13\":true}"` = `{"token":"...","guest":true}`; with that token `GET /api/rooms/mine` = 403 guest_not_allowed; `POST /api/account/delete` with `{"device":"<S>"}` = `{"ok":true}`.
Tests: server/src/guests.test.ts (migration 5 from a version-4 DB, every endpoint, limits, cleanup).
The server refuses to START when the env is unsafe (config.ts configProblems): with `PB_TRUST_PROXY=1` it needs `PB_IP_KEY` of 32+ characters (not CHANGE_ME) and https-only `PB_ORIGINS`; a non-loopback `PB_HOST` needs `PB_ALLOW_PUBLIC=1`. The reason is printed in `journalctl -u pocketbarrel-server`.

## OPEN PUBLIC USE + MODERATION + CHAT (7 Dec; NOT deployed)
What a deploy of this code needs (server first, as always: `DEPLOY_SERVER=1 tools/deploy.sh <ref>`):
- BACK UP FIRST: `systemctl start pocketbarrel-backup`. DB MIGRATION 7 runs at the first start (new tables live_online, player_mutes, chat_log; reports + space, context; accounts + chat_muted_until; indexes). Only adds. An older release still starts on a version-7 DB (it ignores the new tables).
- ENV (/etc/pocketbarrel.env; lines in tools/ops/pocketbarrel.env.example): `PB_OPEN=1 PB_WS=1 PB_PRESENCE=1` for online presence for every signed-in account; caps (defaults, leave out to keep): `PB_REGISTER_PER_HOUR=120 PB_ACCOUNTS_MAX=20000 PB_AUTH_BUSY_MAX=4 PB_WS_PER_IP=4 PB_WS_UPGRADES_PER_MIN=20`. CHAT stays OFF in code; turn it on with `PB_CHAT=1` in the env (restart) or at runtime `node --import tsx server/src/adminCli.ts flag PB_CHAT on` (off: `flag PB_CHAT off`, instant kill switch). Remove `PB_INVITE` (empty = no word).
- NGINX: copy tools/ops/nginx-server.pocketbarrel.com.conf again. NEW in the http {} block (/etc/nginx/conf.d/pb-limits.conf): `limit_req_zone $binary_remote_addr zone=pb_ws:10m rate=30r/m;` and `limit_conn_zone $binary_remote_addr zone=pb_ws_conn:10m;`. The site: `location = /ws` with `limit_req zone=pb_ws burst=10 nodelay; limit_conn pb_ws_conn 6;`, upgrade headers, `X-Forwarded-For $remote_addr` (overwrite), read/send timeout 120 s, `proxy_buffering off`; 429 status for limits; the strict auth location also covers recover and the guest paths. `nginx -t && systemctl reload nginx`. Check: `curl -si https://server.pocketbarrel.com/ws` = 404 while PB_WS is off, 400/426-style (not 404) with PB_WS on (a plain GET is not an upgrade); a socket from the game must connect.
- The server reads the client IP as the LAST X-Forwarded-For entry (PB_TRUST_PROXY=1): keep nginx overwriting it with $remote_addr.
- F8 PLAYER CARD (8 Dec): a new live message `{t:'profile'}`. SERVER FIRST: an older server treats it as a bad message (3 taps on players = the socket closes with breach). No DB migration, no env, no nginx change.
- WATCH THE SQUARE (8 Dec, owner L20; A of the gifts-watch batch): a new FIRST live message `{t:'watch', space:'square'|'hotel'}` without a token = a read-only watcher (no name, no chat, invisible, nothing stored). OFF until `PB_WATCH=1` in the env (restart) or `$A flag PB_WATCH on` (off = instant, the 5 s sweep closes every watcher). Needs PB_WS + PB_PRESENCE too. Caps (defaults, leave out to keep): `PB_WATCH_MAX=40` watch sockets on the server, `PB_WATCH_PER_IP=2`; the general per-IP socket and upgrade caps and nginx /ws limits still apply. The client only opens a watch socket when /api/health lists PB_WATCH, so with it off nobody connects. No DB migration. Order: server, then client (an old server answers a watch with 'unauthorized' and the client simply holds 60 s).
- GIFTS (8 Dec, owner L20; B of the batch): DB MIGRATION 8 runs at the first start (table gifts + accounts.gifts_off, default 0; additive: an older release still starts). BACK UP FIRST. OFF until `PB_GIFTS=1` (env) or `$A flag PB_GIFTS on`; with it off the box answers `{on:false}` and the client hides the Gifts tile. New HTTP routes /api/gifts (GET box), /api/gifts/send, /claim, /ack, /refuse, /settings (POST), 30 a minute per account; they go through the existing nginx /api location (no nginx change). Server first, then client. Check after the deploy: `sqlite3 <db> "select count(*) from gifts"` = 0 and `curl -s https://server.pocketbarrel.com/api/health` lists PB_GIFTS once switched on.
- OPEN DOORS (9 Dec, PLAN-NEXT-8DEC job 6): a new live message `{t:'doors'}` (answer `{t:'doors', on, rows:[{name, inside}]}`). SERVER FIRST: an older server treats it as a bad message (the client asks every 30 s in the square / Grand Hotel entrance, so 3 asks = the socket closes with breach). No DB migration, no nginx change, no new HTTP route. OFF until `PB_DOORS=1` (env) or `$A flag PB_DOORS on` (also needs PB_PRESENCE); off = `{on:false}` and the client hides the list (notice board keeps its old line). Lists only online players whose suite door is 'Open, on the list' (room_shares visibility 'listed'); a plain 'Open' door stays name-only. Rate: one ask per 5 s per socket (faster dropped). Check after the deploy: `curl -s https://server.pocketbarrel.com/api/health` lists PB_DOORS once switched on.
- AD6 SERVER-CHECKED LOOK (18 Dec): always on, no flag, no DB migration, no nginx change; server deploy only (the client is unchanged). Others see a member only in worn pieces its stored cloud save wardrobe holds (start clothes always; no cloud save = start clothes only); the next stored save re-sends a member whose shown look changed. Details NOTES AD6.
- NEWCOMERS VISIBLE (17 Dec, owner): a watcher (no account / no public name) that sends its look is SEEN as a nameless 'Newcomer' in the square, the Grand Hotel entrance and the park, and may walk and sit there (no chat, no card, no gifts). SERVER FIRST (a client sends the look only when /api/health lists PB_NEWCOMERS). OFF until `PB_NEWCOMERS=1` in the server env (restart) or `$A flag PB_NEWCOMERS on`; needs PB_WS + PB_PRESENCE + PB_WATCH (park also PB_PARK); off = the 5 s sweep makes every newcomer unseen at once (they keep watching). Caps (defaults, leave out to keep): `PB_NEWCOMER_MAX=30` newcomers on the server, `PB_NEWCOMER_PER_IP=2`, 12 per space (code); account players keep their 25 places. No DB migration, no nginx change. Privacy page (client/public/privacy.html) says it: deploy the client with it.
- TOWN PARK ONLINE (9 Dec, L2e S2): the live space id `park` (join / watch / walk / sit, the town park = the lakeside walk grid, ten bench seats sent as sit uid 0 + index). SERVER FIRST: an older server refuses the id (bad message), so the client only joins or watches the park while /api/health lists PB_PARK. No DB migration, no nginx change, no new HTTP route. OFF until `PB_PARK=1` (env) or `$A flag PB_PARK on` (also needs PB_WS + PB_PRESENCE; watchers also PB_WATCH); off = joins / park watches refused with space_closed and the 5 s sweep puts everyone out of the park (the square and rooms are untouched); clients ask health again after a minute. Caps: the park counts as one space (LIVE_SPACE_MAX 25), watchers share the PB_WATCH caps. Check after the deploy: `curl -s https://server.pocketbarrel.com/api/health` lists PB_PARK once switched on.
- BIG CATCH (9 Dec, L2e S3, PLAN-NEXT-8DEC job 7): DB MIGRATION 9 runs at the first start (tables big_catch_days + big_catch_players; additive: an older release still starts). BACK UP FIRST. OFF until `PB_BIGCATCH=1` (env) or `$A flag PB_BIGCATCH on`; off = GET /api/bigcatch answers `{on:false}` and the client plays the solo meter. New HTTP routes /api/bigcatch (GET), /api/bigcatch/fish, /reel, /claim (POST), 150 a minute per account, accounts only (guests 403); through the existing nginx /api location (no nginx change). Rows older than 7 days are pruned at the sweep. The client side is ALSO off (BIG_CATCH_ENABLED false, ?bigcatch=1 to try). Server first, then client. Check after the deploy: `sqlite3 <db> "select count(*) from big_catch_days"` = 0 and `/api/health` lists PB_BIGCATCH once switched on.
MODERATION (run in /opt/pocketbarrel/current as `pocketbarrel`, env loaded: `set -a; . /etc/pocketbarrel.env; set +a`; `A="node --import tsx server/src/adminCli.ts"`):
- `$A online` = who is on the socket now (username, public name, space, minutes).
- `$A reports` = NEW reports only, oldest first: time UTC, kind (chat:rude / spam / unsafe / name / other, or a room report kind), space, reporter -> reported (+ public name), the reported line and up to 10 lines around it (`>` = the reported player's lines). Player text is printed between ⟦ ⟧ with control, bidi and zero-width characters removed: it is untrusted, never paste it into a shell. `$A reports all 100` = the last 100 of any status. `$A report-done <id> [id...]` marks them handled (they leave the list).
- Name check (AU-1/2, 9 Dec, read only): `$A name-audit` lists public names claimed before the 9 Dec rules that a new claim would refuse (reserved = staff / game-character name, chars = letters outside A-Z, lookalike = same skeleton as an earlier name). Decide per row; `reset-name` clears one.
- Close a room (28 Dec, DB MIGRATION 10, additive; back up first, server before client): `$A close-room <username> <days>` (0 lifts). Visitors are out within 5 s; the door does not reopen by itself.
- Actions: `$A chat-mute <username> <minutes>` (0 lifts), `$A reset-name <username>` (public name cleared; the socket is closed within 5 s with no_public_name and the player picks a new name), `$A ban <username> <days> <reason>` (the open socket is closed within 5 s), `$A unban <username>`, `$A delete-user <username> --yes`.
- Automatic (changed 27 Dec): every 3 NEW reporters in 24 h mute the target 10 minutes; a reporter counts once, only with a line the target said and an account older than a day. Reports of the same player by the same reporter join in one open row (lines split by ` | `), at most 20 a day per account. The chat log is kept 7 days (no IPs) and pruned hourly; the texts of a handled report go 30 days after it was made; deleting an account removes its name and lines from all reports at once.
- Login (27 Dec): 10 tries an hour per name and address; 100 wrong ones an hour per name over all addresses, except from an address where that account has a session.

## 9. Rollback and logs
Rollback by hand: `ln -sfn /opt/pocketbarrel/releases/<older> /opt/pocketbarrel/current && systemctl restart pocketbarrel-server`. Logs: `journalctl -u pocketbarrel-server -f`, `/var/log/nginx/error.log`.

## Checklist for the owner (ON-6 gate)
health over https answers; register and login work from the game with the cloud flag on; `systemctl restart pocketbarrel-server` brings it back; kill -9 the node process and it restarts; backup file appears; `ufw status` shows only 22/80/443.

## INCIDENT 2 Dec (site unreachable since about 1 Dec)
CAUSE: DNS at the registrar, NOT the VPS. pocketbarrel.com, www and server.pocketbarrel.com resolve (1.1.1.1, 8.8.8.8, DoH) to 185.53.179.136 (a registrar parking host, answers 410 Gone), not to the VPS 149.245.246.67. The nameservers are ina1/ina2/ina3.registrar.eu (registrar default DNS; registrar = Registrar.eu / Hosting Concepts B.V.). RDAP: domain registered 17 Nov 2026, expires 17 Nov 2027, 'last changed' 2026-12-01 02:50 UTC = the A records were reset to the parking page (or the domain was moved to the registrar's default DNS) that night. Some resolvers (Quad9 9.9.9.9, this PC's) even give SERVFAIL.
VPS CHECKED OK (read-only SSH, one call): up 15 d, load 0.05, nginx active, disk 25%, RAM 3.3 GB free, no reboot pending, certs valid (pocketbarrel.com to 2027-02-15, server to 2027-02-16). Only failed unit: systemd-networkd-wait-online (harmless). With --resolve to the VPS IP: https://server.pocketbarrel.com/api/health = {"ok":true,"saveVersion":50}, https://pocketbarrel.com/ = 200.
Commands: Resolve-DnsName (default + -Server 1.1.1.1/8.8.8.8/9.9.9.9), Test-NetConnection 149.245.246.67 22/80/443 (all True), curl -I http/https, curl DoH cloudflare-dns.com, RDAP rdap.verisign.com, then `ssh root@149.245.246.67 'uptime; systemctl is-active nginx; systemctl --failed; df; free; certbot certificates; curl local health'`. Nothing was changed on the VPS.
FIX (OWNER ONLY, registrar login): in the Registrar.eu panel set DNS records: A pocketbarrel.com -> 149.245.246.67, A www -> 149.245.246.67, A server -> 149.245.246.67 (the old values), remove the parking redirect/forwarding, and make sure the zone is active on the nameservers shown there. DNS TTL is 900 s, so it works within about 15 min (plus old caches). Then verify: curl -I https://pocketbarrel.com (200) and https://server.pocketbarrel.com/api/health.

### INCIDENT 2 Dec: RESOLVED (manager, 2 Dec ~06:55 UTC)
Cause confirmed: the domain was blocked at the registrar (Registrar.eu via mijn.host) for a FAILED CONTACT VERIFICATION; nameservers sat on VERIFY1-3.REGISTRAR.EU (parking, 410). The owner re-verified the contact (the first links said 'invalid or already used': mail scanners had consumed them; a fresh mail opened in a private window worked) and set the nameservers to ns1-3.mijn.host. DNS A records point to 149.245.246.67. The VPS never failed. Then: DB backup (/var/backups/pocketbarrel/pb-20261202-055350-predeploy.sqlite), `DEPLOY_SERVER=1 tools/deploy.sh eee6b12` (server release 20261202-055346, SAVE 53 on both), site 200, www 301, /api/health 200 saveVersion 53. NOTE: watch the domain's contact-verification mail in future registrar changes.

## AUTO DEPLOY (prepared 3 Dec, owner said yes; NOT active until the PC steps are done)
Workflow `.github/workflows/deploy-pocketbarrel.yml`: every push to main runs `npm run check`, then `tools/deploy.sh` (client, published atomically by tools/ops/publish-client.sh; the server too, after a DB backup, when the SAVE_VERSION differs or server/, shared/, tools/ops or the package files changed since the LIVE server's build, U2 14 Dec, NOTES U1 + U2; manual run: Actions > Deploy to pocketbarrel.com > Run workflow, server auto/yes/no). Without the secrets it skips and stays green. The key never enters a cloud session or the repo.
PC steps (once, about 5 minutes):
1. New key, only for deploys: `ssh-keygen -t ed25519 -N "" -C pb-deploy -f ~/.ssh/pb_deploy`
2. Allow it on the VPS: `ssh-copy-id -i ~/.ssh/pb_deploy.pub root@<ip>` (or append the .pub line to /root/.ssh/authorized_keys)
3. Pin the server key: `ssh-keyscan <ip> > pb_known_hosts`
4. GitHub repo > Settings > Secrets and variables > Actions > New repository secret, three times:
   `POCKETBARREL_HOST` = the IP; `POCKETBARREL_SSH_KEY` = the whole content of ~/.ssh/pb_deploy (private file, incl. BEGIN/END lines); `POCKETBARREL_KNOWN_HOSTS` = the content of pb_known_hosts.
   (Or with gh on the PC: `gh secret set POCKETBARREL_HOST -b <ip>`, `gh secret set POCKETBARREL_SSH_KEY < ~/.ssh/pb_deploy`, `gh secret set POCKETBARREL_KNOWN_HOSTS < pb_known_hosts`.)
5. Test: Actions > Deploy to pocketbarrel.com > Run workflow (server: auto). Green + "pocketbarrel.com 200" + health = done. Then remove the PINNED line in CLAUDE.md, STATUS.md and WORKERS-RESUME.md.
To stop it: delete the secret POCKETBARREL_SSH_KEY (and the key line on the VPS).

## PREVIEW LINKS (P2, 3 Dec)
Workflow `.github/workflows/preview-pocketbarrel.yml`: every push to `cloud/**` or `ccr-**` (and Actions > Preview build > Run workflow) builds the client and uploads `client/dist` to `/var/www/html/preview/<branch-name>/` on the VPS (name = branch with every char outside letters, digits, `.`, `_`, `-` turned into `-`, max 60). Open `https://pocketbarrel.com/preview/<name>/` on the phone (the job log prints the link). It uses the SAME three secrets as AUTO DEPLOY and is inert and green without them. It only writes under `/preview/`, never the live root or the server, and keeps the 5 newest preview folders (older ones are deleted). Nginx needs nothing new if it serves /var/www/html as static files (it does for the live game).
Saves: a page under `/preview/` prefixes every localStorage key with `preview:<name>:` (client/src/api/previewStorage.ts, installed first in both entries), so it never reads or writes the live save and previews do not share saves. Menu > Settings shows a `PREVIEW build: <name>` row (no HUD button). Cloud login in a preview talks to the live server only if the build has the cloud flag (off by default).

## SCREENSHOT TEST (P4, 3 Dec)
`npm run visual` (needs `npm run build` first): five screens at 412x915 (tavern first view, open bag, realm spawn, open menu, castle square ?square=1) with a seeded Math.random, a fixed clock (steps once a minute), animations off, software GL, one fresh browser per screen (re-run on a browser crash). A pixel counts at pixelmatch threshold 0.15; a screen fails above 1% differing pixels (a normal run shows under 0.5%). Baselines are committed in `e2e/visual/baselines/`; `npm run visual:update` rewrites them (after an intended look change; look at the PNGs before committing). CI job `visual` in ci.yml runs it on every push and PR and uploads `e2e/visual/diffs/` (actual + diff images) as artifact `visual-diffs` on failure. If CI differs from the baselines only by fonts or GPU, copy the `*.actual.png` from the artifact over the baselines.

## PWA (A1, 4 Dec): what a deploy needs
The client build now has three kinds of files at the dist root besides index.html: `sw.js` (the service worker), `manifest.webmanifest` and `icons/` (docs/NOTES.md PWA). tools/deploy.sh and the workflows already upload the whole `client/dist`, so nothing changes in the upload. What the web server must do:
- `sw.js`, `manifest.webmanifest` and `index.html`: `Cache-Control: no-cache` (the browser asks the server every time; a cached old sw.js would hide updates for up to a day). `assets/` may stay cached long (hashed names).
- `sw.js` must be served from the game's own folder (it is: dist root) with a JavaScript content type; `manifest.webmanifest` as `application/manifest+json` (nginx: add it to mime.types or a `types` block if it shows as octet-stream).
- nginx on the VPS (site for pocketbarrel.com, inside `server {}`; OWNER / PC, once), then `nginx -t && systemctl reload nginx`:
```
location = /sw.js { add_header Cache-Control "no-cache"; }
location = /manifest.webmanifest { add_header Cache-Control "no-cache"; default_type application/manifest+json; }
location = /index.html { add_header Cache-Control "no-cache"; }
location ~ ^/preview/[^/]+/(sw\.js|manifest\.webmanifest|index\.html)$ { add_header Cache-Control "no-cache"; }
```
- GitHub Pages (https://bithus.github.io/PIXEL-HOTEL/) sends `Cache-Control: max-age=600` for everything and cannot be configured: fine, browsers still re-check a service worker script at least once a day and the page registers with updateViaCache 'none'; an update can show up to 10 minutes late there.
- Keep old `assets/` files for a while after a deploy (deploy.sh deletes only files older than 7 days): a game still running the old version loads them from its cache, but a first-time visitor mid-deploy may not have them yet.
- Check after a deploy: `curl -sI https://pocketbarrel.com/sw.js | grep -i -E "cache-control|content-type"` (no-cache, javascript) and the same for `/manifest.webmanifest`; then on a device that had the game open: the 'New version' chip shows after the next visit or within 30 minutes of coming back to the tab.
- Roll back: deploy the older ref; its sw.js has its own build id, so devices get the 'New version' chip for it. To switch the app shell off completely, deploy a build whose sw.js unregisters itself (not prepared; ask a coder).

## PLAY STORE (A2, prepared 4 Dec; NOT run, no account yet): release checklist
Plan, sources and drafts: docs/PLAN-PLAY-STORE.md (owner TODO at its top). The app is a Trusted Web Activity of https://pocketbarrel.com built with Bubblewrap on the PC in a folder OUTSIDE the repo. The keystore and its passwords never enter the repo, a cloud session or GitHub secrets.
ONCE, before the first upload:
- [ ] Package name decided (proposal `com.pocketbarrel.app`; permanent) and the same in `client/public/.well-known/assetlinks.json`.
- [ ] Play Console personal account paid and verified (ID, address, phone, e-mail, Android device via the Play Console app).
- [ ] `privacy.html`: every `[OWNER: ...]` field filled, deployed, https://pocketbarrel.com/privacy.html answers 200.
- [ ] nginx serves the asset links file (inside the pocketbarrel.com `server {}`, then `nginx -t && systemctl reload nginx`):
```
location = /.well-known/assetlinks.json { default_type application/json; add_header Cache-Control "no-cache"; }
```
- [ ] A1 leftovers done: real phone install seen, nginx no-cache for sw.js + manifest (PWA above), service worker switched on (PWA_WORKER_ON).
- [ ] In the game: the Privacy row (Settings > App) and the Delete account path are BUILT (4 Dec, PLAN-PLAY-STORE OPEN 2, 5). Before the cloud save goes on in the live build: deploy the SERVER first (`DEPLOY_SERVER=1 tools/deploy.sh <ref>`, see DELETE MY ACCOUNT under section 8), then check on a phone with a throwaway account: Menu > Settings > Account > Delete account deletes it, the game on the device stays, login with the old name answers 'Wrong name or password'.
- [ ] `bubblewrap init --manifest=https://pocketbarrel.com/manifest.webmanifest`, twa-manifest.json matches the table in PLAN-PLAY-STORE 2; keystore + passwords backed up in two places.
- [ ] `app/build.gradle` targetSdkVersion is 36 or higher.
EVERY SHELL RELEASE (icon, name, colours, API level, Bubblewrap update; NOT needed for a normal site deploy):
- [ ] appVersionCode raised by 1, `bubblewrap update`, `bubblewrap build`.
- [ ] Both SHA-256 fingerprints (Play app signing key from Play Console > Release > Setup > App integrity; upload key from `keytool -printcert -jarfile app-release-signed.apk`) are in assetlinks.json on main and deployed: `curl -si https://pocketbarrel.com/.well-known/assetlinks.json | head -n 12` shows 200, application/json, no `PLACEHOLDER`.
- [ ] Installed on a real phone (`bubblewrap install`, later from the test track): opens WITHOUT an address bar, the existing Chrome save is there, both orientations, back button leaves the game only from the top level, offline start works.
- [ ] Upload the .aab to Internal testing first, then promote to the Closed test.
CONSOLE FORMS (App content), redo when the game changes what it stores or shows:
- [ ] Privacy policy URL; Ads = no; App access; Data safety (CASE A while the cloud save is off, CASE B before it goes on); Content rating questionnaire (alcohol = yes, mild fantasy violence); Target audience 13-15, 16-17, 18+; store listing EN + NL, icon 512, feature graphic 1024 x 500, 3 to 8 phone screenshots 1080 x 1920.
GOING PUBLIC (new personal account): closed test with at least 12 testers opted in for 14 days in a row, then apply for production access in the Console.
EVERY SITE DEPLOY once the app exists: the asset links curl above still answers 200 with the real fingerprints (a deploy from an old ref would put the placeholder back and the app would show an address bar).

COMPRESSION + CACHE (10 Dec, owner OK): /etc/nginx/conf.d/pb-gzip.conf sets gzip_types for js/css/json/svg/manifest ("gzip on" is in nginx.conf); the live site file is /etc/nginx/sites-enabled/default (a REAL file, not a link: sites-available/default is unused) and has `location /assets/` with Cache-Control immutable, 1 year. Backup: /root/bak-20261210-gzip/default.enabled. Check: curl -sD - -o /dev/null -H "Accept-Encoding: gzip" on an /assets/*.js shows Content-Encoding: gzip.

### Save revisions and rollback (schema 11)

Back up the database before migrating. The only schema change from production schema 10 is a nullable saves.save_id column. Do not use a database from the discarded experimental schema 11 or 12 for deployment.

GET /api/save/meta still advertises base support. New clients send both base and the last shared proof on PUT /api/save. The new server compares the proof in the write transaction. Clients without a proof retain the previous timestamp and version checks, including equal timestamps. They can overwrite another device's changes under those rules.

The previous server can run on the migrated database. It checks base and advances revision even when it leaves save_id untouched. After re-upgrade the revision invalidates stale proofs. A save created during rollback receives its ID on first access. A health check alone does not test saving. Run tools/check-cloud-rollback.mjs with node --import tsx from a checkout containing 0f2f365aa.

After a database restore every updated device asks once which game to keep. A page still open on an older client does not: when another device uploaded a save with an earlier time after the restore, that page can replace it without asking (found 29 Dec in a random two-device test; the live release does the same). The replaced save stays in save_backups. So do not restore right after a release while old pages are still open, unless there is no other way.

New clients keep the guest key when signing into a named account. Older clients may still delete the guest on login.
