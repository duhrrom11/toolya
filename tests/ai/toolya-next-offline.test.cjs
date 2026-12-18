const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../../docs/ai/prototypes/toolya-next');
test('offline lab embeds exactly the tested core and parses', async () => {
  const core = fs.readFileSync(path.join(root, 'core.mjs'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const fn of ['calculateOffer', 'scaleRecipe']) {
    const mod = await import('../../docs/ai/prototypes/toolya-next/core.mjs');
    assert.ok(script.includes(mod[fn].toString()), fn + ' differs from core');
  }
  assert.doesNotThrow(() => new vm.Script(script));
  assert.match(html, /noindex,nofollow/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|https?:\/\//i);
  assert.equal((html.match(/class="screen" id=/g)||[]).length,5);
  assert.equal((html.match(/data-design-choice="/g)||[]).length,3);
  assert.doesNotMatch(script, /\b(fetch|XMLHttpRequest|localStorage|sessionStorage|supabase)\b/);
});
test('business comparison returns conservative integer-cent prices', async () => {
  const {calculateOffer, scaleRecipe} = await import('../../docs/ai/prototypes/toolya-next/core.mjs');
  const a = {budget:8500,materials:3100,overhead:600,minutes:240,wage:2000};
  assert.equal(calculateOffer(a).minimum,11700);
  assert.equal(calculateOffer(a).actualWage,1200);
  assert.equal(calculateOffer(a).maxMinutes,144);
  assert.equal(calculateOffer({...a,minutes:144}).feasible,true);
  assert.equal(calculateOffer({...a,minutes:144,reserve:100}).remainder,-100);
  assert.equal(calculateOffer({...a,budget:100}).maxMinutes,0);
  assert.throws(()=>calculateOffer({...a,minutes:0}),RangeError);
  assert.throws(()=>calculateOffer({...a,budget:1.5}),RangeError);
  assert.ok(Math.abs(scaleRecipe(200,26,20)-118.3431952662722)<1e-8);
});
