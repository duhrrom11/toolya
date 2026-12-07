import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const workflow=readFileSync(new URL('../../.github/workflows/amazon-catalog.yml',import.meta.url),'utf8');
const marker='      - name: Propose verified catalog update';
const step=workflow.slice(workflow.indexOf(marker));
const shell=step.split('        run: |\n')[1].split('\n').map(line=>line.slice(10)).join('\n');
test('catalog workflow runs only on main and preserves validated artifact before proposal',()=>{
 assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
 assert.match(workflow,/pull-requests: write/);
 assert.ok(workflow.indexOf('name: Validate catalog and browser integration')<workflow.indexOf('name: Preserve validated catalog for review'));
 assert.ok(workflow.indexOf('name: Preserve validated catalog for review')<workflow.indexOf(marker));
 assert.match(shell,/git push origin "HEAD:refs\/heads\/\$branch"/);
 assert.doesNotMatch(shell,/gh pr merge|git push\s*$|--force/m);
});
function fixture(changed,extraStaged=false){
 const dir=mkdtempSync(join(tmpdir(),'toolya-catalog-proposal-'));
 try{
 const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe'});
 git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');
 execFileSync('mkdir',['-p','shared/toolya','bin'],{cwd:dir});
 writeFileSync(join(dir,'shared/toolya/amazon-catalog.json'),'{}');writeFileSync(join(dir,'other.txt'),'original');
 git('add','.');git('commit','-m','fixture');
 if(changed)writeFileSync(join(dir,'shared/toolya/amazon-catalog.json'),'{"fixture":[]}');
 if(extraStaged){writeFileSync(join(dir,'other.txt'),'changed');git('add','other.txt')}
 const actualGit=execFileSync('which',['git'],{encoding:'utf8'}).trim();
 for(const [name,script] of [['git','#!/bin/bash\nif [[ "$1" == push ]]; then printf "%s\\n" "$*" >> "$CALLS"; exit 0; fi\nexec '+actualGit+' "$@"\n'],['gh','#!/bin/bash\nprintf "gh %s\\n" "$*" >> "$CALLS"\n']]){
 const file=join(dir,'bin',name);writeFileSync(file,script);chmodSync(file,0o755)}
 const calls=join(dir,'calls'),summary=join(dir,'summary');
 writeFileSync(calls,'');writeFileSync(summary,'');
 const result=spawnSync('bash',['-c',shell],{cwd:dir,encoding:'utf8',env:{...process.env,PATH:join(dir,'bin')+':'+process.env.PATH,CALLS:calls,GITHUB_STEP_SUMMARY:summary,GITHUB_RUN_ID:'123',GITHUB_RUN_ATTEMPT:'2',GITHUB_REPOSITORY:'fixture/repo'}});
 return {status:result.status,stderr:result.stderr,calls:readFileSync(calls,'utf8'),branch:git('branch','--show-current').toString().trim(),files:git('show','--format=','--name-only','HEAD').toString().trim()};
 }finally{rmSync(dir,{recursive:true,force:true})}
}
test('unchanged catalog creates no push or PR',()=>{const r=fixture(false);assert.equal(r.status,0,r.stderr);assert.equal(r.calls,'');assert.equal(r.branch,'main')});
test('changed catalog proposes only the validated file on a unique branch',()=>{const r=fixture(true);assert.equal(r.status,0,r.stderr);assert.equal(r.branch,'automation/amazon-catalog-123-2');assert.equal(r.files,'shared/toolya/amazon-catalog.json');assert.match(r.calls,/push origin HEAD:refs\/heads\/automation\/amazon-catalog-123-2/);assert.match(r.calls,/gh pr create .*--base main --head automation\/amazon-catalog-123-2/)});
test('unexpected staged files fail before remote publication',()=>{const r=fixture(true,true);assert.notEqual(r.status,0);assert.equal(r.calls,'')});
