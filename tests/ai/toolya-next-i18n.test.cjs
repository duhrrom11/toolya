const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../../docs/ai/prototypes/toolya-next/index.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const code=script.slice(0,script.indexOf('function applyStaticCopy'));
const {NEXT_LOCALE,NUMBER_LOCALE,DISPLAY_CURRENCY,NEXT_ENGLISH_COPY,NEXT_RESOURCES,copy}=vm.runInThisContext(code+'\n;({NEXT_LOCALE,NUMBER_LOCALE,DISPLAY_CURRENCY,NEXT_ENGLISH_COPY,NEXT_RESOURCES,copy})');
test('English is the source locale and the number and currency settings are independent',()=>{
 assert.match(html,/<html lang="en">/);assert.equal(NEXT_LOCALE,'en');assert.equal(NUMBER_LOCALE,'en-GB');assert.equal(DISPLAY_CURRENCY,'EUR');assert.equal(NEXT_RESOURCES.en.toolyaNext,NEXT_ENGLISH_COPY);assert.equal(Object.keys(NEXT_RESOURCES).length,1);
});
test('every explicit UI key exists and every catalogue entry is used',()=>{
 const staticKeys=[...html.matchAll(/\bdata-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map(m=>m[1]);
 const dynamicKeys=[...script.matchAll(/\bcopy\("([^"]+)"/g)].map(m=>m[1]);
 const keys=new Set([...staticKeys,...dynamicKeys]);
 assert.ok(keys.size>250);assert.deepEqual([...keys].sort(),Object.keys(NEXT_ENGLISH_COPY).sort());
 for(const k of keys)assert.ok(NEXT_ENGLISH_COPY[k].trim(),k);
});
test('interpolation leaves user-supplied language and template syntax unchanged',()=>{
 const key=Object.keys(NEXT_ENGLISH_COPY).find(k=>NEXT_ENGLISH_COPY[k].includes('{{name}}'));
 assert.ok(key);const user='Mehl {{scope}} <b>';assert.ok(copy(key,{name:user,scope:'workshop',ingredients:1,tasks:2}).includes(user));
 assert.throws(()=>copy('missing.key'),/Missing copy key/);
});
