#!/usr/bin/env bash
# U2: does the server need a deploy? Compares the LIVE server's commit (the "build" of /api/health) with REF, in this git clone.
# Prints 1 (deploy the server) or 0, and the reason on stderr. Server code = server/, shared/ (protocol, save rules), the package files,
# tsconfig.base.json and tools/ops (the backup unit runs the script of the release): exactly what deploy.sh ships.
# Unknown live build (old server, not in this clone) = 1: safe side.
# Usage: bash tools/ops/needs-server.sh <live-build-or-empty> [ref=HEAD]   (the clone needs the history: fetch-depth 0)
set -euo pipefail
LIVE="${1:-}"
REF="${2:-HEAD}"
if [ -z "$LIVE" ]; then
  echo "needs-server: the live server shows no build id: deploy it" >&2
  echo 1
  exit 0
fi
if ! git cat-file -e "${LIVE}^{commit}" 2>/dev/null; then
  echo "needs-server: live build $LIVE is not in this clone: deploy it" >&2
  echo 1
  exit 0
fi
CHANGED="$(git diff --name-only "$LIVE" "$REF" -- server shared package.json package-lock.json tsconfig.base.json tools/ops)"
if [ -n "$CHANGED" ]; then
  echo "needs-server: server code changed since the live $LIVE ($(printf '%s\n' "$CHANGED" | wc -l | tr -d ' ') files, e.g. $(printf '%s\n' "$CHANGED" | head -n 1))" >&2
  echo 1
else
  echo "needs-server: no server code changed since the live $LIVE" >&2
  echo 0
fi
