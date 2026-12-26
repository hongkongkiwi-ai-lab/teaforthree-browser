#!/bin/sh
set -eu
umask 077
version=$(node -p 'require("./extension/manifest.json").version')
base=$(node -p 'require("./extension/manifest.json").update_url.replace(/updates.xml$/, "")')
name=$(node -p 'require("./package.json").name')
key="${SIGNING_KEY:-$HOME/.config/$name/release.pem}"
test -s "$key" || { echo "Supply the original private key via SIGNING_KEY" >&2; exit 1; }
npm run package
node_modules/.bin/crx3 -p "$key" -o "$name.crx" -x updates.xml --appVersion "$version" --browserVersion 116.0.0.0 --crxURL "$base$name.crx" < "teaforthree-$version.zip"
shasum -a 256 "$name.crx" updates.xml "teaforthree-$version.zip" > SHA256SUMS
