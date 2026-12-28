FROM alpine:3.22@sha256:49340b346798875b5592e5d420241f2f9cfba5f47e62ebb1446a1b34734e898f
RUN apk add --no-cache curl ca-certificates
WORKDIR /opt/game
COPY --chmod=0555 build/expedition ./expedition
COPY notices/*.txt ./notices/
COPY build/client/ ./build/client/
RUN set -e; cd build/client; for asset in assets/*.js assets/*.css assets/relief.bin rules.wasm elevation.bin; do \
    gzip -9c "$asset" > "$asset.gz"; \
    done; chmod -R a+rX /opt/game/build /opt/game/notices
CMD ["/opt/game/expedition"]
