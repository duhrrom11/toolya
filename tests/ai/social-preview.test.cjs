const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
function metadata(html) {
  const result = {};
  for (const tag of html.split(/<\/head>/i)[0].match(/<meta\b[^>]*>/gi) || []) {
    const attr = key => tag.match(new RegExp('\\b'+key+'=["\']([^"\']*)["\']','i'))?.[1];
    const key = attr('property') || attr('name');
    if (key && /^(og:|twitter:)/.test(key)) {
      assert.ok(!(key in result), 'Duplicate '+key);
      result[key] = attr('content');
    }
  }
  return result;
}
test('Public tool social previews use English static metadata', () => {
  for (const slug of ['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants','wishes']) {
    const m = metadata(read('tools/'+slug+'/index.html'));
    assert.equal(m['og:locale'],'en_GB',slug);
    for (const key of ['title','description']) {
      assert.ok(m['og:'+key],slug+' '+key);
      assert.equal(m['twitter:'+key],m['og:'+key],slug+' '+key);
    }
  }
  assert.equal(metadata(read('tools/wishes/public.html'))['og:title'],'Find public Amazon wish lists by name | Toolya');
});
test('Sitemap language pairs share English social copy', () => {
  for (const entry of read('sitemap.xml').match(/<url>[\s\S]*?<\/url>/g) || []) {
    const de = entry.match(/hreflang="de" href="https:\/\/toolya\.app\/([^"]*)"/)?.[1];
    const en = entry.match(/hreflang="en" href="https:\/\/toolya\.app\/([^"]*)"/)?.[1];
    if (de === undefined || !en || (de && !de.endsWith('/')) || !en.endsWith('/')) continue;
    const a = metadata(read(de+'index.html')), b = metadata(read(en+'index.html'));
    if (!a['og:title'] && !b['og:title']) continue;
    assert.equal(a['og:locale'],'en_GB',de);
    assert.equal(b['og:locale'],'en_GB',en);
    for (const key of ['og:title','og:description']) assert.equal(a[key],b[key],de+' '+key);
  }
});
