#!/bin/sh
set -eu
umask 077
version=$(node -p 'require("./extension/manifest.json").version')
base=$(node -p 'require("./extension/manifest.json").update_url.replace(/updates.xml$/, "")')
name=$(node -p 'require("./package.json").name')
key="${SIGNING_KEY:-$HOME/.config/$name/release.pem}"
test -s "$key" || { echo "Supply the original private key via SIGNING_KEY" >&2; exit 1; }
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
npm run verify
cp "teaforthree-$version.zip" "teaforthree-$version.zip.verified" "$stage/"
# Only sign the bytes that passed the archive checks.
(cd "$stage" && shasum -a 256 -c "teaforthree-$version.zip.verified")
node_modules/.bin/crx3 -p "$key" -o "$name.crx" -x updates.xml --appVersion "$version" --browserVersion 116.0.0.0 --crxURL "$base$name.crx" < "$stage/teaforthree-$version.zip"
cmp "$stage/teaforthree-$version.zip" "teaforthree-$version.zip"
shasum -a 256 "$name.crx" updates.xml "teaforthree-$version.zip" "teaforthree-$version-store.zip" "teaforthree-$version-firefox.zip" "teaforthree-$version-firefox.xpi" > SHA256SUMS
