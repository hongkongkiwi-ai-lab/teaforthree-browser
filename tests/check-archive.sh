#!/bin/sh
set -eu
npm run package
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
unzip -q "teaforthree-$(node -p 'require("./extension/manifest.json").version').zip" -d "$folder"
export SIDECAR_TEST_EXTENSION="$folder"
npm test
npm run e2e
npm run integration
