#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
dest=${1:?Supply a fresh output directory}
mkdir "$dest"
cp -R skills/tea-browser skills/tea-widgets "$dest/"
base="$dest/tea-widgets"
mkdir -p "$base/scripts" "$base/extension/studio"
cp scripts/render-chat.js "$base/scripts/"
cp extension/layout.mjs extension/chat.js extension/widgets.js extension/widgets.css "$base/extension/"
cp extension/studio/workflows.js "$base/extension/studio/"
printf '%s\n' '{"type":"module","private":true}' > "$base/package.json"
