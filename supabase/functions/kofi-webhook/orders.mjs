import { createHmac } from 'node:crypto';

// Only the service can derive lookup keys. Never forward a name, message or email to storage.
export function accountKey(secret, email) {
  if (typeof secret !== 'string' || secret.length < 32) throw Error('Missing receipt key');
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  return createHmac('sha256', secret).update('mailbox:' + email.toLowerCase()).digest('hex');
}

export function receiptKeys(secret, transaction, email) {
  if (typeof secret !== 'string' || secret.length < 32) throw Error('Missing receipt key');
  if (typeof transaction !== 'string' || !/^[a-zA-Z0-9_-]{16,128}$/.test(transaction) ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  const digest = value => createHmac('sha256', secret).update(value).digest('hex');
  return {
    mailbox: accountKey(secret,email),
    purchase: digest('purchase:' + transaction),
    proof: digest('account:' + transaction + ':' + email.toLowerCase()),
  };
}

const passPrices = new Map([[1, 5], [6, 25], [12, 50], [0, 100]]);

// The authenticated shop picker and webhook share one server-side mapping.
function catalogEntries(catalog) {
  if (!catalog || Array.isArray(catalog) || typeof catalog!=='object') throw Error('Invalid catalog');
  const entries=Object.entries(catalog),seen=new Set();
  for(const [code,months] of entries){
    if(!/^[a-zA-Z0-9_-]{1,80}$/.test(code) || !passPrices.has(months) || seen.has(months))
      throw Error('Invalid catalog');
    seen.add(months);
  }
  return entries;
}
export function shopOptions(raw) {
  return catalogEntries(JSON.parse(raw || '{}')).map(([code,months])=>({
    url:'https://ko-fi.com/s/'+code,months,price:passPrices.get(months)
  })).sort((a,b)=>a.price-b.price);
}

export function classifyShopOrder(data, secret, catalog) {
  if (data.kofi_transaction_id === '00000000-1111-2222-3333-444444444444' ||
      data.type !== 'Shop Order' || data.currency !== 'EUR' || data.is_subscription_payment !== false ||
      !Array.isArray(data.shop_items) || data.shop_items.length !== 1) return null;
  // A malformed or ambiguous catalog cannot authorize a pass. Preserve the
  // validated financial event as unmatched for operator reconciliation.
  try { catalogEntries(catalog); } catch { return null; }
  const item = data.shop_items[0];
  if (!item || ![1, '1'].includes(item.quantity) || item.variation_name ||
      typeof item.direct_link_code !== 'string' || !Object.hasOwn(catalog, item.direct_link_code)) return null;
  const months = catalog[item.direct_link_code];
  if (![1, 6, 12, 0].includes(months)) return null;
  const price = passPrices.get(months);
  // Unexpected totals including multiple products, taxes or tips require manual review.
  if (!/^\d+(?:\.\d{1,2})?$/.test(data.amount) || Number(data.amount) !== price) return null;
  const keys = receiptKeys(secret, data.kofi_transaction_id, data.email);
  return keys && { ...keys, months };
}
