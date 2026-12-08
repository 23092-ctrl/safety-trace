#!/usr/bin/env bash
# Runs the Forge CLI under Node 24 (Forge supports 22/24; this host has Node 26).
# .node24 holds the official Node 24 build from nodejs.org (checksum-verified).
ROOT=$(cd "$(dirname "$0")" && pwd)
export PATH="$ROOT/.node24/bin:$PATH"
cd "$ROOT/app" || exit 1
exec node "$ROOT/node_modules/@forge/cli/out/bin/cli.js" "$@"
