// Synthetic-only fixtures for the internal premium pilot test.
// The product codes below are fictional test identifiers, never real Ko-fi
// products, and the receipt key is a fixed test value, never a real secret.
// Production reads TOOLYA_PASS_PRODUCTS and TOOLYA_RECEIPT_KEY from protected
// secret storage (see docs/PREMIUM-PILOT.md); shipped code never reads this
// file. Keep every code visibly synthetic so a test mapping can never be
// mistaken for a sales mapping.
export const testReceiptKey = 'synthetic-test-receipt-key-not-a-secret-0000';

export const syntheticCatalog = Object.freeze({
  'test-month-synthetic': 1,
  'test-halfyear-synthetic': 6,
  'test-year-synthetic': 12,
  'test-forever-synthetic': 0,
});
export const syntheticCatalogJson = JSON.stringify(syntheticCatalog);

// Canonical premium artifact names for the internal pilot test. Downloads are
// stored as <slug>.zip for all twelve tools; inline plans as <slug>.html for
// eleven of them. Estate is download-only and has no plan.
export const downloadSlugs = Object.freeze([
  'estate', 'budget', 'moving', 'baking', 'pet-health', 'plants',
  'car', 'parking', 'loans', 'wishes', 'meters', 'housemates',
]);
export const planSlugs = Object.freeze(downloadSlugs.filter((slug) => slug !== 'estate'));
