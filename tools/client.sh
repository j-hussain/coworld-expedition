#!/bin/sh
# Build the same browser program for play, spectating and static replay.
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
if ! [ -x node_modules/.bin/vite ]; then npm ci; fi
mkdir -p build public
cargo run --release --locked --bin survey
expedition_release_target wasm32-unknown-unknown --lib
cp target/wasm32-unknown-unknown/release/expedition.wasm public/rules.wasm
python3 tools/notices.py --check
npm run build -- "$@"
