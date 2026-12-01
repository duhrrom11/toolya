import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('calendar privacy is present in both locales',()=>{
 for(const [path,required] of [['privacy.html',[/Zugriffstoken/,/Hash/,/nicht nachträglich gelöscht/,/sieben Tagen/,/Browserberechtigung/]],['en/privacy.html',[/access token/,/hash/,/cannot be retrospectively erased/,/seven days/,/browser permission/]]]){
  const html=readFileSync(new URL('../'+path,import.meta.url),'utf8');const section=html.match(/<section id="dashboard-calendar-privacy"[\s\S]*?<\/section>/);
  assert.ok(section,path);for(const pattern of required)assert.match(section[0],pattern);
 }
});
