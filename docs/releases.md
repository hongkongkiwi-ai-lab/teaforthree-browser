# Releasing Tea for Three

## Automated checks

GitHub Actions runs on pull requests, pushes to main, version tags and manual dispatch. It installs locked dependencies and Patchright Chromium, runs the browser and unit suites against an extracted ZIP and retains the four packages for 14 days. A manual run only builds artifacts. For the same checks locally, use Node 24, run `npm ci --ignore-scripts`, `node_modules/.bin/patchright install chromium` and `npm run verify:ci`.

The ordinary ZIP includes Tea’s GitHub update feed. The store ZIP omits that field and retains the same extension files. A store upload still needs its own review. GitHub CI does not have the T3 desktop CLI or the extension signing key.

## Cut a release

1. Review the main branch and its passing checks. Match the three-part version in the extension manifest, package and lockfile. Use a new version for each release. Start from a clean local checkout of the approved commit.
2. Push a version tag. For example, for version 1.2.0 use `git tag -a v1.2.0 -m "Tea for Three 1.2.0"` and `git push origin v1.2.0`. Only a matching pushed tag creates a draft. An existing release is never replaced by the workflow. Restrict v* tags to release maintainers in GitHub rulesets.
3. Wait for the draft. On the signing Mac, check out the exact tagged commit, install locked dependencies and Chromium, sign in with the GitHub CLI and run `npm run release:sign`. This requires the real local T3 CLI and original signing key in `~/.config/teaforthree-browser/release.pem` or a file specified by SIGNING_KEY. Keep the key off GitHub.
4. The command repeats the checks including T3 integration, signs the self-hosted build, checks its ID, and replaces all four draft ZIPs with the freshly verified local builds. Archive timestamps can differ between machines. It uploads the CRX, updates.xml and SHA256SUMS too. After a partial upload, rerun the command while the release is still a draft.
5. Review the seven assets and release notes. Test an upgrade from the previous self-hosted version. Publish the draft as the latest stable release only when ready. Existing self-hosted clients use the latest release’s update feed. To roll back, ship a corrected build with a higher version.

## Store submissions

Start with an unlisted [Chrome Web Store listing](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution), then make it public. Use the store ZIP. Include screenshots, a short demo, instructions for the local T3 pairing dependency and a working reviewer path. Explain what works without pairing. Document optional site access, history, downloads, tabs, microphone audio, local token storage and data users send to T3 and its providers. Review [Google’s policies](https://developer.chrome.com/docs/webstore/program-policies/policies) before submission.

Next, test the same store ZIP in [Microsoft Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension) and submit through Partner Center. Check sidebar behavior, site grants, shortcuts, voice and reconnection. Treat each store install as a separate profile for pairing and settings. Firefox uses a separate sidebar package.

Store review and publication remain manual.

## Browser compatibility

- Chrome and Edge use the store ZIP. The self-hosted ZIP and signed CRX are for GitHub distribution. Do not upload the GitHub update URL to a store.
- Firefox desktop uses the Firefox ZIP. The port uses a sidebar, a module background script, the promise-based browser API and Firefox data declarations. The minimum is 153 because the extension targets documents by ID. Do not lower it without testing navigation races and [document targeting](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/scripting/InjectionTarget). Validate with web-ext, load temporarily in about:debugging, then submit to [Mozilla Add-ons](https://addons.mozilla.org/developers/). Store signing is required for normal installation.
- Safari for Mac uses a toolbar popup. Changing focus can close it. Long-running panel interactions and voice need native testing. History, tab grouping, notifications, downloads, managed configuration and selection menus are unavailable in this build. Run `sh ports/safari.sh` on a Mac with Xcode after verification to generate and build an unsigned project. Register the app and extension identifiers with the Apple team, set signing and microphone disclosures, and test before distributing through [App Store Connect](https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect). Mobile Safari is outside this desktop release.
- Chromium derivatives can differ in sidebar support. Verify the toolbar, site access, page actions and updates in each browser before advertising compatibility. Opera Add-ons is a separate potential channel.

For every new browser, test pairing and disconnect, selection on two tabs, navigation before approval, cancel, microphone permission, scheduled reminders and profile restart. A build or lint pass does not certify these native behaviors.

## Uploading store updates

Create the first listing in each publisher dashboard. Use the [listing materials](store/listing.md) and [privacy notice](../PRIVACY.md). Confirm live account requirements and disclosures before sending for review.

The manual **Upload a store draft** workflow runs from main and takes a signed release tag. It checks the ZIP checksum against the release manifest and checks the package version and update settings. It uploads an update to an existing listing. Check processing in the publisher dashboard. This workflow does not request certification or publication.

Configure GitHub environments restricted to main, with required reviewers where available. Supply credentials through GitHub environment secrets only.

| Environment | Variables | Secrets |
| --- | --- | --- |
| chrome | CWS_PUBLISHER_ID, CWS_ITEM_ID | CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN |
| edge | EDGE_PRODUCT_ID | EDGE_CLIENT_ID, EDGE_API_KEY |

Use the [Chrome Web Store API](https://developer.chrome.com/docs/webstore/api) OAuth webstore scope and [Edge Add-ons API v1.1](https://learn.microsoft.com/en-us/microsoft-edge/extensions-chromium/publish/api/using-addons-api?tabs=v1-1) credentials. Revoke unused keys. Firefox and Apple submissions stay in their respective dashboards.
