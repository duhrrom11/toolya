# Local OCR assets: 5.1.1 / models 1.0.0

Unmodified package files from tesseract.js@5.1.1, tesseract.js-core@5.1.1 and @tesseract.js-data/deu and eng@1.0.0. See manifest.json for registry URLs, package SHA-512 integrity and exact file SHA-256 values. The package preflight and isolated materialization are recorded in the manifest and PR. The LSTM-only embedded-WASM SIMD and non-SIMD variants preserve upstream feature selection. The language files are the upstream default 4.0.0_best_int models, not newly trained models.

- Tesseract.js: https://github.com/naptha/tesseract.js/tree/v5.1.1 (Apache-2.0, bundled notices included).
- Tesseract.js-core: https://github.com/naptha/tesseract.js-core/tree/v5.1.1 (Apache-2.0).
- Language data: https://github.com/naptha/tessdata/tree/gh-pages, integerized Tessdata Best; source https://github.com/tesseract-ocr/tessdata_best/tree/4.0.0. The npm language packages label their metadata MIT and contain no separate license file; the upstream model-source Apache-2.0 licenses are included. No package wrapper code is redistributed.

Verify local files: `python3 scripts/verify-ocr-vendor.py`. Independently verify original package bytes: `python3 scripts/verify-ocr-vendor.py --compare-upstream`. The assets are loaded only on demand; no upload of receipt/recipe images to OCR providers. No CDN fallback. This does not constitute a general security audit or a claim that the older engine has no vulnerabilities. Model cache is disabled to avoid reusing previously externally sourced traineddata. Browser HTTP caching can still apply.

For a new version use a new versioned directory, review upstream releases/advisories and licenses, update exact package/file hashes, and run the real isolated OCR test and complete CI before deployment. Do not edit the executable bundles or models.
