#!/usr/bin/env bash
# Deploy the built client to the VPS. Usage: POCKETBARREL_HOST=<ip> tools/deploy.sh [git-ref]
# Builds the ref (default HEAD) in a clean temp worktree and uploads client/dist to /var/www/html.
# Host and key come from the environment (never stored in the repo). Run only when the owner says go.
set -euo pipefail
: "${POCKETBARREL_HOST:?set POCKETBARREL_HOST to the VPS IP}"
KEY="${POCKETBARREL_KEY:-$HOME/.ssh/id_ed25519}"
REF="${1:-HEAD}"
D="$(mktemp -d)/pb-deploy"
git worktree add --detach "$D" "$REF" >/dev/null
trap 'git worktree remove --force "$D" >/dev/null 2>&1 || true' EXIT
# ONLINE IS LIVE (owner 7 Dec late, docs/NOTES.md ONLINE LIVE): the pocketbarrel.com build has cloud save + online (square, Grand Hotel,
# room visits). Override the server with VITE_SERVER_URL=...; VITE_CLOUD_SAVE=0 builds a solo-only client; VITE_ONLINE=0 keeps cloud save
# but no live socket. GitHub Pages (deploy.yml) stays solo: its origin is not allowed by the server.
export VITE_CLOUD_SAVE="${VITE_CLOUD_SAVE:-1}"
export VITE_SERVER_URL="${VITE_SERVER_URL:-https://server.pocketbarrel.com}"
echo "client build: VITE_CLOUD_SAVE=$VITE_CLOUD_SAVE VITE_SERVER_URL=$VITE_SERVER_URL VITE_ONLINE=${VITE_ONLINE:-1}"
(cd "$D" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)

# SAVE bump safety (O1, docs/OPS.md): the server answers 409 too_new to a client with a higher SAVE_VERSION, so the SERVER goes first.
CLIENT_SV=$(sed -n 's/^export const SAVE_VERSION = \([0-9]*\);.*/\1/p' "$D/shared/src/config/player.ts")
live_health() { ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST" 'curl -fsS -m 5 http://127.0.0.1:8080/api/health 2>/dev/null' || true; }
live_sv() { live_health | sed -n 's/.*"saveVersion":\([0-9]*\).*/\1/p'; }
live_build() { live_health | sed -n 's/.*"build":"\([0-9a-f]*\)".*/\1/p'; }
BUILD="$(git -C "$D" rev-parse HEAD)"
if [ "${DEPLOY_SERVER:-0}" != "1" ] && [ "${FORCE_CLIENT_ONLY:-0}" != "1" ]; then
  SERVER_SV=$(live_sv)
  if [ -n "$SERVER_SV" ] && [ "$CLIENT_SV" -gt "$SERVER_SV" ]; then
    echo "REFUSED: client SAVE_VERSION $CLIENT_SV is higher than the live server's $SERVER_SV (its uploads would get too_new)." >&2
    echo "Deploy both, server first: POCKETBARREL_HOST=$POCKETBARREL_HOST DEPLOY_SERVER=1 tools/deploy.sh ${1:-HEAD}" >&2
    echo "Or client only anyway: FORCE_CLIENT_ONLY=1 tools/deploy.sh" >&2
    exit 1
  fi
fi
# Optional server deploy (ON-7), OFF by default. DEPLOY_SERVER=1 tools/deploy.sh [ref]
# Needs the VPS set up first (docs/OPS.md): user pocketbarrel, /opt/pocketbarrel, unit installed. Rolls back on a failed health check. tsx (root devDependency) is installed on purpose: the unit runs the TS sources.
if [ "${DEPLOY_SERVER:-0}" = "1" ]; then
  SSH=(ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST")
  REL="/opt/pocketbarrel/releases/$(date -u +%Y%m%d-%H%M%S)"
  # U2: BUILD_ID = the commit of this release; the server shows it on /api/health ("build"), the auto-deploy compares with it.
  printf '%s\n' "$BUILD" > "$D/BUILD_ID"
  (cd "$D" && tar czf - BUILD_ID package.json package-lock.json tsconfig.base.json shared server tools/ops) | "${SSH[@]}" \
    "mkdir -p '$REL' && tar xzf - -C '$REL' && cd '$REL' && npm ci --workspace @pixel-hotel/server --include-workspace-root --no-audit --no-fund && chown -R pocketbarrel:pocketbarrel '$REL'"
  # PREV only when `current` is a real symlink to an existing dir (a first deploy has none: then a failed check just removes the link).
  # Health check retries for about 20 s (a slow tsx start must not cause a false rollback). Good = the NEW commit answers: an old process
  # that is still there is a failed deploy.
  # THE DATABASE ON A ROLLBACK: migrations only add (server/src/db.ts, db.test.ts), so the previous release runs on the newer database and no
  # save made meanwhile is lost. A fresh checked backup is made before the switch all the same; without one nothing is switched.
  "${SSH[@]}" bash -s -- "$REL" "$BUILD" <<'REMOTE'
REL="$1"
BUILD="$2"
PREV=$(readlink /opt/pocketbarrel/current 2>/dev/null || true)
answers() { curl -fsS -m 5 http://127.0.0.1:8080/api/health 2>/dev/null; }
DB="$( (. <(tr -d '\r' < /etc/pocketbarrel.env); echo "${PB_DB:-}") 2>/dev/null || true)"
DB="${DB:-/var/lib/pocketbarrel/pb.sqlite}"
schema() { sqlite3 "$DB" 'SELECT v FROM schema_version' 2>/dev/null || echo '?'; }
if [ -n "$PREV" ] && [ -d "$PREV" ] && ! systemctl start pocketbarrel-backup; then
  echo 'the database backup failed (journalctl -u pocketbarrel-backup): the server was NOT switched' >&2
  exit 1
fi
# The lock of backup-db.sh and restore-db.sh, held to the end of this step (rollback too): never start the server in the middle of a restore.
# Taken after the backup, which needs it itself.
if ! exec 9<"$(dirname "$DB")" || ! flock -w 300 9; then
  echo 'a restore or backup is running (or the database folder is missing): the server was NOT switched' >&2
  exit 1
fi
SCHEMA=$(schema)
ln -sfn "$REL" /opt/pocketbarrel/current
systemctl restart pocketbarrel-server
ok=0
for _ in $(seq 1 20); do
  sleep 1
  if answers | grep -qF "\"build\":\"$BUILD\""; then ok=1; break; fi
done
if [ "$ok" != 1 ]; then
  echo "health check failed: /api/health does not answer with build $BUILD" >&2
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    echo "rolling back to $PREV" >&2
    ln -sfn "$PREV" /opt/pocketbarrel/current && systemctl restart pocketbarrel-server
    back=0
    for _ in $(seq 1 20); do sleep 1; if answers >/dev/null; then back=1; break; fi; done
    if [ "$back" = 1 ]; then echo 'the previous release answers again' >&2; else echo 'THE PREVIOUS RELEASE DOES NOT ANSWER: journalctl -u pocketbarrel-server' >&2; fi
    echo "database schema: $SCHEMA before, $(schema) now. The backup from just before the switch is the newest in the backup folder (docs/OPS.md 7 RESTORE)" >&2
  else
    echo 'no previous release: removing the link' >&2
    rm -f /opt/pocketbarrel/current
  fi
  exit 1
fi
ls -1dt /opt/pocketbarrel/releases/* | tail -n +6 | xargs -r rm -rf
REMOTE
  LIVE_BUILD=$(live_build)
  if [ "$LIVE_BUILD" != "$BUILD" ]; then
    echo "STOP: /api/health build '$LIVE_BUILD' is not the deployed commit $BUILD; the client was NOT deployed." >&2
    exit 1
  fi
  echo "server deployed $REF ($REL), build $BUILD"
  SERVER_SV=$(live_sv)
  if [ "$SERVER_SV" != "$CLIENT_SV" ]; then
    echo "STOP: /api/health saveVersion '$SERVER_SV' != built SAVE_VERSION $CLIENT_SV after the server step; the client was NOT deployed." >&2
    exit 1
  fi
fi

# U2 ATOMIC CLIENT: the build is unpacked into a stage folder next to the web root first (a visitor sees nothing of it), then
# tools/ops/publish-client.sh moves it in: assets first, the pages (index.html last), version.json and the manifest, sw.js last, each
# file by rename. The old files stay (RUN 3D-5: deleting them broke open pages: icons and font gone); hashed assets not part of any
# build for 7 days are pruned. CLIENT_WEB_ROOT is for a test machine only.
WEB="${CLIENT_WEB_ROOT:-/var/www/html}"
STAGE=$(ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST" "mkdir -p '$(dirname "$WEB")' && mktemp -d '$(dirname "$WEB")/.pb-stage.XXXXXX'")
tar czf - -C "$D/client/dist" . | ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST" "tar xzf - -C '$STAGE'"
# The publish script of THIS checkout (an older ref may not have it).
ssh -o BatchMode=yes -i "$KEY" "root@$POCKETBARREL_HOST" bash -s -- "$STAGE" "$WEB" < "$(dirname "$0")/ops/publish-client.sh"
echo "deployed $REF to $POCKETBARREL_HOST"

# A client-only deploy: say so when the live server is missing server code of this ref (a client may go alone on purpose, so no stop).
if [ "${DEPLOY_SERVER:-0}" != "1" ] && [ "$(bash "$(dirname "$0")/ops/needs-server.sh" "$(live_build)" "$BUILD")" = 1 ]; then
  echo "WARNING: the live server does not have the server code of $BUILD: deploy it too with DEPLOY_SERVER=1 tools/deploy.sh ${1:-HEAD}" >&2
fi
# SAVE_VERSION report (the guard above already ran).
SERVER_SV=$(live_sv)
if [ -z "$SERVER_SV" ]; then
  echo "note: server health not reachable or no saveVersion; client SAVE_VERSION is $CLIENT_SV"
elif [ "$SERVER_SV" != "$CLIENT_SV" ]; then
  echo "WARNING: client SAVE_VERSION $CLIENT_SV != server $SERVER_SV (FORCE_CLIENT_ONLY): cloud uploads are refused until the server is deployed." >&2
else
  echo "SAVE_VERSION $CLIENT_SV matches the server"
fi
