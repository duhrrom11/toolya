const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolveDeployment}=require('../../scripts/resolve-pages-deployment.cjs');
const repository='duhrrom11/toolya',environment='github-pages';
const fixture=[
 {id:3,sha:'a'.repeat(40),ref:'feature/preview',environment},
 {id:2,sha:'b'.repeat(40),ref:'main',environment},
 {id:1,sha:'c'.repeat(40),ref:'main',environment}
];
test('does not use a preview or a not-yet-deployed main commit',async()=>{
 const urls=[];
 const sha=await resolveDeployment({repository,request:async url=>{
  urls.push(url);
  return {ok:true,json:async()=>url.includes('?environment=')?fixture:[url.includes('/2/')
   ?{state:'in_progress',environment}:{state:'success',environment,environment_url:'https://toolya.app/'}]};
 }});
 assert.equal(sha,'c'.repeat(40));
 assert.equal(urls.some(x=>x.includes('/3/')),false);
});
test('refuses to pass an unverified deployment URL',async()=>{
 await assert.rejects(resolveDeployment({repository,request:async url=>({ok:true,json:async()=>url.includes('?environment=')?fixture:[
  {state:'success',environment,environment_url:'https://preview.invalid/'}]})}),/No recent successful/);
});
