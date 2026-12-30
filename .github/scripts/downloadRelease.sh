#!/usr/bin/env bash
# Downloads the package of a published release and checks that it is the one that can go to the Marketplace:
#   downloadRelease.sh <version> <folder> [expected SHA-256]
# It needs GH_TOKEN and GH_REPO, writes "sha256" and "file" in GITHUB_OUTPUT, and publishes nothing.
set -euo pipefail

version="$1"
folder="$2"
expected="${3:-}"

fail() {
  echo "::error::$1"
  exit 1
}

[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail 'The version must be three numbers, as 1.2.3.'
file="luck-vscode-$version.vsix"

# A draft is not found by its tag, and the files of an immutable release cannot change.
[ "$(gh api "repos/$GH_REPO/releases/tags/v$version" --jq '.immutable')" = true ] || fail "The release v$version is not immutable."
published="$(gh api "repos/$GH_REPO/releases/tags/v$version" --jq ".assets[] | select(.name == \"$file\") | .digest")"

gh release download "v$version" --dir "$folder" --pattern "$file" --pattern SHA256SUMS.txt
(cd "$folder" && sha256sum --check --strict SHA256SUMS.txt)
sha256="$(sha256sum "$folder/$file" | cut -d ' ' -f 1)"
[ "sha256:$sha256" = "$published" ] || fail 'The package is not the one that GitHub published.'
[ -z "$expected" ] || [ "$sha256" = "$expected" ] || fail 'The package is not the one that was approved.'

identity="$(unzip -p "$folder/$file" extension/package.json | jq -r '"\(.publisher).\(.name) \(.version)"')"
[ "$identity" = "JulianDLondono.luck-vscode $version" ] || fail "The package is $identity."

echo "$identity, SHA-256 $sha256"
{
  echo "sha256=$sha256"
  echo "file=$folder/$file"
} >> "${GITHUB_OUTPUT:-/dev/null}"
