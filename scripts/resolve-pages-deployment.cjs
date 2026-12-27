'use strict';
// Identify the deployed snapshot, not an old release or the candidate PR.
const fs=require('node:fs');
const api='https://api.github.com';
async function resolveDeployment({repository,token,request=fetch}){
 if(!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repository))throw Error('Invalid GitHub repository');
 const base=api+'/repos/'+repository+'/deployments';
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(token)headers.Authorization='Bearer '+token;
 const read=async url=>{
  const result=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(10_000)});
  if(!result.ok)throw Error('GitHub deployment API returned HTTP '+result.status);
  const items=await result.json();
  if(!Array.isArray(items))throw Error('Invalid GitHub deployment API response');
  return items;
 };
 const env='github-pages';
 const recent=await read(base+'?environment='+env+'&per_page=10');
 for(const item of recent){
  if(item.environment!==env||item.ref!=='main'||!/^[a-f0-9]{40}$/.test(item.sha)||!Number.isSafeInteger(item.id))continue;
  const [status]=await read(base+'/'+item.id+'/statuses?per_page=1');
  if(status?.state==='success'&&status.environment===env&&status.environment_url==='https://toolya.app/')return item.sha;
 }
 throw Error('No recent successful production Pages deployment verified');
}
module.exports={resolveDeployment};
if(require.main===module){
 resolveDeployment({repository:process.env.GITHUB_REPOSITORY,token:process.env.GH_TOKEN}).then(sha=>{
  console.log('Verified production Pages deployment:',sha);
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'sha='+sha+'\n');
 }).catch(err=>{console.error(err.message);process.exitCode=1;});
}
