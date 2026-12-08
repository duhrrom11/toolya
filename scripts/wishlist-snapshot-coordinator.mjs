// Runs on the trusted host only. No credential is passed into Docker.
import {spawnSync} from 'node:child_process';
const audience='https://toolya.app/wishlist-snapshot-renderer';
const endpoint='https://yheogmeaosuigyaxkwth.supabase.co/functions/v1/wishlist-snapshot-renderer';
const bundle=process.argv[2],seccomp=process.argv[3];
async function api(action,body={}){
 const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);url.searchParams.set('audience',audience);
 const tokenResponse=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!tokenResponse.ok)throw Error('OIDC unavailable');
 const {value}=await tokenResponse.json();
 const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+value,'Content-Type':'application/json'},body:JSON.stringify({action,...body}),redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Renderer API status '+response.status);
 return response.json();
}
await api('status');let attempted=0,saved=0;
for(let i=0;i<5;i++){
 const {job}=await api('claim');if(!job)break;attempted++;
 const name='toolya-snapshot-capture-'+i;
 const run=spawnSync('docker',['run','--rm','--init','-i','--name',name,'--network','toolya-snapshot-net','--dns','127.0.0.1','--user','pwuser','--cap-drop','ALL','--security-opt','no-new-privileges:true','--security-opt','seccomp='+seccomp,'--read-only','--tmpfs','/tmp:rw,nosuid,size=512m','--pids-limit','256','--memory','1g','--cpus','1.5','--shm-size','256m','-e','HOME=/tmp','-v',bundle+':/work:ro','-w','/work','mcr.microsoft.com/playwright:v1.65.2-noble','node','scripts/wishlist-snapshot-isolated.mjs','capture'],{input:JSON.stringify(job),encoding:'utf8',timeout:85000,maxBuffer:400000,env:{PATH:process.env.PATH,HOME:process.env.HOME}});
 let result=null;try{if(run.status===0)result=JSON.parse(run.stdout);}catch{}
 if(run.status!==0)spawnSync('docker',['rm','-f',name],{stdio:'ignore',timeout:10000});
 const state=await api('finish',{lease:job.lease,...(result||{imageData:null})});
 if(state.state==='saved')saved++;
}
console.log(JSON.stringify({attempted,saved}));
