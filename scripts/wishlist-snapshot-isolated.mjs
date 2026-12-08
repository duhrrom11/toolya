import fs from 'node:fs/promises';
import net from 'node:net';
import assert from 'node:assert/strict';
import {proxy,capture,launchIsolatedBrowser} from './wishlist-snapshot-worker.mjs';
import {snapshotImage,sourceUrl} from '../supabase/functions/wishlist-discovery/guided-model.mjs';
const proxyUrl='http://172.30.54.2:8080';
async function denyConnect(host){
 return new Promise((resolve,reject)=>{
  const socket=net.connect(8080,'172.30.54.2',()=>socket.write('CONNECT '+host+':443 HTTP/1.1\r\nHost: '+host+':443\r\n\r\n'));
  socket.setTimeout(4000,()=>socket.destroy(Error('timeout')));
  socket.once('data',data=>{socket.destroy();try{assert.match(data.toString(),/^HTTP\/1\.1 403/);resolve();}catch(e){reject(e)}});
  socket.on('error',reject);
 });
}
async function isolation(){
 const routes=await fs.readFile('/proc/net/route','utf8');
 assert.ok(!routes.split('\n').slice(1).some(l=>l.trim().split(/\s+/)[1]==='00000000'),'Unexpected default IPv4 route');
 for(const host of ['127.0.0.1','169.254.169.254','localhost','172.30.54.1'])await denyConnect(host);
}
const mode=process.argv[2];
if(mode==='proxy'){
 const server=await proxy({host:'172.30.54.2',port:8080});
 process.on('SIGTERM',async()=>{await server.close();process.exit(0)});
}else{
 await isolation();
 const browser=await launchIsolatedBrowser(proxyUrl);
 try{
  if(mode==='self-test'){
   const page=await browser.newPage({viewport:{width:320,height:240}});
   await page.setContent('<h1>Isolated fixture</h1><p>Local fixture only.</p>');
   assert.ok(snapshotImage('data:image/jpeg;base64,'+(await page.screenshot({type:'jpeg'})).toString('base64')));
   console.log('SNAPSHOT_ISOLATION_PASS');
  }else if(mode==='capture'){
   let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>64000)throw Error('Oversized job');}
   const job=JSON.parse(input);if(!Array.isArray(job.targets)||job.targets.length>2)throw Error('Invalid targets');
   let result=null;
   for(const target of job.targets){if(!sourceUrl(target.url)||!['homepage','amazon'].includes(target.kind))continue;result=await capture(browser,target,job,proxyUrl);if(result)break;}
   console.log(JSON.stringify(result));
  }else throw Error('Invalid mode');
 }finally{await browser.close();}
}
