#!/usr/bin/env bash
# Database backup, then server + client deploy of a ref, then switch on the named server flags and show the health line.
# Usage, from the repo root: bash tools/ops/ship.sh <ref> [PB_FLAG ...]
set -euo pipefail
REF="${1:?usage: bash tools/ops/ship.sh <ref> [PB_FLAG ...]}"; shift
export POCKETBARREL_HOST="${POCKETBARREL_HOST:-149.245.246.67}"
H="root@$POCKETBARREL_HOST"
ssh -o BatchMode=yes "$H" 'systemctl start pocketbarrel-backup'
echo 'database backup made'
DEPLOY_SERVER=1 bash tools/deploy.sh "$REF"
for f in "$@"; do bash tools/ops/flag.sh "$f" on; done
curl -fsS -m 10 -o /dev/null -w 'site %{http_code}\n' https://pocketbarrel.com/
curl -fsS -m 10 https://server.pocketbarrel.com/api/health; echo
