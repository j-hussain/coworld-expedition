#!/bin/sh
# Called by coworld build after Compose has built the container images.
set -eu
out="$1"
case "$out" in /*/viewer) ;; *) echo "Expected an absolute viewer bundle path" >&2; exit 1;; esac
cd "$(dirname "$0")/.."
. tools/env.sh
[ -f build/client/index.html ] || { echo "Prepare the client and images with tools/package.sh" >&2; exit 1; }
# Avoid copying stale build output into a new release. Regenerate from
# locked sources and insist on byte equality with the Docker input.
stage=$(mktemp -d "$PWD/build/replay.XXXXXX")
trap 'rm -rf "$stage"' EXIT
tools/client.sh --outDir "$stage/viewer"
diff -qr build/client "$stage/viewer" || {
  echo "Browser and server builds differ. Run tools/package.sh." >&2
  exit 1
}
if [ -L "$out" ] || { [ -e "$out" ] && [ ! -d "$out" ]; }; then
  echo "Expected a regular viewer directory" >&2
  exit 1
fi
mkdir -p "$(dirname "$out")"
if [ -d "$out" ]; then
  # Only replace our own generated output or an empty destination.
  if [ -f "$out/index.html" ] && [ -f "$out/rules.wasm" ] && [ -f "$out/elevation.bin" ]; then
    mv "$out" "$stage/old"
  else
    rmdir "$out"
  fi
fi
mv "$stage/viewer" "$out"
