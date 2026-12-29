#!/usr/bin/env bash
# Writes a verified git bundle of every ref to the path given as the first argument.
set -euo pipefail
dest="${1:?usage: backup.sh <destination.bundle>}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git bundle create "$tmp/repo.bundle" --all
git bundle verify "$tmp/repo.bundle"
mkdir -p "$(dirname "$dest")"
cp "$tmp/repo.bundle" "$dest"
