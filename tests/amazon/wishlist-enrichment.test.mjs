import test from 'node:test';
import assert from 'node:assert/strict';
import {domainCountry,countryName,blockedSource,normalizeBlockedHosts,homepageUrl,previewTargets,parseSearchIntent,fundQuality,snapshotImage,normalizeSearch} from '../../supabase/functions/wishlist-discovery/guided-model.mjs';
import {publicAddress,renderedPageAllowed} from '../../scripts/wishlist-snapshot-worker.mjs';

test('country inference never uses the marketplace or generic domains',()=>{
 assert.equal(domainCountry('https://example.de/support'),'DE');
 assert.equal(domainCountry('https://example.co.uk/'),'GB');
 assert.equal(domainCountry('https://example.at/'),'AT');
 assert.equal(countryName('DE'),'Deutschland');
 for(const url of ['https://example.com','https://example.org','https://example.net','https://amazon.de/hz/wishlist/ls/ABC123','https://facebook.com/foo','https://example.eu'])assert.equal(domainCountry(url),'');
});
test('blocked sources include subdomains and respect exact host boundaries',()=>{
 const hosts=normalizeBlockedHosts(['https://www.example.org/page']);
 assert.equal(blockedSource('https://m.facebook.com/profile',hosts),true);
 assert.equal(blockedSource('https://sub.example.org/page',hosts),true);
 assert.equal(blockedSource('https://notexample.org',hosts),false);
});
test('homepage first, genuine Amazon target next, no social or login homepage',()=>{
 const list='https://amazon.de/hz/wishlist/ls/ABC123';
 assert.equal(homepageUrl('https://example.org/donate?a=b'),'https://example.org/');
 assert.equal(homepageUrl('https://example.org/login',{preservePath:true}),'');
 assert.equal(homepageUrl('https://instagram.com/person'),'');
 assert.deepEqual(previewTargets({source_url:'https://example.org/donate',wishlist_url:list}).map(x=>x.kind),['homepage','amazon']);
 assert.deepEqual(previewTargets({source_url:'https://facebook.com/a',wishlist_url:list}).map(x=>x.kind),['amazon']);
 assert.deepEqual(previewTargets({source_url:'https://example.org',wishlist_url:list,finder_review:{homepageDisabled:true}}).map(x=>x.kind),['amazon']);
});
test('explicit countries and quality signals remain distinct',()=>{
 assert.deepEqual(parseSearchIntent('Tierheime in Deutschland und Österreich mit öffentlichen Amazon Wunschlisten'),{terms:'Tierheime',countries:['DE','AT']});
 assert.equal(normalizeSearch({}).skipKnown,true);
 assert.equal(normalizeSearch({skipKnown:false}).skipKnown,false);
 const row={status:'new',country:'Deutschland',finder_details:{health:'public'},finder_review:{countryOrigin:'domain',profileConfirmed:true}};
 assert.equal(fundQuality(row).countryInferred,true);
 assert.equal(fundQuality(row).ready,true);
 assert.equal(fundQuality({...row,finder_review:{}}).ready,false);
});
test('snapshot payload and network checks reject unsafe input',()=>{
 assert.equal(snapshotImage('data:image/svg+xml;base64,AAAA'),'');
 assert.equal(snapshotImage('data:image/jpeg;base64,AAAA'),'');
 for(const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','192.168.1.1','::1','::ffff:127.0.0.1','fc00::1','2001:db8::1'])assert.equal(publicAddress(ip),false);
 assert.equal(publicAddress('8.8.8.8'),true);
 const page={title:'Organisation',heading:'Willkommen',text:'Information about the organisation. '.repeat(5),dialogs:[]};
 assert.equal(renderedPageAllowed(page,'homepage'),true);
 assert.equal(renderedPageAllowed({...page,dialogs:['Cookie consent']},'homepage'),false);
 assert.equal(renderedPageAllowed({...page,title:'Robot Check'},'homepage'),false);
 assert.equal(renderedPageAllowed({...page,password:true},'homepage'),false);
 assert.equal(renderedPageAllowed(page,'amazon'),false);
 assert.equal(renderedPageAllowed({...page,publicList:true},'amazon'),true);
});
