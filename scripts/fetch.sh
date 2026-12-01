#!/usr/bin/env bash
# fetch.sh [version] [target_dir] [--packs core,topology,geo-raw,catalog-ports,catalog-airports]
set -euo pipefail
repo="${SUPPLY_REF_REPO:-sin3000x/supply-network-reference}"
packs=core
pos=()
while (($#)); do
  case "$1" in
    --packs) packs="${2:?missing --packs value}"; shift 2 ;;
    -*) echo "Unknown option: $1" >&2; exit 2 ;;
    *) pos+=("$1"); shift ;;
  esac
done
version="${pos[0]:-v1.1.0}"
target="${pos[1]:-data/supply-network-reference}"
[[ ${#pos[@]} -le 2 && "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 2
[[ "$packs" =~ ^(core|topology|geo-raw|catalog-ports|catalog-airports)(,(core|topology|geo-raw|catalog-ports|catalog-airports))*$ ]] || { echo "Invalid packs: $packs" >&2; exit 2; }
parent="$(dirname -- "$target")"
mkdir -p -- "$parent"
tmp="$(mktemp -d "$parent/.supply-ref.XXXXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/new"
download() {
  if [[ -n "${GITHUB_TOKEN:-}${GH_TOKEN:-}" ]] && command -v gh >/dev/null; then
    gh release download "$version" -R "$repo" -p "$1" -D "$tmp" --clobber
  elif ! curl -fsSL --retry 2 -o "$tmp/$1" "https://github.com/$repo/releases/download/$version/$1"; then
    gh release download "$version" -R "$repo" -p "$1" -D "$tmp" --clobber
  fi
}
IFS=, read -ra selected <<< "$packs"
for pack in "${selected[@]}"; do
  asset="supply-network-reference-$version-$pack.tar.gz"
  if [[ "$version" == v1.0.0 && "$pack" == core ]]; then asset="supply-network-reference-$version.tar.gz"; fi
  download "$asset"
  tar -xzf "$tmp/$asset" -C "$tmp/new"
done
if [[ -e "$target" || -L "$target" ]]; then mv -- "$target" "$tmp/previous"; fi
if ! mv -- "$tmp/new" "$target"; then
  if [[ -e "$tmp/previous" ]]; then mv -- "$tmp/previous" "$target"; fi
  exit 1
fi
echo "Synced $repo@$version ($packs) -> $target"
