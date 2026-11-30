#!/usr/bin/env bash
# Sync a pinned release of supply-network-reference into a local directory.
# Usage: ./fetch.sh [version] [target_dir]
#   version    Release tag (default: v1.0.0)
#   target_dir Output directory (default: data/supply-network-reference)
set -euo pipefail

REPO="${SUPPLY_REF_REPO:-sin3000x/supply-network-reference}"
VERSION="${1:-v1.0.0}"
TARGET="${2:-data/supply-network-reference}"
ASSET="supply-network-reference-${VERSION}.tar.gz"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [[ -n "${GITHUB_TOKEN:-}" ]] && command -v gh >/dev/null 2>&1; then
  gh release download "$VERSION" -R "$REPO" -p "$ASSET" -D "$TMP"
elif curl -fsSL -o "$TMP/$ASSET" "https://github.com/${REPO}/releases/download/${VERSION}/${ASSET}" 2>/dev/null; then
  :
elif command -v gh >/dev/null 2>&1; then
  gh release download "$VERSION" -R "$REPO" -p "$ASSET" -D "$TMP"
else
  echo "Failed to download ${ASSET} from ${REPO} (${VERSION})." >&2
  exit 1
fi

rm -rf "$TARGET"
mkdir -p "$TARGET"
tar -xzf "$TMP/$ASSET" -C "$TARGET"
echo "Synced ${REPO}@${VERSION} -> ${TARGET}"
