#!/usr/bin/env bash
# Check a backup, or put it back. Run on the VPS as root: bash /opt/pocketbarrel/current/tools/ops/restore-db.sh <backup.sqlite.gz> [--swap] [--accept-drop]
# WITHOUT --swap (the monthly rehearsal): unpacks next to the live database, checks it, shows the counts, cleans up. The live one is only read.
# WITH --swap: the same checks first, then stop the server, move the live database aside (whole, with its -wal; never deleted), move the
# checked copy in, start, ask /api/health. Any failure on the way puts the old database back.
# Refuses a backup with far fewer accounts or saves than the live database; --accept-drop when that is what you want.
set -euo pipefail
. "$(dirname "$0")/db-lib.sh"
SRC="${1:?usage: restore-db.sh <backup.sqlite.gz> [--swap] [--accept-drop]}"; shift
SWAP=0; ACCEPT=0
for a in "$@"; do
  case "$a" in --swap) SWAP=1 ;; --accept-drop) ACCEPT=1 ;; *) echo "unknown option $a" >&2; exit 2 ;; esac
done
ENV_FILE="${PB_ENV_FILE:-/etc/pocketbarrel.env}"
if [ -r "$ENV_FILE" ]; then set -a; . "$ENV_FILE"; set +a; fi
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
WORK="$(mktemp -d "$DBDIR/.restore.XXXXXX")" # the same disk as the database: the swap is a rename
KEPT=""
SWAPPING=0
healthy() {
  local _
  for _ in $(seq 1 "${PB_HEALTH_TRIES:-20}"); do
    sleep 1
    if curl -fsS "$HEALTH" >/dev/null 2>&1; then return 0; fi
  done
  return 1
}
# Anything that fails between the stop and a healthy start: the old database goes back. The restored copy is moved into WORK, not deleted
# in place; WORK (only our own temp folder) goes at the end.
finish() {
  local code=$? x
  trap - EXIT
  set +e
  if [ "$SWAPPING" = 1 ]; then
    [ "$code" != 0 ] || code=1
    echo "putting the old database back" >&2
    systemctl stop "$UNIT"
    if [ -e "$WORK/moved-in" ]; then
      mkdir "$WORK/failed"
      for x in "" -wal -shm; do if [ -e "$DB$x" ]; then mv "$DB$x" "$WORK/failed/"; fi; done
    fi
    for x in "" -wal -shm; do if [ -e "$KEPT/pb.sqlite$x" ]; then mv "$KEPT/pb.sqlite$x" "$DB$x"; fi; done
    rmdir "$KEPT"
    systemctl start "$UNIT"
    if healthy; then echo "the server runs on the old database again" >&2; else echo "THE SERVER DOES NOT ANSWER: journalctl -u $UNIT" >&2; fi
  fi
  rm -rf "${WORK:?}"
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT TERM HUP

# 1. Unpack beside the live one, only when it fits.
case "$SRC" in
  *.gz) gzip -t "$SRC" || fail "the archive is damaged"; BYTES="$(gunzip -c "$SRC" | wc -c)" ;;
  *) BYTES="$(stat -c %s "$SRC")" ;;
esac
FREE_KB="$(free_kb "$DBDIR")"
[ "$FREE_KB" -ge $((BYTES / 1024 + MIN_FREE_MB * 1024)) ] || fail "disk too full: $((FREE_KB / 1024)) MB free, $((BYTES / 1048576 + MIN_FREE_MB)) MB needed"
NEW="$WORK/pb.sqlite"
case "$SRC" in *.gz) gunzip -c "$SRC" > "$NEW" ;; *) cp "$SRC" "$NEW" ;; esac

# 2. Check it.
newest() { sqlite3 "$1" "SELECT coalesce(datetime(max(saved_at)/1000,'unixepoch'),'none') FROM saves;"; }
P="$(db_problem "$NEW")"
[ "$P" = ok ] || fail "the backup is not good: $P"
C_NEW="$(db_counts "$NEW")"
[[ "$C_NEW" =~ ^[0-9]+\ [0-9]+$ ]] || fail "could not count the accounts in the backup"
[ "${C_NEW% *}" -gt 0 ] || [ "$ACCEPT" = 1 ] || fail "the backup holds no account"
echo "backup: ${C_NEW% *} accounts, ${C_NEW#* } saves, newest save $(newest "$NEW") UTC, schema $(sqlite3 "$NEW" 'SELECT v FROM schema_version;')"
if [ -s "$DB" ]; then
  P="$(db_problem "$DB")"
  if [ "$P" = ok ]; then
    C_OLD="$(db_counts "$DB")"
    echo "live:   ${C_OLD% *} accounts, ${C_OLD#* } saves, newest save $(newest "$DB") UTC"
    if [ "$ACCEPT" != 1 ] && { collapsed "${C_OLD% *}" "${C_NEW% *}" || collapsed "${C_OLD#* }" "${C_NEW#* }"; }; then
      fail "the backup holds far fewer accounts or saves than the live database (--accept-drop when that is meant)"
    fi
  else
    echo "live:   $P"
  fi
fi
[ ! -s "$NEW-wal" ] || fail "the checked copy still has an open -wal"
if [ "$SWAP" != 1 ]; then echo "the backup is good; nothing was changed (--swap puts it in place)"; exit 0; fi

# 3. Swap: only renames on one disk, the old database is never copied or deleted.
chown "$OWNER" "$NEW"
KEPT="$DBDIR/before-restore-$(date -u +%Y%m%d-%H%M%S)"
mkdir "$KEPT"
SWAPPING=1
systemctl stop "$UNIT"
if systemctl is-active --quiet "$UNIT"; then fail "the server does not stop"; fi
for x in "" -wal -shm; do if [ -e "$DB$x" ]; then mv "$DB$x" "$KEPT/pb.sqlite$x"; fi; done
touch "$WORK/moved-in"
mv "$NEW" "$DB"
systemctl start "$UNIT"
healthy || fail "the server does not answer on the restored database"
SWAPPING=0
echo "restored $SRC"
echo "the database from before is kept in $KEPT (root only): remove it by hand when all is well"
