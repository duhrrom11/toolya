import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {sectionTargets,mountToolSections} from '../../shared/toolya/section-navigation.mjs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const parse=p=>parseHTML(read(p)).document;
const tools=['budget','housemates','plants','moving','car','parking','meters','pet-health','loans'];
for(const slug of tools)test(slug+': accessible localized quick links point to unique existing headings',()=>{
 const doc=parse('tools/'+slug+'/index.html');const targets=sectionTargets(doc);
 assert.ok(targets.length>=3,slug);
 assert.equal(new Set(targets.map(e=>e.id)).size,targets.length);
 for(const target of targets){assert.equal(doc.querySelectorAll('[id="'+target.id+'"]').length,1);assert.ok(target.dataset.tyJumpDe);assert.ok(target.dataset.tyJumpEn)}
 for(const lang of ['de','en','de']){
  mountToolSections(doc,lang);
  const nav=doc.getElementById('ty-section-nav');assert.ok(nav);assert.equal(doc.querySelectorAll('#ty-section-nav').length,1);
  const links=[...nav.querySelectorAll('a')];assert.equal(links.length,targets.length);
  links.forEach((a,i)=>{assert.equal(a.getAttribute('href'),'#'+targets[i].id);assert.equal(a.textContent,lang==='en'?targets[i].dataset.tyJumpEn:targets[i].dataset.tyJumpDe)});
 }
});
test('new WG and garden input names are explicit and bilingual',()=>{
 for(const [path,ids] of [['tools/housemates/index.html',['mateVorname','mateNachname','mateEmail','matePhone','mateInsta','mateFb']],['tools/plants/index.html',['harvestWeightGrams','diaryText','newGalleryPhoto']]]){
  const doc=parse(path);for(const id of ids){const input=doc.getElementById(id);assert.ok(input);const label=doc.querySelector('label[for="'+id+'"]');assert.ok(label,id);assert.ok(label.textContent.trim());assert.ok(label.getAttribute('data-tool-en'))}
 }
});
const guides=['cake-pan-calculator','digital-estate','household-budget','lent-items','meter-readings','moving-boxes','parking-spot','pet-health','plant-care','publish-amazon-wishlist','roommate-organizer','toolya-dashboard','vehicle-costs'];
for(const path of [...guides.map(s=>'en/'+s+'/index.html'),'legal.html','privacy.html','en/legal.html','en/privacy.html','premium-terms.html','en/premium-terms.html','hautnah/lesefassung/index.html','en/unplugged/complete-story/index.html'])test(path+': reading navigation resolves every local heading',()=>{
 const doc=parse(path);const links=[...doc.querySelectorAll('.ty-reading-toc a')];assert.ok(links.length>=2);
 for(const link of links){const id=link.getAttribute('href').slice(1);const target=doc.getElementById(id);assert.ok(target,id);assert.equal(target.tagName,'H2');assert.equal(doc.querySelectorAll('[id="'+id+'"]').length,1)}
});
test('wishlist news uses correct DE copy',()=>{const doc=parse('tools/wishes/social.html');assert.match(doc.title,/Meine Neuigkeiten/);assert.doesNotMatch(read('tools/wishes/social.html'),/Mein Neuigkeiten|Dein Neuigkeiten/)});

test('baking navigation links control existing views with an initial pressed state',()=>{const doc=parse('tools/baking/index.html');const buttons=[...doc.querySelectorAll('button[id^="btn-tab-"][aria-controls]')];assert.equal(buttons.length,5);assert.equal(buttons.filter(b=>b.getAttribute('aria-pressed')==='true').length,1);for(const b of buttons)assert.ok(doc.getElementById(b.getAttribute('aria-controls')))});
test('estate setup guidance stays inside locked owner area and confirmation dialog has a name',()=>{const doc=parse('tools/estate/index.html');assert.ok(doc.querySelector('#owner-app[hidden] .ty-estate-setup'));assert.equal(doc.querySelectorAll('.ty-estate-setup li').length,4);const dialog=doc.getElementById('confirm-dialog');assert.ok(doc.getElementById(dialog.getAttribute('aria-labelledby')));assert.ok(doc.getElementById(dialog.getAttribute('aria-describedby')))});
for(const path of ['admin-stats-dashboard/index.html','admin-stats-dashboard/wishlist-finder.html'])test(path+': jump links remain inside authorization-gated panel',()=>{const doc=parse(path);const nav=doc.querySelector('.ty-admin-jump');assert.ok(nav.closest('#panel[hidden],#finder[hidden]'));for(const link of nav.querySelectorAll('a'))assert.ok(doc.getElementById(link.getAttribute('href').slice(1)))});
