#!/bin/sh
set -eu
npm run package
stage=$(mktemp -d)
folder="$stage/unpacked"
trap 'rm -rf "$stage"' EXIT
archive="teaforthree-$(node -p 'require("./extension/manifest.json").version').zip"
shasum -a 256 "$archive" > "$folder.sha"
unzip -q "$archive" -d "$folder"
export SIDECAR_TEST_EXTENSION="$folder"
npm test
npm run e2e
node tests/everyday-browser.js
node tests/voice-browser.js
node tests/regression.js
node tests/transfers-browser.js
node tests/agent-browser.js
npm run integration

shasum -a 256 -c "$folder.sha"
diff -qr -x .DS_Store extension "$folder"
mv "$folder.sha" "$archive.verified"
