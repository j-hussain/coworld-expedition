#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
if ! [ -x .venv/bin/python ]; then
  uv venv --python 3.12
fi
if ! .venv/bin/python -c "import websockets.asyncio.client, orjson" >/dev/null 2>&1; then
  uv pip install --python .venv/bin/python -r policies/requirements.txt
fi
tools/client.sh
cargo build --release --locked --bin expedition
exec .venv/bin/python tools/play.py "$@"
