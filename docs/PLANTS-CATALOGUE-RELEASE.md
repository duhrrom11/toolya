# Plants 2.0 – catalogue release

Toolya is published by GitHub Pages from main. Do not change the hosting configuration or merge the garden PR until the reviewed static search files are tracked on the PR branch and all checks pass.

1. Run the Garden catalogue import workflow on the PR. It fetches pinned upstream snapshots, logs their checksums, validates the records, and tests the generated search files in isolated Chromium at 320 and 1440 pixels.
2. Download its garden-catalogue-review artifact from the exact successful run. Review the upstream licenses and snapshot checksums. Copy only the generated tools/plants/data/search/ files into the matching repository directory (not the full catalogue.json).
3. Stage only tools/plants/data/search/ and commit to the feature branch. The existing GitHub Pages branch deployment will serve these tracked assets together with the UI after the PR is merged. Do not add the upstream full data or arbitrary files.
4. Repeat the catalogue CI and compare the tracked search files against the reproducibly generated output. Verify the manifest, all shard files, attribution, and test results. No production writes, no automatic merge.
5. After approved release, verify HTTPS 200 for the manifest and a shard on toolya.app, compare their SHA-256 values with the release commit, and confirm the search UI without saving plant data.

The review artifact is not a deployment. Until the search files are committed, external search must fail gracefully. The 28 local profiles remain independent.

Source snapshots: OpenPlantDB 3f1ec7fb8c0e6c0c2527789093670161c9f56eb9; Wind River Greens 06c4ba1dab8dc3e65a4daf933da48da7dc1d1261. Search files contain selected name and attribution fields; IDs of conflicting records changed, identical mapped records merged. Browser metrics use isolated intercepted responses, not production network timing.
