// Build only local modules; pinned npm: dependencies remain imports for the Edge runtime.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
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
 const file=path.join(dir,'index.ts');
 // esbuild resolves the complete local dependency graph; never inline secrets or remote packages.
 execFileSync('npx',['--yes','esbuild@0.25.12',entry,'--bundle','--format=esm','--platform=neutral','--target=es2022','--external:npm:*','--outfile='+file],{stdio:'inherit'});
 const code=await readFile(file,'utf8');
 if(/(?:from\s*|import\s*)['"]\.{1,2}\//.test(code))throw Error('Unresolved relative import: '+name);
 await writeFile(path.join(dir,'deno.json'),JSON.stringify({nodeModulesDir:'auto',compilerOptions:{strict:true}},null,2)+'\n');
 manifest.functions.push({name,entrypoint:name+'/index.ts',sha256:createHash('sha256').update(code).digest('hex'),bytes:Buffer.byteLength(code),verify_jwt:false});
}
await writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
