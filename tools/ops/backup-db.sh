#!/usr/bin/env bash
# Daily sqlite backup with rotation. Run by pocketbarrel-backup.timer as the pocketbarrel user.
# Env (all optional): PB_DB, PB_BACKUP_DIR, PB_BACKUP_KEEP (days kept; the newest 7 always stay), PB_BACKUP_MIN_FREE_MB (left free on the
# disk, 200), PB_BACKUP_REMOTE (off-box target, e.g. "user@host:/backups/pb/" for rsync; EMPTY = local only; set it in /etc/pocketbarrel.env).
# ROW CHECK: when accounts or saves collapsed since the last good backup, the copy is kept apart as pb-suspect-*, no good backup is
# removed and the run FAILS. After a drop that was meant: PB_BACKUP_ACCEPT_DROP=1 for one run (docs/OPS.md 7).
# .last-good in PB_BACKUP_DIR = the counts of the last good backup; its age is what /api/health calls the age of the backup.
set -euo pipefail
. "$(dirname "$0")/db-lib.sh"
DB="${PB_DB:-/var/lib/pocketbarrel/pb.sqlite}"
DIR="${PB_BACKUP_DIR:-/var/backups/pocketbarrel}"
KEEP="${PB_BACKUP_KEEP:-14}"
MIN_FREE_MB="${PB_BACKUP_MIN_FREE_MB:-200}"
REMOTE="${PB_BACKUP_REMOTE:-}"
GOOD="$DIR/.last-good"
umask 077
fail() { echo "backup FAILED: $*" >&2; exit 1; }

[ -s "$DB" ] || fail "database missing or empty: $DB"
[ ! -e "$DB.swapping" ] || fail "a restore was cut off (docs/OPS.md 7): $(cat "$DB.swapping")"
mkdir -p "$DIR"
one_at_a_time "$(dirname "$DB")"
# Half copies of a run that broke off (the trap does the same after a normal failure). Nothing else is ever called .tmp-pb-*.
clean() { rm -f "${DIR:?}"/.tmp-pb-*; }
clean
trap clean EXIT
STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP="$DIR/.tmp-pb-$STAMP.sqlite"
good_files() { ls -1 "$DIR" | grep -E '^pb-[0-9].*\.sqlite\.gz$' || true; }

# Good backups older than KEEP days go, but never one of the newest 7 (weeks of failed runs must not eat them all).
prune() {
  good_files | sort -r | tail -n +8 | while IFS= read -r f; do find "$DIR/$f" -mtime +"$KEEP" -delete; done
}
# The plain copy and its gzip stand on the disk together for a moment. Too little room = stop: no good backup goes before a new one is proven.
NEED_KB=$((2 * ($(size_kb "$DB") + $(size_kb "$DB-wal")) + MIN_FREE_MB * 1024))
FREE_KB="$(free_kb "$DIR")"
[ "$FREE_KB" -ge "$NEED_KB" ] || fail "disk too full: $((FREE_KB / 1024)) MB free, $((NEED_KB / 1024)) MB needed; nothing written"

# What the last good backup held. No note, or one that cannot be read: count the newest backup that is still whole.
two_numbers() { [[ "$1" =~ ^[0-9]+\ [0-9]+$ ]]; }
BEFORE="$(head -n 1 "$GOOD" 2>/dev/null || true)"
if ! two_numbers "$BEFORE"; then
  BEFORE=""
  while IFS= read -r f; do
    if gunzip -c "$DIR/$f" > "$TMP" 2>/dev/null && [ "$(db_problem "$TMP")" = ok ]; then BEFORE="$(db_counts "$TMP")"; fi
    clean
    if two_numbers "$BEFORE"; then break; fi
    BEFORE=""
  done < <(good_files | sort -r)
fi
# Nothing to compare with is only fine for the very first backup, of a database with players in it.
FIRST=0
if [ -z "$BEFORE" ] && [ ! -e "$GOOD" ] && [ -z "$(ls -1 "$DIR" | grep -E '^pb-' || true)" ]; then FIRST=1; fi

# .backup is safe while the server writes (WAL), unlike cp.
sqlite3 "$DB" ".backup '$TMP'"
P="$(db_problem "$TMP")"
[ "$P" = ok ] || fail "the copy is not good: $P"
NOW="$(db_counts "$TMP")"
two_numbers "$NOW" || fail "could not count the accounts"
gzip -c "$TMP" > "$TMP.gz"
gzip -t "$TMP.gz"

WRONG=""
if [ -n "$BEFORE" ]; then
  if collapsed "${BEFORE% *}" "${NOW% *}" || collapsed "${BEFORE#* }" "${NOW#* }"; then WRONG="accounts and saves collapsed: '$BEFORE' in the last good backup, '$NOW' now"; fi
elif [ "$FIRST" != 1 ] || [ "${NOW% *}" = 0 ]; then
  WRONG="no earlier backup can be read to compare with; accounts and saves now: '$NOW'"
fi
if [ -n "$WRONG" ] && [ "${PB_BACKUP_ACCEPT_DROP:-0}" != 1 ]; then
  mv "$TMP.gz" "$DIR/pb-suspect-$STAMP.sqlite.gz"
  # Only the newest 3 suspect copies stay.
  { ls -1 "$DIR" | grep -E '^pb-suspect-' || true; } | sort -r | tail -n +4 | while IFS= read -r f; do rm -f "${DIR:?}/${f:?}"; done
  fail "$WRONG. Kept apart as pb-suspect-$STAMP.sqlite.gz; no good backup was removed. See docs/OPS.md 7"
fi

OUT="$DIR/pb-$STAMP.sqlite.gz"
mv "$TMP.gz" "$OUT"
sync
printf '%s\n' "$NOW" > "$DIR/.tmp-pb-good"
mv "$DIR/.tmp-pb-good" "$GOOD"
clean
prune
# After a good backup old suspect copies go too (a deleted account must not live on in them).
find "$DIR" -maxdepth 1 -name 'pb-suspect-*.sqlite.gz' -mtime +"$KEEP" -delete
if [ -n "$REMOTE" ]; then rsync -a --exclude='.*' "$DIR/" "$REMOTE" || fail "the local backup is good ($OUT), the copy to the other machine is not"; fi
echo "backup ok: $OUT (accounts and saves: $NOW)"
