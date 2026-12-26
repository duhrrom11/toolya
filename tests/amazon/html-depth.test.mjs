import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';import {Parser} from 'htmlparser2';import {parseHTML} from 'linkedom';
import {htmlTooDeep,MAX_HTML_DEPTH} from '../../supabase/functions/_shared/html-depth.mjs';import {parseList} from '../../supabase/functions/amazon-scrape/core.mjs';
test('rejects deep markup quickly, also when it is disguised',()=>{
 const start=performance.now();
 for(const html of ['<b>'.repeat(2e5),'<b></x>'.repeat(1e5),'<svg><foreignObject>'+'<b/>'.repeat(1e5),'<div>'.repeat(1e6)])assert.equal(htmlTooDeep(Parser,html),true);
 assert.ok(performance.now()-start<2000);
});
test('keeps wide pages, omitted end tags and the exact limit',()=>{
 for(const html of ['<a href=x>y</a>'.repeat(2e5),'<ul>'+'<li>x'.repeat(5e4),'<p>x'.repeat(5e4),'<svg>'+'<path/>'.repeat(5e4)+'</svg>','<img>'.repeat(5e4),'<b>'.repeat(MAX_HTML_DEPTH),''])assert.equal(htmlTooDeep(Parser,html),false,html.slice(0,20));
 assert.equal(htmlTooDeep(Parser,'<b>'.repeat(MAX_HTML_DEPTH+1)),true);
});
test('an accepted page at the limit still parses and answers queries',()=>{
 const {document}=parseHTML('<html><body>'+'<b>'.repeat(MAX_HTML_DEPTH-2)+'x</body></html>');assert.equal(document.body.textContent,'x');assert.equal(document.querySelectorAll('b').length,MAX_HTML_DEPTH-2);
});
test('real pages stay far below the limit',()=>{
 for(const file of ['index.html',...readdirSync('tools').map(name=>'tools/'+name+'/index.html')]){let html;try{html=readFileSync(file,'utf8')}catch{continue}assert.equal(htmlTooDeep(Parser,html,100),false,file)}
});
test('every function parses foreign pages through the limit',()=>{
 for(const file of ['wishlist-discovery/index.ts','wishlist-discovery/guided-actions.ts'])assert.doesNotMatch(readFileSync('supabase/functions/'+file,'utf8'),/new DOMParser/);
 assert.match(readFileSync('supabase/functions/wishlist-discovery/safe-document.ts','utf8'),/if\(htmlTooDeep\(Parser,html\)\)throw/);
 assert.throws(()=>parseList('<div>'.repeat(3000),'https://www.amazon.de/hz/wishlist/ls/ABC123'),{code:'TOO_LARGE'});
});
