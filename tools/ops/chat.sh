#!/usr/bin/env bash
# Public chat on the live server (docs/OPS.md OPEN PUBLIC USE). The off switch is instant.
# Usage, from the repo root: bash tools/ops/chat.sh on|off
set -euo pipefail
case "${1:-}" in on|off) ;; *) echo "usage: bash tools/ops/chat.sh on|off"; exit 2 ;; esac
H="root@${POCKETBARREL_HOST:-149.245.246.67}"
ssh -o BatchMode=yes "$H" "bash -s -- $1" <<'EOF'
set -euo pipefail
cd /opt/pocketbarrel/current
sudo -u pocketbarrel bash -c 'set -a; . /etc/pocketbarrel.env; set +a; node --import tsx server/src/adminCli.ts flag PB_CHAT "$1"' _ "$1"
sleep 2
curl -fsS http://127.0.0.1:8080/api/health; echo
EOF
