const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.join(__dirname, '../..');

test('both locales have complete native starter lists and language links', () => {
  for (const [file, link] of [['labs/erste-nacht/index.html', '/en/labs/first-night/'], ['en/labs/first-night/index.html', '/labs/erste-nacht/']]) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal((source.match(/<input type="checkbox">/g) || []).length, 9);
    assert.ok(source.includes('href="' + link + '"'));
    assert.match(source, /<fieldset><legend>/);
    assert.match(source, /href="\?example=1"/);
  }
});
test('progress counts packed and unchecked entries, including empty list', async () => {
  const { progress } = await import('../../shared/toolya/labs/first-night.mjs');
  assert.equal(progress([]), 0);
  assert.equal(progress([{ checked: true }, { checked: false }, { checked: true }]), 2);
});
