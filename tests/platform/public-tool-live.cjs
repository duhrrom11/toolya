// Read-only live acceptance of the public entry-page SEO contract.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {parseHTML}=require('linkedom');
const origin='https://toolya.app';
const slugs=['baking','budget','car','housemates','loans','meters','moving','parking','pet-health','plants'];
const urls=slugs.map(slug=>origin+'/tools/'+slug+'/index.html');
const estate=origin+'/tools/estate/index.html';
const hasNoindex=value=>/(?:^|[\s,:;])(?:noindex|none)(?:$|[\s,;])/i.test(value||'');
async function get(url){
  assert.equal(new URL(url).origin,origin);
  const r=await fetch(url,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(25000)});
  assert.equal(r.status,200,url+' must return 200 without redirects');
  assert.equal(r.url,url);
  return r;
}
(async()=>{
  const sitemapResponse=await get(origin+'/sitemap.xml');
  const xml=await sitemapResponse.text();
  const sitemap=new Set([...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(x=>x[1].trim()));
  assert.ok(sitemap.size>=urls.length);
  for(const url of urls)assert.ok(sitemap.has(url),url+' missing in sitemap');
  assert.ok(!sitemap.has(estate),'Private estate must not be in sitemap');
  const privateResponse=await get(estate);
  const privateDoc=parseHTML(await privateResponse.text()).document;
  const privateRobots=[...privateDoc.querySelectorAll('meta[name="robots"],meta[name="googlebot"]')].map(e=>e.getAttribute('content')).join(',');
  assert.ok(hasNoindex(privateRobots)||hasNoindex(privateResponse.headers.get('x-robots-tag')),'Estate missing noindex');
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  const evidence=[];
  try{
    for(const url of urls){
      const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
      let writes=0;
      try{
        await ctx.route('**/*',route=>{
          const request=route.request(),target=new URL(request.url());
          if(target.origin!==origin)return route.abort();
          if(!['GET','HEAD'].includes(request.method())){writes++;return route.abort();}
          return route.continue();
        });
        const page=await ctx.newPage();
        const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
        assert.equal(r.status(),200,url);
        assert.equal(r.request().redirectedFrom(),null,url+' redirected');
        assert.equal(page.url(),url);
        const description=page.locator('.toolya-public-description');
        await description.waitFor({state:'visible',timeout:15000});
        const data=await page.evaluate(()=>({
          canonical:document.querySelector('link[rel="canonical"]')?.href,
          robots:[...document.querySelectorAll('meta[name="robots"],meta[name="googlebot"],meta[name="bingbot"]')].map(e=>e.content),
          description:document.querySelector('.toolya-public-description')?.innerText.trim()
        }));
        assert.equal(data.canonical,url);
        assert.ok(data.robots.some(value=>value.toLowerCase().split(/[,\s]+/).includes('index')),url+' missing index directive');
        assert.ok(data.robots.some(value=>value.toLowerCase().split(/[,\s]+/).includes('follow')),url+' missing follow directive');
        assert.ok(!data.robots.some(hasNoindex),url+' robots noindex');
        const xRobots=r.headers()['x-robots-tag']||'';
        assert.ok(!hasNoindex(xRobots),url+' header noindex');
        assert.ok(data.description.length>40,url+' public description missing');
        assert.equal(writes,0,'Unexpected same-origin write attempt');
        const row={url,status:r.status(),redirects:0,canonical:data.canonical,robots:data.robots,xRobots,inSitemap:true,publicDescriptionVisible:true,cacheControl:r.headers()['cache-control']||null};
        evidence.push(row);console.log('PUBLIC_TOOL_LIVE',JSON.stringify(row));
      }finally{await ctx.close();}
    }
  }finally{await browser.close();}
  console.log('PUBLIC_TOOL_LIVE_SUMMARY',JSON.stringify({passed:evidence.length,sitemapUrls:sitemap.size,estateNoindex:true,estateInSitemap:false}));
})().catch(error=>{console.error(error);process.exitCode=1;});
