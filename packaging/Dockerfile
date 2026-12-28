# The oldest system releases run on: glibc 2.39 and GTK 4.14, which NSH itself needs
FROM ubuntu:24.04
RUN apt-get update \
  && apt-get install -y --no-install-recommends build-essential ca-certificates libgtk-4-dev pkg-config \
  && rm -rf /var/lib/apt/lists/*
