const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');

function metadata(html) {
  const result = {};
  for (const tag of html.split(/<\/head>/i)[0].match(/<meta\b[^>]*>/gi) || []) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1];
    if (key && /^(og:|twitter:)/.test(key)) {
      assert.ok(!(key in result), 'Duplicate '+key);
      result[key] = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1];
    }
  }
  return result;
}

function htmlFiles(directory = '') {
  return fs.readdirSync(path.join(root,directory), {withFileTypes:true}).flatMap(entry => {
    const relative = path.posix.join(directory,entry.name);
    if (entry.isDirectory()) {
      if (['.git','node_modules'].includes(entry.name)) return [];
      return htmlFiles(relative);
    }
    return entry.isFile() && entry.name.endsWith('.html') ? [relative] : [];
  });
}

test('Public social previews use complete English metadata and descriptive images', () => {
  let count = 0;
  for (const file of htmlFiles()) {
    const m = metadata(read(file));
    if (!m['og:title']) continue;
    count++;
    assert.equal(m['og:locale'],'en_GB',file);
    assert.ok(m['og:description'],file+' og:description');
    assert.ok(m['og:image'],file+' og:image');
    assert.ok(m['og:image:alt'],file+' og:image:alt');
    assert.equal(m['twitter:title'],m['og:title'],file+' twitter:title');
    assert.equal(m['twitter:description'],m['og:description'],file+' twitter:description');
    if (m['twitter:image']) {
      assert.equal(m['twitter:image:alt'],m['og:image:alt'],file+' twitter:image:alt');
    }
  }
  assert.equal(count,85,'all public social-preview pages are covered');
  const roulette=metadata(read('en/amazon-wish-list-roulette/index.html'));
  assert.ok(roulette['og:title'],'roulette preview is covered');
  assert.ok(roulette['twitter:image:alt'],'roulette image has English text');
  assert.equal(roulette['twitter:image:alt'],roulette['og:image:alt']);
});

test('Public tool social previews use English static metadata', () => {
  for (const slug of ['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants','wishes']) {
    const m = metadata(read('tools/'+slug+'/index.html'));
    assert.equal(m['og:locale'],'en_GB',slug);
    for (const key of ['title','description']) {
      assert.ok(m['og:'+key],slug+' '+key);
      assert.equal(m['twitter:'+key],m['og:'+key],slug+' '+key);
    }
  }
  assert.equal(metadata(read('tools/wishes/public.html'))['og:title'],'Amazon wish lists of animal shelters and charities | Toolya');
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
