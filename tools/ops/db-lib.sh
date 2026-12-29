#!/usr/bin/env bash
# Shared by backup-db.sh and restore-db.sh (sourced, never run): is a database file whole, how much is in it, is there room on the disk.

# Prints ok, or the first problem. sqlite3 makes an empty file of a missing one and calls it ok: so the tables are looked for too.
db_problem() {
  local r
  [ -s "$1" ] || { echo "missing or empty"; return; }
  r="$(sqlite3 "$1" 'PRAGMA integrity_check;' 2>&1 | head -n 1)" || true
  [ "$r" = ok ] || { echo "integrity check: ${r:-no answer}"; return; }
  r="$(sqlite3 "$1" "SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN ('accounts','saves','sessions','schema_version');" 2>&1)" || true
  [ "$r" = 4 ] || { echo "not a PocketBarrel database (tables missing)"; return; }
  echo ok
}

# "<named accounts> <their cloud saves>". Guests do not count: their cleanup may remove many at once.
db_counts() {
  local named="1"
  if [ "$(sqlite3 "$1" "SELECT count(*) FROM pragma_table_info('accounts') WHERE name='is_guest';")" = 1 ]; then named="is_guest = 0"; fi
  sqlite3 -separator ' ' "$1" "SELECT (SELECT count(*) FROM accounts WHERE $named), (SELECT count(*) FROM saves WHERE account_id IN (SELECT id FROM accounts WHERE $named));"
}

# collapsed <before> <now>: true when nothing is left, or when more than 20% and at least 3 are gone.
collapsed() {
  [ "$1" -gt 0 ] || return 1
  [ "$2" -gt 0 ] || return 0
  [ $(($1 - $2)) -ge 3 ] && [ $(($2 * 100)) -lt $(($1 * 80)) ]
}

# One backup, restore or switch of the server (tools/deploy.sh takes the same lock) at a time, for as long as the script runs: a lock on the folder of the database (no lock file to be left behind).
one_at_a_time() {
  exec 9<"$1"
  flock -w "${PB_LOCK_WAIT:-300}" 9 || { echo "another backup or restore is running: nothing done" >&2; exit 1; }
}

free_kb() { df -k --output=avail "$1" | tail -n 1 | tr -d ' '; }
size_kb() { if [ -f "$1" ]; then echo $(($(stat -c %s "$1") / 1024 + 1)); else echo 0; fi; }
