// Acceptance-only packages. Local modules are bundled; pinned npm: dependencies stay external.
import {mkdir,readFile,writeFile,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const root=process.cwd();
const out=path.resolve(root,'dist/calendar-edge');
const target='uwhzofttscawmpngfmws';
const names=['dashboard-calendar','dashboard-push-dispatch'];
await mkdir(out,{recursive:true});
const manifest={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),acceptanceProject:target,functions:[]};
for(const name of names){
 const dir=path.join(out,name);
 await mkdir(dir,{recursive:true});
 const entry='supabase/functions/'+name+'/index.ts';
 const temp=entry.replace(/index\.ts$/,'acceptance-build-entry.mts');
 const file=path.join(dir,'index.mjs');
 let source=await readFile(entry,'utf8');
 // Refuse to boot anywhere except the disposable acceptance project.
 source="if (Deno.env.get('SUPABASE_URL') !== 'https://"+target+".supabase.co') throw new Error('Acceptance project required');\n"+source;
 if(name==='dashboard-calendar'){
   const old="Deno.env.get(name)";
   if(!source.includes(old))throw Error('Origin configuration contract changed');
   source=source.replace(old,"(name === 'DASHBOARD_ALLOWED_ORIGIN' ? (Deno.env.get(name) ?? 'https://calendar-preview.example.invalid') : Deno.env.get(name))");
 }
 await writeFile(temp,source,{flag:'wx'});
 try{
  execFileSync('npx',['--yes','esbuild@0.25.12',temp,'--bundle','--format=esm','--platform=neutral','--target=es2022','--external:npm:*','--outfile='+file],{stdio:'inherit'});
 }finally{await unlink(temp);}
 const code=await readFile(file,'utf8');
 if(/(?:from\s*|import\s*)['"]\.{1,2}\//.test(code)||/require\(["']npm:/.test(code))throw Error('Unresolved import: '+name);
 await writeFile(path.join(dir,'deno.json'),JSON.stringify({nodeModulesDir:'auto'},null,2)+'\n');
 manifest.functions.push({name,entrypoint:name+'/index.mjs',sha256:createHash('sha256').update(code).digest('hex'),bytes:Buffer.byteLength(code),verify_jwt:false});
}
await writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
