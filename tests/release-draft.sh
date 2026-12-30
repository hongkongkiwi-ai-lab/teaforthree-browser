#!/bin/sh
# Run on the signing Mac after the version tag's Actions run has succeeded.
set -eu
repo=hongkongkiwi-browser/teaforthree-browser
version=$(node -p 'require("./extension/manifest.json").version')
tag="v$version"
commit=$(git rev-parse HEAD)
check_release() {
  test -z "$(git status --porcelain)" || { echo "Commit or set aside local changes before signing." >&2; exit 1; }
  test "$(git rev-parse HEAD)" = "$commit" || exit 1
  remote=$(git ls-remote --exit-code "https://github.com/$repo.git" "refs/tags/$tag" "refs/tags/$tag^{}")
  target=$(printf '%s\n' "$remote" | awk 'NR==1 || /\^\{\}$/ {hash=$1} END {print hash}')
  test "$target" = "$commit" || { echo "HEAD does not match the remote tag $tag." >&2; exit 1; }
  test "$(gh release view "$tag" -R "$repo" --json isDraft --jq .isDraft)" = true || {
    echo "Expected an unpublished draft for $tag." >&2; exit 1;
  }
}
check_release
npm run sign
check_release
grep -Fq 'appid="gkgdpjkpniggjcpbmainkaifljdpcebp"' updates.xml || {
  echo "Unexpected extension ID. Check the original signing key." >&2; exit 1;
}
shasum -a 256 -c SHA256SUMS
gh release upload "$tag" -R "$repo" --clobber "teaforthree-$version.zip" \
  "teaforthree-$version-store.zip" "teaforthree-$version-firefox.zip" "teaforthree-$version-firefox.xpi" teaforthree-browser.crx updates.xml SHA256SUMS
echo "Signed draft uploaded. Review all seven assets and release notes before publishing."
