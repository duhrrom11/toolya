import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dashboardText} from '../../shared/toolya/i18n/dashboard-copy.mjs';
// Every status a visitor can see from the two public dashboard modules has an English text.
test('cloud and shopping messages of the dashboard are available in English and switch back',()=>{
 for(const file of ['cloud-sync','unified-shopping']){
  const source=fs.readFileSync(new URL('../../dashboard/modules/'+file+'.mjs',import.meta.url),'utf8');
  const messages=[...source.matchAll(/(?:Error\(|signal\('[a-z]+', *)'([^'\n]+)'/g)].map(match=>match[1]).filter(message=>message!=='Shopping disabled');
  assert.ok(messages.length>3,file);
  for(const message of messages){const english=dashboardText(message,'en');assert.notEqual(english,message,message);assert.equal(dashboardText(english,'de'),message);}
 }
});
