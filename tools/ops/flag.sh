#!/usr/bin/env bash
# Switch one server flag on or off on the live server (docs/OPS.md). Off is instant.
# Usage, from the repo root: bash tools/ops/flag.sh PB_CHAT on|off
set -euo pipefail
F="${1:?usage: bash tools/ops/flag.sh PB_NAME on|off}"; V="${2:?on or off}"
[[ "$F" =~ ^PB_[A-Z]+$ ]] || { echo "not a flag name: $F"; exit 2; }
case "$V" in on|off) ;; *) echo 'on or off'; exit 2 ;; esac
ssh -o BatchMode=yes "root@${POCKETBARREL_HOST:-149.245.246.67}" "bash -s -- $F $V" <<'EOF'
set -euo pipefail
cd /opt/pocketbarrel/current
sudo -u pocketbarrel bash -ec 'test -r /etc/pocketbarrel.env; set -a; . <(tr -d "\r" < /etc/pocketbarrel.env); set +a; node --import tsx server/src/adminCli.ts flag "$1" "$2"' _ "$1" "$2"
EOF
