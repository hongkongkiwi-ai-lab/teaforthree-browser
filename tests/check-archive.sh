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
node tests/connection-browser.js
node tests/voice-browser.js
node tests/regression.js
node tests/transfers-browser.js
node tests/agent-browser.js
node tests/views-browser.js
case "${1:-full}" in
  full) npm run integration ;;
  ci) echo "Browser checks only. Local T3 integration runs before signing." ;;
  *) exit 2 ;;
esac

shasum -a 256 -c "$folder.sha"
diff -qr -x .DS_Store extension "$folder"
node tests/store-package.js
node ports/build.js
version=$(node -p 'require("./extension/manifest.json").version')
cmp "teaforthree-$version-firefox.zip" "teaforthree-$version-firefox.xpi"
if [ "${1:-full}" = full ]; then
  mv "$folder.sha" "$archive.verified"
fi
