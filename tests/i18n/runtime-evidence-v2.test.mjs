import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {REGISTRY,SCHEMA_VERSION,ANNOTATION_TYPE} from '../../scripts/i18n-runtime-register-v2.mjs';
import {classifyRunContext,validateFreshRun,validateRuntimeReport,validatePrCheckout} from '../../scripts/i18n-runtime-validator-v2.mjs';

// Synthetic unit inputs only; these tests do not create real browser evidence.
const root=path.resolve('/fixture/toolya');
function fixture(){
  const sources=new Map();
  for(const item of REGISTRY){
    const lines=sources.get(item.file)||[];
    while(lines.length<item.line)lines.push('');
    lines[item.line-1]=item.anchor;
    sources.set(item.file,lines);
  }
  const report={config:{version:'1.62.1',rootDir:path.join(root,'tests/browser'),projects:[{id:'',retries:0,repeatEach:1}]},
    errors:[],stats:{expected:REGISTRY.length,unexpected:0,flaky:0,skipped:0},suites:[{suites:[{specs:REGISTRY.map(item=>({
      title:item.testTitle,file:path.basename(item.testFile),ok:true,tests:[{projectId:'',status:'expected',expectedStatus:'passed',
        annotations:[{type:ANNOTATION_TYPE,description:JSON.stringify({schemaVersion:SCHEMA_VERSION,id:item.id})}],
        results:[{status:'passed',retry:0,errors:[],annotations:[{type:ANNOTATION_TYPE,description:JSON.stringify({schemaVersion:SCHEMA_VERSION,id:item.id})}]}]}]
    }))}]}]};
  const input={root,report,readSource:file=>sources.get(file).join('\n'),translate:(item,value,lang)=>lang==='en'?item.en:value};
  const specs=report.suites[0].suites[0].specs;
  return {input,sources,report,specs,test:specs[0].tests[0],claim:specs[0].tests[0].annotations[0]};
}
function invalid(name,mutate){test(name,()=>{
  const f=fixture();mutate(f);const result=validateRuntimeReport(f.input);
  assert.equal(result.ok,false);assert.deepEqual(result.observations,[]);assert.ok(result.errors.length);
});}
test('registry has nine unique IDs and one-to-one test identities',()=>{
  assert.equal(REGISTRY.length,9);assert.equal(new Set(REGISTRY.map(x=>x.id)).size,9);
  assert.equal(new Set(REGISTRY.map(x=>x.testFile+'\n'+x.testTitle)).size,9);
  for(const item of REGISTRY){assert.ok(item.anchor.includes(item.de));assert.notEqual(item.de,item.en);assert.ok(Number.isInteger(item.line));}
});
test('complete synthetic report validates observations only, not CI provenance',()=>{
  const result=validateRuntimeReport(fixture().input);assert.equal(result.ok,true,JSON.stringify(result.errors));
  assert.equal(result.observations.length,9);
  assert.ok(result.observations.every(item=>/^[0-9a-f]{64}$/.test(item.sourceSha256)&&/^[0-9a-f]{64}$/.test(item.anchorSha256)));
  assert.equal(Object.hasOwn(result,'verified'),false);
});
invalid('reject missing report',f=>f.input.report=null);
invalid('reject report from another workspace',f=>f.report.config.rootDir='/wrong/root');
invalid('reject missing report errors metadata',f=>delete f.report.errors);
invalid('reject global Playwright error',f=>f.report.errors.push({message:'failure'}));
invalid('reject missing case',f=>f.specs.pop());
invalid('reject extra case',f=>f.specs.push(structuredClone(f.specs[0])));
invalid('reject failed spec',f=>f.specs[0].ok=false);
invalid('reject multiple test instances',f=>f.specs[0].tests.push(structuredClone(f.test)));
invalid('reject skipped test',f=>f.test.status='skipped');
invalid('reject expected failure',f=>f.test.expectedStatus='failed');
invalid('reject unexpected failure',f=>f.test.results[0].status='failed');
invalid('reject result with errors',f=>f.test.results[0].errors.push({message:'error'}));
invalid('reject retry after failure',f=>f.test.results.unshift({status:'failed',retry:0,errors:[]}));
invalid('reject retry index',f=>f.test.results[0].retry=1);
invalid('reject retries enabled in project',f=>f.report.config.projects[0].retries=1);
invalid('reject additional project',f=>f.report.config.projects.push({id:'extra',retries:0}));
invalid('reject mismatched project',f=>f.test.projectId='other');
invalid('reject flaky aggregate',f=>f.report.stats.flaky=1);
invalid('reject skipped aggregate',f=>f.report.stats.skipped=1);
invalid('reject unexpected aggregate',f=>f.report.stats.unexpected=1);
invalid('reject missing annotation',f=>f.test.annotations=[]);
invalid('reject duplicate annotation',f=>f.test.annotations.push(structuredClone(f.claim)));
invalid('reject duplicate ID across specs',f=>{const t=f.specs[1].tests[0];t.annotations[0].description=f.claim.description;t.results[0].annotations[0].description=f.claim.description;});
invalid('reject malformed annotation',f=>{f.claim.description='{';f.test.results[0].annotations[0].description='{';});
invalid('reject old schema',f=>{f.claim.description=JSON.stringify({schemaVersion:1,id:REGISTRY[0].id});f.test.results[0].annotations[0].description=f.claim.description;});
invalid('reject unknown ID',f=>{f.claim.description=JSON.stringify({schemaVersion:2,id:'unknown'});f.test.results[0].annotations[0].description=f.claim.description;});
invalid('reject self-asserted copy or provenance',f=>{f.claim.description=JSON.stringify({schemaVersion:2,id:REGISTRY[0].id,en:'fake',run:'123'});f.test.results[0].annotations[0].description=f.claim.description;});
invalid('reject wrong title',f=>f.specs[0].title+=' altered');
invalid('reject wrong test file',f=>f.specs[0].file='other.spec.cjs');
invalid('reject path traversal',f=>f.specs[0].file='../browser/'+f.specs[0].file);
invalid('reject absolute test file',f=>f.specs[0].file=path.join(root,REGISTRY[0].testFile));
invalid('reject changed German source',f=>f.sources.get(REGISTRY[0].file)[REGISTRY[0].line-1]='changed');
invalid('reject moved source',f=>f.sources.get(REGISTRY[0].file).unshift(''));
invalid('reject duplicate source anchor',f=>f.sources.get(REGISTRY[0].file).push(REGISTRY[0].anchor));
invalid('reject missing source file',f=>f.sources.delete(REGISTRY[0].file));
invalid('reject wrong English catalogue',f=>f.input.translate=(item,value,lang)=>lang==='en'?'wrong':value);
invalid('reject altered German catalogue',f=>f.input.translate=(item,value,lang)=>lang==='de'?'wrong':item.en);

invalid('reject repeatEach greater than one',f=>f.report.config.projects[0].repeatEach=2);

const revision='a'.repeat(40);
function ciFixture(){
 const env={CI:'true',GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'duhrrom11/toolya',GITHUB_EVENT_NAME:'pull_request',
   GITHUB_REF:'refs/pull/360/merge',GITHUB_HEAD_REF:'feature/budget-full-release',GITHUB_JOB:'runtime-evidence-v2',
   GITHUB_SHA:revision,GITHUB_RUN_ID:'123456',GITHUB_RUN_ATTEMPT:'2',GITHUB_WORKSPACE:root};
 return {env,head:revision,root,resolvedWorkspace:root};
}
test('local invocation never receives CI provenance',()=>assert.equal(classifyRunContext({env:{},head:revision,root}).scope,'local'));
test('complete matching CI context',()=>assert.deepEqual(classifyRunContext(ciFixture()),{scope:'ci',revision,run:'123456',runAttempt:'2'}));
for(const [name,key,value] of [
 ['wrong SHA','GITHUB_SHA','b'.repeat(40)],['wrong repository','GITHUB_REPOSITORY','other/repo'],
 ['wrong PR','GITHUB_REF','refs/pull/361/merge'],['wrong branch','GITHUB_HEAD_REF','main'],['wrong job','GITHUB_JOB','other'],
 ['wrong event','GITHUB_EVENT_NAME','push'],['missing run','GITHUB_RUN_ID',''],['invalid attempt','GITHUB_RUN_ATTEMPT','0'],
 ['not Actions','GITHUB_ACTIONS','false'],['not CI','CI','false'],['missing workspace','GITHUB_WORKSPACE','']]){
 test('reject CI context: '+name,()=>{const f=ciFixture();f.env[key]=value;assert.throws(()=>classifyRunContext(f));});
}
test('reject mismatched actual workspace',()=>assert.throws(()=>classifyRunContext({...ciFixture(),resolvedWorkspace:'/other'})));
function runFixture(){
 const context=classifyRunContext(ciFixture()),base='https://github.com/duhrrom11/toolya',report=fixture().report;
 const meta={ci:{commitHash:revision,commitHref:base+'/commit/'+revision,prHref:base+'/pull/360',buildHref:base+'/actions/runs/'+context.run},gitCommit:{hash:revision}};
 report.config.metadata=structuredClone(meta);report.config.projects[0].metadata=structuredClone(meta);
 report.stats.startTime='2026-01-01T00:00:02.000Z';report.stats.duration=1000;
 for(const spec of report.suites[0].suites[0].specs){Object.assign(spec.tests[0].results[0],{startTime:report.stats.startTime,duration:100});}
 return {report,context,launchedAt:Date.parse('2026-01-01T00:00:01.000Z'),finishedAt:Date.parse('2026-01-01T00:00:04.000Z')};
}
test('fresh report with matching revision and run metadata',()=>assert.doesNotThrow(()=>validateFreshRun(runFixture())));
for(const [name,mutate] of [
 ['stale report',f=>f.report.stats.startTime='2025-01-01T00:00:00Z'],
 ['future report',f=>f.report.stats.startTime='2027-01-01T00:00:00Z'],
 ['invalid timestamp',f=>f.report.stats.startTime='invalid'],
 ['invalid duration',f=>f.report.stats.duration=-1],
 ['duration outside run',f=>f.report.stats.duration=999999],
 ['missing CI metadata',f=>delete f.report.config.metadata],
 ['wrong report commit',f=>f.report.config.metadata.ci.commitHash='b'.repeat(40)],
 ['wrong Git metadata',f=>f.report.config.metadata.gitCommit.hash='b'.repeat(40)],
 ['wrong report run',f=>f.report.config.metadata.ci.buildHref='https://github.com/duhrrom11/toolya/actions/runs/99'],
 ['wrong report PR',f=>f.report.config.metadata.ci.prHref='https://github.com/duhrrom11/toolya/pull/361'],
 ['wrong project commit',f=>f.report.config.projects[0].metadata.ci.commitHash='b'.repeat(40)],
 ['unknown provenance scope',f=>f.context.scope='unknown']]){
 test('reject fresh-run provenance: '+name,()=>{const f=runFixture();mutate(f);assert.throws(()=>validateFreshRun(f));});
}

invalid('reject unexpected Playwright report version',f=>f.report.config.version='2.0.0');
invalid('reject missing result annotation',f=>f.test.results[0].annotations=[]);
invalid('reject mismatched result annotation',f=>f.test.results[0].annotations[0].description='{}');

function prCheckout(){
 const repo={full_name:'duhrrom11/toolya'},sha='b'.repeat(40);
 return {event:{number:360,pull_request:{number:360,head:{repo,ref:'feature/budget-full-release',sha},base:{repo:{...repo},ref:'main'}}},mergeParents:['c'.repeat(40),sha]};
}
test('PR checkout matches second merge parent',()=>assert.equal(validatePrCheckout(prCheckout()),'b'.repeat(40)));
for(const [name,mutate] of [
 ['wrong PR',f=>f.event.number=361],['fork head',f=>f.event.pull_request.head.repo.full_name='other/toolya'],
 ['wrong base',f=>f.event.pull_request.base.ref='other'],['wrong head',f=>f.event.pull_request.head.ref='other'],
 ['wrong parent',f=>f.mergeParents[1]='d'.repeat(40)],['no merge parents',f=>f.mergeParents=[]],
 ['missing PR payload',f=>delete f.event.pull_request]]){
 test('reject PR checkout: '+name,()=>{const f=prCheckout();mutate(f);assert.throws(()=>validatePrCheckout(f));});
}

for(const [name,mutate] of [
 ['stale individual result',r=>r.startTime='2025-01-01T00:00:00.000Z'],
 ['missing individual timestamp',r=>delete r.startTime],
 ['invalid individual duration',r=>r.duration=-1],
 ['individual result exceeds report',r=>r.duration=5000]]){
 test('reject fresh-run timing: '+name,()=>{const f=runFixture();mutate(f.report.suites[0].suites[0].specs[0].tests[0].results[0]);assert.throws(()=>validateFreshRun(f));});
}
