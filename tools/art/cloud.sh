#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
. tools/env.sh
mkdir -p build
set --
if [ "$(uname -s)" = Darwin ]; then
  set -- -isystem "$(xcrun --show-sdk-path)/usr/include/c++/v1"
fi
${CXX:-c++} "$@" -std=c++17 -O3 -pthread tools/art/cloud.cpp -o build/bake-cloud
build/bake-cloud > build/atmosphere.ppm
cwebp -quiet -sharp_yuv -m 5 -q 94 build/atmosphere.ppm -o public/assets/clouds.webp
