#!/usr/bin/env bash
# Pulls a checked copy of the live server database (accounts + cloud saves) to a Desktop folder: the copy that survives losing the VPS.
# The server makes it (tools/ops/backup-db.sh: whole? did the number of accounts collapse?); when that fails nothing here changes.
# Usage: bash tools/backup-to-desktop.sh   (needs the ssh key for root@149.245.246.67)
set -euo pipefail
HOST="${POCKETBARREL_HOST:-149.245.246.67}"
DEST="${PB_DESKTOP_BACKUP:-/c/Users/ajren/Desktop/PocketBarrel-server-backups}"
mkdir -p "$DEST"
SRC="$(ssh -o BatchMode=yes "root@$HOST" bash -s <<'REMOTE' | tr -d '\r'
set -e
systemctl start pocketbarrel-backup >&2
test -r /etc/pocketbarrel.env
set -a
. <(tr -d '\r' < /etc/pocketbarrel.env)
set +a
ls -1 "${PB_BACKUP_DIR:-/var/backups/pocketbarrel}"/pb-[0-9]*.sqlite.gz | sort | tail -n 1
REMOTE
)"
[ -n "$SRC" ] || { echo "no backup found on the server" >&2; exit 1; }
OUT="$DEST/$(basename "$SRC")"
PART="$DEST/.part-$(basename "$SRC")"
trap 'rm -f "${PART:?}"' EXIT
scp -q "root@$HOST:$SRC" "$PART"
gzip -t "$PART"
mv "$PART" "$OUT"
ls -1 "$DEST" | grep -E '^pb-[0-9].*\.sqlite\.gz$' | sort -r | tail -n +31 | while IFS= read -r f; do rm -f "${DEST:?}/${f:?}"; done # keep the newest 30
echo "saved $OUT"
