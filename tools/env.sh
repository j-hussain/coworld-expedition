# Source from the project root.
export PATH="$PWD/.venv/bin:$PATH"
export DOCKER_DEFAULT_PLATFORM=linux/amd64
if [ -x "$PWD/.work/docker/cli-plugins/docker-buildx" ] && ! docker buildx version >/dev/null 2>&1; then
  export DOCKER_HOST="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
  export DOCKER_CONFIG="$PWD/.work/docker"
fi
if [ -d /Library/Developer/CommandLineTools ]; then export DEVELOPER_DIR=/Library/Developer/CommandLineTools; fi

# Keep Cargo source locations on the build machine out of distributed binaries.
expedition_release_target() {
  target_triple="$1"
  shift
  cargo --config "target.$target_triple.rustflags=['--remap-path-prefix=$HOME=/build/home']" \
    build --release --locked --target "$target_triple" "$@"
}
