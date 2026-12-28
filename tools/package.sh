#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
if ! [ -x node_modules/.bin/vite ]; then npm ci; fi
node tools/art/skylight.mjs --check
node tools/art/sediment.mjs --check
node tools/art/plates.mjs --check
node tools/art/mill.mjs --check
tools/compile.sh
python3 tools/manifest.py
coworld build --project . --version "${1:-0.1.5}"
python3 tools/check_distribution.py
