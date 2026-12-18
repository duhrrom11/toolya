// Read-only live check for every published social preview and image asset.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const origin = 'https://toolya.app';
const useBase = process.env.TOOLYA_EXPECT_PR_BASE === '1';
const readWorking = file => fs.readFileSync(path.join(root, file), 'utf8');
const readBase = file => execFileSync('git', ['show', 'HEAD^:' + file], { cwd: root, encoding: 'utf8' });
const baseFiles = () => execFileSync('git', ['ls-tree', '-r', '-z', '--name-only', 'HEAD^'], {cwd:root,encoding:'utf8'})
  .split('\0').filter(file=>file.endsWith('.html') && !file.split('/').includes('node_modules'));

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

function metadata(html) {
  const result = {};
  const head = html.split(/<\/head>/i)[0];
  for (const tag of head.match(/<meta\b[^>]*>/gi) || []) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1];
    if (!key || !/^(og:|twitter:)/.test(key)) continue;
    assert.ok(!(key in result), 'Duplicate '+key);
    result[key] = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1] || '';
  }
  return result;
}

function assertQuality(meta,file) {
  for (const key of ['og:locale','og:title','og:description','og:image','og:image:alt','twitter:title','twitter:description']) {
    assert.ok(meta[key], file+' missing '+key);
  }
  assert.equal(meta['og:locale'],'en_GB',file+' locale');
  assert.equal(meta['twitter:title'],meta['og:title'],file+' title');
  assert.equal(meta['twitter:description'],meta['og:description'],file+' description');
  if (meta['twitter:image']) assert.equal(meta['twitter:image:alt'],meta['og:image:alt'],file+' Twitter image text');
}

function collect(files, read, strict) {
  return files.flatMap(file=>{
    const meta=metadata(read(file));
    if (!meta['og:title']) return [];
    if (strict) assertQuality(meta,file);
    else {
      // The deployed PR base may contain precisely the defect the PR repairs.
      // Report it, but compare the live response to that base, not to the fix.
      try { assertQuality(meta,file); }
      catch (error) { console.warn('SOCIAL_PREVIEW_BASE_DEFECT',file,error.message); }
    }
    const url=new URL(meta['og:url']);
    assert.equal(url.origin,origin,file+' public URL');
    const image=new URL(meta['og:image']);
    assert.equal(image.origin,origin,file+' preview image origin');
    return [{file,url:url.href,meta}];
  });
}

// Quality is always enforced on the release candidate, even in a PR.
// On a PR the HTTP reference must instead be the actual base tree.
const candidateRecords=collect(htmlFiles(),readWorking,true);
assert.equal(candidateRecords.length,83,'all public social-preview pages are covered');
assert.ok(candidateRecords.some(record=>record.file==='en/amazon-wish-list-roulette/index.html'),'roulette preview is covered');
const records=useBase ? collect(baseFiles(),readBase,false) : candidateRecords;
assert.ok(records.length>0,'nonempty live comparison inventory');

async function fetchResponse(url) {
  const target = new URL(url);
  target.searchParams.set('social-preview-audit',process.env.GITHUB_SHA || 'manual');
  return fetch(target,{redirect:'manual',cache:'no-store',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(25000)});
}

async function checkPage(record) {
  const response = await fetchResponse(record.url);
  assert.equal(response.status,200,record.url);
  const actual = metadata(await response.text());
  for (const key of ['og:locale','og:title','og:description','og:image','og:image:alt','twitter:title','twitter:description','twitter:image','twitter:image:alt']) {
    assert.equal(actual[key],record.meta[key],record.file+' live '+key);
  }
}

async function withRetry(probe) {
  const attempts = Number(process.env.TOOLYA_LIVE_RETRIES || 30);
  const delay = Number(process.env.TOOLYA_LIVE_RETRY_DELAY_MS || 5000);
  let lastError;
  for (let attempt=1; attempt<=attempts; attempt++) {
    try { await checkPage(probe); return; }
    catch (error) {
      lastError=error;
      if (attempt<attempts) await new Promise(resolve=>setTimeout(resolve,delay));
    }
  }
  throw lastError;
}

(async()=>{
  const probe=records.find(record=>record.file==='hautnah/lesefassung/index.html');
  assert.ok(probe,'published full-story page is the rollout probe');
  await withRetry(probe);
  for(let i=0;i<records.length;i+=8) await Promise.all(records.slice(i,i+8).map(withRetry));

  const imageUrls=[...new Set(records.map(record=>record.meta['og:image']))];
  for(let i=0;i<imageUrls.length;i+=8){
    await Promise.all(imageUrls.slice(i,i+8).map(async url=>{
      const response=await fetchResponse(url);
      assert.equal(response.status,200,url);
      assert.match(response.headers.get('content-type')||'',/^image\//i,url+' must be an image');
      assert.ok((await response.arrayBuffer()).byteLength>0,url+' image is empty');
    }));
  }
  console.log('SOCIAL_PREVIEW_LIVE_SUMMARY',JSON.stringify({pages:records.length,images:imageUrls.length,allMetadataMatches:true,allImagesLoad:true,comparedTo:useBase?'pr-base':'candidate',candidatePages:candidateRecords.length}));
})().catch(error=>{console.error(error);process.exitCode=1;});
