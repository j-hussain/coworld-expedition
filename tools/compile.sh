#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
tools/client.sh
expedition_release_target x86_64-unknown-linux-musl --bin expedition
python3 tools/notices.py --server --check
cp target/x86_64-unknown-linux-musl/release/expedition build/
