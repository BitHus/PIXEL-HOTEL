#!/usr/bin/env bash
# Check a backup, or put it back. Run on the VPS as root: bash /opt/pocketbarrel/current/tools/ops/restore-db.sh <backup.sqlite.gz> [--swap] [--accept-drop]
# WITHOUT --swap (the monthly rehearsal): unpacks next to the live database, checks it, shows the counts, cleans up. The live one is only read.
# WITH --swap: the same checks first, then stop the server, put the checked copy in place with ONE rename (there is always a whole database at
# the live path, also after a power cut), start, ask /api/health. When the server does not answer the old database goes back the same way.
# NOTHING IS EVER DELETED: the old database stays in before-restore-<time>/, a restored one that did not work in restore-failed-<time>/.
# Refuses a backup with far fewer accounts or saves than the live database; --accept-drop when that is what you want.
# A live database that cannot be counted (missing, broken) also needs --accept-drop: then nobody can say what the swap would lose.
set -euo pipefail
. "$(dirname "$0")/db-lib.sh"
SRC="${1:?usage: restore-db.sh <backup.sqlite.gz> [--swap] [--accept-drop]}"; shift
SWAP=0; ACCEPT=0
for a in "$@"; do
  case "$a" in --swap) SWAP=1 ;; --accept-drop) ACCEPT=1 ;; *) echo "unknown option $a" >&2; exit 2 ;; esac
done
ENV_FILE="${PB_ENV_FILE:-/etc/pocketbarrel.env}"
if [ -r "$ENV_FILE" ]; then set -a; . <(tr -d '\r' < "$ENV_FILE"); set +a; fi
DB="${PB_DB:-/var/lib/pocketbarrel/pb.sqlite}"
MIN_FREE_MB="${PB_BACKUP_MIN_FREE_MB:-200}"
HEALTH="http://127.0.0.1:${PB_PORT:-8080}/api/health"
OWNER="${PB_DB_OWNER:-pocketbarrel:pocketbarrel}"
UNIT=pocketbarrel-server
umask 077
fail() { echo "restore FAILED: $*" >&2; exit 1; }

[ -s "$SRC" ] || fail "no such backup: $SRC"
DBDIR="$(dirname "$DB")"
[ -d "$DBDIR" ] || fail "no folder $DBDIR"
[ ! "$SRC" -ef "$DB" ] || fail "that is the live database itself"
one_at_a_time "$DBDIR"
WORK="$(mktemp -d "$DBDIR/.restore.XXXXXX")" # the same disk as the database: the swap is a rename
trap 'rm -rf "${WORK:?}"' EXIT # only our own unpacked copy is ever in there
trap 'exit 130' INT TERM HUP

healthy() {
  local _
  for _ in $(seq 1 "${PB_HEALTH_TRIES:-20}"); do
    sleep 1
    if curl -fsS -m 5 "$HEALTH" >/dev/null 2>&1; then return 0; fi
  done
  return 1
}
# Really stopped: also "deactivating" or no answer at all is a no.
stopped() {
  systemctl stop "$UNIT" || true
  case "$(systemctl is-active "$UNIT" || true)" in inactive | failed) return 0 ;; esac
  return 1
}
# put_in <new file> <folder>: the live database gets a second name in <folder>, then <new file> is renamed over it. Only with the server
# stopped. A -wal of the old one may never meet the new file: a whole database takes it in first, a broken one keeps it in <folder>. A -wal
# beside <new file> (the way back to a broken one) comes along. Moving a file and its -wal is two steps: MARK stands on the disk meanwhile and
# the server refuses to start while it is there (server/src/db.ts), so a power cut in between never opens half a database.
MARK="$DB.swapping"
put_in() {
  mkdir "$2" || return 1
  if [ -s "$DB" ]; then
    sqlite3 "$DB" 'PRAGMA wal_checkpoint(TRUNCATE);' >/dev/null 2>&1 || true
    if [ -s "$DB-wal" ] && [ "$(db_problem "$DB")" = ok ]; then echo "the -wal of the live database does not go in" >&2; return 1; fi
  fi
  if [ -s "$DB-wal" ] || [ -s "$1-wal" ]; then [ -e "$MARK" ] || echo "$2" > "$MARK" || return 1; fi
  if [ -e "$DB" ]; then ln "$DB" "$2/pb.sqlite" || return 1; fi
  if [ -s "$DB-wal" ]; then ln "$DB-wal" "$2/pb.sqlite-wal" || return 1; fi
  sync || return 1
  rm -f "${DB:?}-wal" "${DB:?}-shm" || return 1
  mv -f "$1" "$DB" || return 1
  if [ -s "$1-wal" ]; then mv "$1-wal" "$DB-wal" || return 1; fi
  sync
  unmark
}
unmark() { if [ -e "$MARK" ]; then rm -f "${MARK:?}"; sync; fi; }

# 1. Unpack beside the live one, only when it fits.
case "$SRC" in
  *.gz) gzip -t "$SRC" || fail "the archive is damaged"; BYTES="$(gunzip -c "$SRC" | wc -c)" ;;
  *) BYTES=$((($(size_kb "$SRC") + $(size_kb "$SRC-wal")) * 1024)) ;;
esac
FREE_KB="$(free_kb "$DBDIR")"
[ "$FREE_KB" -ge $((BYTES / 1024 + MIN_FREE_MB * 1024)) ] || fail "disk too full: $((FREE_KB / 1024)) MB free, $((BYTES / 1048576 + MIN_FREE_MB)) MB needed"
NEW="$WORK/pb.sqlite"
case "$SRC" in *.gz) gunzip -c "$SRC" > "$NEW" ;; *)
  # A plain sqlite file may have its newest saves in the -wal beside it: that comes along and goes in at the first look below.
  cp "$SRC" "$NEW"
  if [ -s "$SRC-wal" ]; then cp "$SRC-wal" "$NEW-wal"; fi ;;
esac

# 2. Check it.
newest() { sqlite3 "$1" "SELECT coalesce(datetime(max(saved_at)/1000,'unixepoch'),'none') FROM saves;"; }
P="$(db_problem "$NEW")"
[ "$P" = ok ] || fail "the backup is not good: $P"
C_NEW="$(db_counts "$NEW")"
[[ "$C_NEW" =~ ^[0-9]+\ [0-9]+$ ]] || fail "could not count the accounts in the backup"
[ "${C_NEW% *}" -gt 0 ] || [ "$ACCEPT" = 1 ] || fail "the backup holds no account"
echo "backup: ${C_NEW% *} accounts, ${C_NEW#* } saves, newest save $(newest "$NEW") UTC, schema $(sqlite3 "$NEW" 'SELECT v FROM schema_version;')"
P="$(db_problem "$DB")"
if [ -e "$MARK" ]; then P="a swap was cut off; the whole old database is in $(cat "$MARK")"; fi
# After a cut-off swap the live path may hold half a database: never start on it and never go back to it.
HALF=0
if [ -e "$MARK" ]; then HALF=1; fi
C_OLD=""
if [ "$P" = ok ]; then C_OLD="$(db_counts "$DB")"; fi
if [[ "$C_OLD" =~ ^[0-9]+\ [0-9]+$ ]]; then
  echo "live:   ${C_OLD% *} accounts, ${C_OLD#* } saves, newest save $(newest "$DB") UTC"
  if [ "$ACCEPT" != 1 ] && { collapsed "${C_OLD% *}" "${C_NEW% *}" || collapsed "${C_OLD#* }" "${C_NEW#* }"; }; then
    fail "the backup holds far fewer accounts or saves than the live database (--accept-drop when that is meant)"
  fi
else
  echo "live:   cannot be counted ($P)"
  [ "$SWAP" != 1 ] || [ "$ACCEPT" = 1 ] || fail "nobody can say what is lost: compare the counts above with ${PB_BACKUP_DIR:-/var/backups/pocketbarrel}/.last-good, then --accept-drop"
fi
[ ! -s "$NEW-wal" ] || fail "the checked copy still has an open -wal"
if [ "$SWAP" != 1 ]; then echo "the backup is good; nothing was changed (--swap puts it in place)"; exit 0; fi

# 3. Swap.
chown "$OWNER" "$NEW"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
KEPT="$DBDIR/before-restore-$STAMP"
# From here to the end nothing may stop halfway: no Ctrl-C, no lost ssh line, no exit on a message that could not be printed.
trap '' INT TERM HUP PIPE
set +e
if ! stopped; then fail "the server does not stop; no database was touched"; fi
if ! put_in "$NEW" "$KEPT"; then
  [ "$HALF" = 0 ] || fail "the swap did not go through; the server is left stopped, $MARK still says where the whole old database is"
  # The rename is the last step: the live path still has the old database. Its -wal goes back when it was already taken away.
  if [ -e "$KEPT/pb.sqlite-wal" ] && [ ! -e "$DB-wal" ]; then ln "$KEPT/pb.sqlite-wal" "$DB-wal" || fail "the server is left stopped; the whole old database is in $KEPT"; fi
  sync
  if [ ! -s "$DB" ]; then
    # There was no database before: a started server (also after a reboot) would make an empty one for everybody. The mark keeps it from starting.
    echo "nowhere: there was none before the restore of $STAMP" > "$MARK"
    sync
    fail "the swap did not go through and there is no database: the server is left stopped. Restore again with --swap --accept-drop"
  fi
  unmark
  systemctl start "$UNIT" || true
  fail "the swap did not go through; the old database is still in place (also in $KEPT)"
fi
systemctl start "$UNIT" || true
if healthy; then
  echo "restored $SRC"
  echo "the database from before is kept in $KEPT (root only): remove it by hand when all is well"
  exit 0
fi

# 4. Way back. Players may have saved on the restored database in the meantime: it is kept too.
echo "the server does not answer on the restored database: putting the old one back" >&2
BAD="$DBDIR/restore-failed-$STAMP"
[ "$HALF" = 0 ] || fail "the old database was cut in half, so the restored one stays in place: journalctl -u $UNIT"
[ -s "$KEPT/pb.sqlite" ] || fail "there was no database before; the restored one stays in place: journalctl -u $UNIT"
if ! stopped; then fail "the server does not stop: nothing moved. Restored database: $DB, the old one: $KEPT"; fi
put_in "$KEPT/pb.sqlite" "$BAD" || fail "the way back did not go through; the server is left stopped. The old database: $KEPT, the restored one: $BAD"
rmdir "$KEPT" || true
systemctl start "$UNIT" || true
if healthy; then echo "the server runs on the old database again" >&2; else echo "THE SERVER DOES NOT ANSWER: journalctl -u $UNIT" >&2; fi
fail "the restored database, with anything saved on it, is kept in $BAD"
