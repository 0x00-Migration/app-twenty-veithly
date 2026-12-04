# Docker is only a build tool. The exported payload contains native services,
# not a container or a dependency on a Docker daemon on the user's computer.
FROM --platform=linux/amd64 postgres:16.16-bookworm@sha256:d755a91aff87574a57060f86ecc0d55f83ccb51ceec6ec6f904c1210d018d998 AS postgres
COPY scripts/stage-native.sh /stage-native.sh
RUN sh /stage-native.sh postgres

FROM --platform=linux/amd64 redis:7.2.17-bookworm@sha256:de92c2094944de8c0a2007a995f9f3fb711b202c5016c655b9d141f895afea27 AS redis
COPY scripts/stage-native.sh /stage-native.sh
COPY licenses/redis.txt /payload/licenses/Redis.txt
RUN sh /stage-native.sh redis

FROM scratch AS payload
COPY --from=postgres /payload/ /postgres/
COPY --from=redis /payload/ /redis/
