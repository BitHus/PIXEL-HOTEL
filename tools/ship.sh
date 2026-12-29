#!/usr/bin/env bash
# Ship the current HEAD: check green -> server DB backup -> push main -> deploy (server first when SAVE changed) -> health.
# Usage: POCKETBARREL_HOST=149.245.246.67 tools/ship.sh [--server]   (run only when the owner said go)
set -euo pipefail
: "${POCKETBARREL_HOST:?set POCKETBARREL_HOST}"
KEY="${POCKETBARREL_KEY:-$HOME/.ssh/id_ed25519}"
REF=$(git rev-parse --short HEAD)
npm run check
if [ "${1:-}" = "--server" ]; then
  ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST" 'systemctl start pocketbarrel-backup.service && sleep 3 && ls -t /var/backups/pocketbarrel | head -1'
fi
git push origin HEAD:main
if [ "${1:-}" = "--server" ]; then DEPLOY_SERVER=1 bash tools/deploy.sh "$REF"; else bash tools/deploy.sh "$REF"; fi
curl -fsS -m 10 -o /dev/null -w "site %{http_code}\n" https://pocketbarrel.com/
curl -fsS -m 10 https://server.pocketbarrel.com/api/health | head -c 250; echo
