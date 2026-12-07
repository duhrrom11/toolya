import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../../tools/car/index.html',import.meta.url),'utf8');
const line=source.split('\n').find(line=>line.includes('let receiptBtn = e.receipt ?'));
assert.ok(line,'vehicle receipt button template exists');
const helpers=['escapeVehicleType','carHtml','carJsArg'].map(name=>{
 const match=source.match(new RegExp(`function ${name}\\(value\\) \\{[\\s\\S]*?\\n        \\}`));
 assert.ok(match,`${name} helper exists`);
 return match[0];
}).join('\n');

function render(locale,receipt='data:image/png;base64,AAAA') {
 const expression=`(()=>{const english=${JSON.stringify(locale==='en')}; const label=(de,en)=>english?en:de; const e={receipt:${JSON.stringify(receipt)}}; ${helpers} ${line} return receiptBtn;})()`;
 return runInNewContext(expression);
}

test('vehicle receipt button and tooltip localise without modifying the receipt URL or click behavior',()=>{
 const en=render('en'),de=render('de');
 assert.match(en,/title="View receipt"/);
 assert.match(en,/>🧾 Receipt<\/button>/);
 assert.match(de,/title="Beleg anzeigen"/);
 assert.match(de,/>🧾 Beleg<\/button>/);
 for(const html of [en,de]) {
  // The receipt URL is passed as an HTML-escaped JSON string argument.
  assert.match(html,/onclick="zoomImage\(&quot;data:image\/png;base64,AAAA&quot;\)"/);
  assert.match(html,/class="px-2 py-1 bg-red-50/);
 }
 assert.equal(render('en',''), '');
 assert.equal(render('de',''), '');
});

test('vehicle receipt URL cannot break out of the inline click handler',()=>{
 const html=render('de',"x');alert(1);//\"><img src=x onerror=alert(2)>");
 assert.doesNotMatch(html,/<img/);
 assert.doesNotMatch(html,/zoomImage\('/);
 assert.match(html,/onclick="zoomImage\(&quot;x&#39;\);alert\(1\);\/\/\\&quot;&gt;&lt;img src=x onerror=alert\(2\)&gt;&quot;\)"/);
});

test('vehicle receipt translation is in the existing read-only rendering path',()=>{
 assert.match(source,/function renderApp\(\) \{\s*const english = window\.__toolyaUILocale === 'en';/);
 assert.match(source,/const label = \(de, en\) => english \? en : de;/);
 assert.doesNotMatch(line,/saveData\(|localStorage\.|\.insertAdjacentHTML\(/);
});
