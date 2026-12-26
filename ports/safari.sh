#!/bin/sh
set -eu
version=$(node -p 'require("./extension/manifest.json").version')
root=$(mktemp -d)
echo "Safari build directory $root"
unzip -q "teaforthree-$version-safari.zip" -d "$root/resources"
xcrun safari-web-extension-packager --no-open --no-prompt --macos-only --copy-resources \
  --project-location "$root/apple" --app-name "Tea for Three" \
  --bundle-identifier io.github.hongkongkiwi.Tea-for-Three "$root/resources"
xcodebuild -project "$root/apple/Tea for Three/Tea for Three.xcodeproj" \
  -scheme "Tea for Three" -configuration Release -derivedDataPath "$root/build" \
  CODE_SIGNING_ALLOWED=NO MARKETING_VERSION="$version" build
