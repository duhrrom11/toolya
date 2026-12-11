// Read-only live check for every published social preview and image asset.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const origin = 'https://toolya.app';
const useBase = process.env.TOOLYA_EXPECT_PR_BASE === '1';
const read = file => useBase
  ? execFileSync('git', ['show', 'HEAD^:' + file], { cwd: root, encoding: 'utf8' })
  : fs.readFileSync(path.join(root, file), 'utf8');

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

const records = htmlFiles().flatMap(file => {
  const meta = metadata(read(file));
  if (!meta['og:title']) return [];
  for (const key of ['og:locale','og:title','og:description','og:image','og:image:alt','twitter:title','twitter:description']) {
    assert.ok(meta[key], file+' missing '+key);
  }
  assert.equal(meta['og:locale'],'en_GB',file+' locale');
  assert.equal(meta['twitter:title'],meta['og:title'],file+' title');
  assert.equal(meta['twitter:description'],meta['og:description'],file+' description');
  if (meta['twitter:image']) assert.equal(meta['twitter:image:alt'],meta['og:image:alt'],file+' Twitter image text');
  const url = new URL(meta['og:url']);
  assert.equal(url.origin,origin,file+' public URL');
  const image = new URL(meta['og:image']);
  assert.equal(image.origin,origin,file+' preview image origin');
  return [{file,url:url.href,meta}];
});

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
    if (record.meta[key] !== undefined) assert.equal(actual[key],record.meta[key],record.file+' live '+key);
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
  assert.equal(records.length,82,'all public social-preview pages are covered');
  const probe=records.find(record=>record.file==='hautnah/lesefassung/index.html');
  assert.ok(probe,'published full-story page is the rollout probe');
  await withRetry(probe);
  for(let i=0;i<records.length;i+=8) await Promise.all(records.slice(i,i+8).map(checkPage));

  const imageUrls=[...new Set(records.map(record=>record.meta['og:image']))];
  for(let i=0;i<imageUrls.length;i+=8){
    await Promise.all(imageUrls.slice(i,i+8).map(async url=>{
      const response=await fetchResponse(url);
      assert.equal(response.status,200,url);
      assert.match(response.headers.get('content-type')||'',/^image\//i,url+' must be an image');
      assert.ok((await response.arrayBuffer()).byteLength>0,url+' image is empty');
    }));
  }
  console.log('SOCIAL_PREVIEW_LIVE_SUMMARY',JSON.stringify({pages:records.length,images:imageUrls.length,allMetadataMatches:true,allImagesLoad:true}));
})().catch(error=>{console.error(error);process.exitCode=1;});
