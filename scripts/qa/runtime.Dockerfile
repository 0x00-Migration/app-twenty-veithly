# Developer-only native Linux QA. These packages are never installed on a
# Twenty user's machine and are not dependencies of the delivered app.
FROM oven/bun:1.4.5-debian@sha256:3dddea58e1f8f2240eca906b023fedb944f9a8352515a35309fd0c879fe00aaa
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl ca-certificates zstd xz-utils unzip mesa-vulkan-drivers libvulkan1 \
      libxkbcommon0 libwayland-client0 libasound2t64 libfontconfig1 libfreetype6 \
      fonts-dejavu-core shared-mime-info libgstreamer-plugins-base1.0-0 \
      libpipewire-0.3-0t64 gstreamer1.0-plugins-good gstreamer1.0-libav \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://pkgs.dopame.ai/acdev/install.sh -o /tmp/acdev-install.sh \
    && ACDEV_INSTALL=/opt/acdev sh /tmp/acdev-install.sh --version 1.2.3 --no-modify-path \
    && test "$(/opt/acdev/bin/acdev --version | head -1)" = 1.2.3 \
    && rm /tmp/acdev-install.sh
ENV PATH=/opt/acdev/bin:/usr/local/bin:/usr/bin:/bin
USER bun
WORKDIR /home/bun
