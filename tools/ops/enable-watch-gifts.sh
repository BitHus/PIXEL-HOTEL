#!/usr/bin/env bash
# One-off (8 Dec, docs/OPS.md OPEN PUBLIC USE): the new nginx socket limits + PB_WATCH and PB_GIFTS on the VPS. Chat stays off.
# Usage, from the repo root, AFTER the server deploy: bash tools/ops/enable-watch-gifts.sh
# Keeps copies of the old files in /root/bak-20261208 and puts them back when nginx rejects the new ones.
set -euo pipefail
H="root@${POCKETBARREL_HOST:-149.245.246.67}"
SRC=tools/ops/nginx-server.pocketbarrel.com.conf
run() { ssh -o BatchMode=yes "$H" "$@"; }

run 'mkdir -p /root/bak-20261208 && cp -n /etc/nginx/conf.d/pb-limits.conf /etc/nginx/sites-available/server.pocketbarrel.com /etc/pocketbarrel.env /root/bak-20261208/'
grep -E '^(limit_req_zone|limit_conn_zone|map )' "$SRC" | tr -d '\r' | run 'cat > /etc/nginx/conf.d/pb-limits.conf'
grep -vE '^(limit_req_zone|limit_conn_zone|map )' "$SRC" | tr -d '\r' | run 'cat > /etc/nginx/sites-available/server.pocketbarrel.com'
run 'if nginx -t; then systemctl reload nginx; else cp /root/bak-20261208/pb-limits.conf /etc/nginx/conf.d/; cp /root/bak-20261208/server.pocketbarrel.com /etc/nginx/sites-available/; echo "nginx refused the new files: old ones put back"; exit 1; fi'
run 'for f in PB_WATCH PB_GIFTS; do grep -q "^$f=" /etc/pocketbarrel.env || echo "$f=1" >> /etc/pocketbarrel.env; done; systemctl restart pocketbarrel-server; sleep 4; curl -fsS http://127.0.0.1:8080/api/health; echo'
