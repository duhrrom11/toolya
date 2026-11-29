# Pl@ntNet activation checklist

Use only the free API account, no paid contract. The provider rejects requests above 500 daily on the free tier. Per-instance rate limits are not a global quota. Do not configure a paid key.

1. Obtain a free API key at https://my.plantnet.org/ under the Toolya operator account (one account per entity). Never put the key into Git, browser JavaScript or chat.
2. In Supabase dashboard > Edge Functions > Secrets, set PLANTNET_API_KEY. The official logo is bundled locally at tools/plants/assets/plantnet-logo.png (source: https://my.plantnet.org/images/powered-by-plantnet-light.png; 21,645 bytes; SHA-256 2e5b33be097bb04e8fbe80a9b6a84a62ab1f655a3e9221b94c446c9f4260f0f3). CI checks its hash and browser loading. Keep the scanner undeployed until the privacy notice has been reviewed and the free account key is configured. Do not hotlink a third-party image.
3. Review the controller's privacy notice, legal basis, provider role, retention and any required agreements before activation. In-app disclosure describes local JPEG re-encoding and provider query logs; no provider reference images are requested.
4. Deploy plants-identify with index.ts and handler.ts and verify_jwt=false (handler checks real user via Supabase Auth). Confirm invalid tokens are rejected. Live success test requires a licensed public reference photo and free key; never create production test users or records.
5. Rotate/revoke keys through provider/dashboard; do not log URLs containing the API key. Missing key returns 503; provider 429 stops the request. No automatic retry or paid fallback.

References: https://my.plantnet.org/terms_of_use ; https://my.plantnet.org/doc/api/identify ; https://my.plantnet.org/
