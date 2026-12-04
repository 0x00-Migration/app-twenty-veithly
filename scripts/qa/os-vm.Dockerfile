# Test tooling only: an ARM Linux QEMU host runs the unmodified x86_64 OS image.
# Bun/SDK remain the existing Linux x86_64 1.2.3 tools (Docker's binfmt executes
# them); QEMU itself is native ARM, not nested x86 user-mode emulation.
ARG SDK_IMAGE=twenty-runtime-qa:1.2.3
FROM --platform=linux/amd64 ${SDK_IMAGE} AS sdk
FROM --platform=linux/arm64 debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      qemu-system-x86 qemu-utils ovmf ca-certificates curl openssl procps socat iproute2 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=sdk /opt/acdev /opt/acdev
COPY --from=sdk /usr/local/bin/bun /usr/local/bin/bun
COPY --from=sdk /usr/lib/x86_64-linux-gnu /usr/lib/x86_64-linux-gnu
COPY --from=sdk /usr/lib64 /usr/lib64
RUN ln -s usr/lib64 /lib64 \
    && useradd --create-home --uid 1000 tester \
    && mkdir -p /home/tester/vm && chown -R tester:tester /home/tester/vm
ENV PATH=/opt/acdev/bin:/usr/local/bin:/usr/bin:/bin \
    ACDEV_VM_DIR=/home/tester/vm ACDEV_VM_ARCH=x86_64 \
    ACDEV_VM_TRANSPORT=tcp ACDEV_VM_MEMORY=4G ACDEV_VM_CPUS=2
USER tester
WORKDIR /home/tester
CMD ["acdev", "vm", "status"]
