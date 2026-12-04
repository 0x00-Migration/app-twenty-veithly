# Docker is only a build tool. The exported payload contains native services,
# not a container or a dependency on a Docker daemon on the user's computer.
FROM --platform=linux/amd64 postgres:16.16-bookworm@sha256:d755a91aff87574a57060f86ecc0d55f83ccb51ceec6ec6f904c1210d018d998 AS postgres
COPY scripts/stage-native.sh /stage-native.sh
RUN sh /stage-native.sh postgres

FROM --platform=linux/amd64 redis:7.2.17-bookworm@sha256:de92c2094944de8c0a2007a995f9f3fb711b202c5016c655b9d141f895afea27 AS redis
COPY scripts/stage-native.sh /stage-native.sh
COPY licenses/redis.txt /payload/licenses/Redis.txt
RUN sh /stage-native.sh redis

# Build-only ELF relocation tool, pinned to Debian's published package hash.
# It is not installed on the end user's OS and is not part of the payload.
FROM --platform=linux/amd64 node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS relocate
ADD --checksum=sha256:0364b90e81faabbb9569076063952c7bcbf07f83d954a2f2602a163d65be60e6 https://deb.debian.org/debian/pool/main/p/patchelf/patchelf_0.14.3-1+b1_amd64.deb /tmp/patchelf.deb
RUN dpkg-deb -x /tmp/patchelf.deb /opt/patchelf
COPY --from=postgres /payload/ /payload/postgres/
COPY --from=redis /payload/ /payload/redis/
COPY scripts/relocate-native.mjs /relocate-native.mjs
RUN node /relocate-native.mjs /payload /opt/patchelf/usr/bin/patchelf

FROM scratch AS payload
COPY --from=relocate /payload/ /
