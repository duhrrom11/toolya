const assert=require('node:assert/strict');
const slugs=['baking','budget','car','estate','housemates','loans','meters','moving','parking','pet-health','plants','wishes'];
const guides={
 de:['backform-rechner','haushaltsbuch','autokosten','digitaler-nachlass','wg-organisator','verliehene-dinge','zaehlerstaende','umzugskisten','parkplatz-merker','tiergesundheit','pflanzenpflege','amazon-wunschliste-veroeffentlichen'],
 en:['cake-pan-calculator','household-budget','vehicle-costs','digital-estate','roommate-organizer','lent-items','meter-readings','moving-boxes','parking-spot','pet-health','plant-care','publish-amazon-wishlist']
};
function assertDirectToolLinks(html,lang){
 assert.ok(Object.hasOwn(guides,lang),'unsupported locale');
 const sections=[...html.matchAll(/<section id="tool-guides">[\s\S]*?<\/section>/g)];
 assert.equal(sections.length,1,lang+' guide section');
 const section=sections[0][0];
 const items=[...section.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a> · <a href="\/tools\/([^/]+)\/" aria-label="([^"]+)">([^<]+)<\/a><\/li>/g)];
 assert.equal([...section.matchAll(/<li>/g)].length,12,lang+' guide items');
 assert.equal([...section.matchAll(/href="\/tools\//g)].length,12,lang+' direct tool links');
 assert.deepEqual(items.map(m=>m[3]),slugs,lang+' direct tool destinations');
 const label=lang==='de'?'Webtool öffnen':'Open web tool';
 const prefix=lang==='de'?'/':'/en/';
 for(const [i,[,href,guide,slug,accessible,visible]] of items.entries()){
  assert.equal(href,prefix+guides[lang][i]+'/',slug+' guide destination');
  assert.equal(accessible,label+': '+guide,slug+' accessible label');
  assert.equal(visible,label,slug+' visible label');
 }
}
module.exports={assertDirectToolLinks};
