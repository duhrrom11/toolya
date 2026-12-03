import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {applyAdminLocale} from '../../shared/toolya/i18n/admin-dom.mjs';
import {applyEstateLocale} from '../../shared/toolya/i18n/estate-dom.mjs';
import {applyWishLocale} from '../../shared/toolya/i18n/wishes-dom.mjs';

const cases = [
 ['admin-stats-dashboard/index.html',applyAdminLocale,'#indexing-summary','aria-label','Indexierungsanträge','Indexing requests'],
 ['admin-stats-dashboard/index.html',applyAdminLocale,'#trend','aria-label','Tägliche Seitenaufrufe','Daily page views'],
 ['admin-stats-dashboard/wishlist-finder.html',applyAdminLocale,'#healthReview','aria-label','Zu prüfende Amazon-Wunschlisten','Amazon wish lists to review'],
 ['tools/estate/heirs.html',applyEstateLocale,'.estate-trustee-home','aria-label','Toolya Startseite','Toolya home'],
 ['tools/wishes/public.html',applyWishLocale,'#settingsBtn','aria-label','Einstellungen öffnen','Open settings'],
 ['tools/wishes/planner.html',applyWishLocale,'#title','placeholder','z. B. Buch','e.g. book'],
 ['tools/wishes/occasions.html',applyWishLocale,'#title','placeholder','z. B. Geburtstag','e.g. birthday']
];

for (const [page,apply,selector,attribute,de,en] of cases) {
 test(`${page}: ${selector} has localized presentation without changing the control`, async () => {
  const {document}=parseHTML(await readFile(new URL(`../../${page}`, import.meta.url),'utf8'));
  const element=document.querySelector(selector);
  assert.ok(element);
  assert.equal(element.getAttribute(attribute),de);
  const oldValue=element.value;
  apply(document,'en');
  assert.equal(element.getAttribute(attribute),en);
  assert.equal(document.querySelector(selector),element);
  assert.equal(element.value,oldValue);
  apply(document,'de');
  assert.equal(element.getAttribute(attribute),de);
 });
}
