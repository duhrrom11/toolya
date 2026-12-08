import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../tools/budget/index.html',import.meta.url),'utf8');
test('budget savings-goal initial empty state is plain localizable text',()=>{
 const initial=html.match(/<div id="savingsGoalsGrid"[^>]*>\s*<p[^>]*>([^<]*)<\/p>/);
 assert.equal(initial?.[1],'Noch keine Sparziele angelegt.');
 assert.ok(!initial[1].includes('${'));
 assert.match(html,/function renderSavingsGoals\(\)[\s\S]*?No savings goals yet\./);
});
