// Standalone diagnostic/evidence runner. Does not read or write the strict audit.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {REGISTRY, SCHEMA_VERSION} from './i18n-runtime-register-v2.mjs';
import {classifyRunContext,validateFreshRun,validateRuntimeReport,validatePrCheckout} from './i18n-runtime-validator-v2.mjs';

const root = fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const outDir = path.join(root,'test-results/i18n-runtime-v2');
const git = (...args) => {
  const result = spawnSync('git',args,{cwd:root,encoding:'utf8'});
  if (result.error || result.status !== 0) throw new Error('Git check failed: '+args[0]);
  return result.stdout.trim();
};
const clean = () => git('status','--porcelain=v1','--untracked-files=normal') === '';
const files = [...new Set(REGISTRY.flatMap(item=>[item.file,item.testFile]))];
const escapeRegex = value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const readSource = file=>{
  const absolute=path.resolve(root,file);
  if(!absolute.startsWith(root+path.sep)||fs.realpathSync(absolute)!==absolute||!fs.statSync(absolute).isFile())
    throw new Error('Unexpected source path: '+file);
  return fs.readFileSync(absolute,'utf8');
};
const trackedFiles=[...files,'scripts/i18n-runtime-register-v2.mjs','scripts/i18n-runtime-validator-v2.mjs','scripts/i18n-runtime-parallel-v2.mjs','playwright.config.cjs','playwright.runtime-v2.config.cjs','package.json','package-lock.json','shared/toolya/i18n/admin-copy.mjs','shared/toolya/i18n/wishes-copy.mjs','.github/workflows/i18n-runtime-parallel-v2.yml'];
const sha256=value=>createHash('sha256').update(value).digest('hex');
const fingerprints=()=>JSON.stringify(trackedFiles.map(file=>[file,sha256(readSource(file))]));
const summary = {schemaVersion:SCHEMA_VERSION,scope:'parallel-only',
  gateModified:false,trustBoundary:'pr-controlled-diagnostic-not-release-evidence',classification:'not-verified',revision:null,run:null,
  runAttempt:null,verified:[],observations:[],errors:[]};
let temporary,outputReady=false;
function assertOutput(){
  for(const directory of [path.join(root,'test-results'),outDir])
    if(fs.realpathSync(directory)!==directory||!fs.statSync(directory).isDirectory())throw new Error('Unsafe evidence output directory');
}
function prepareOutput(){
  for(const directory of [path.join(root,'test-results'),outDir]){
    fs.mkdirSync(directory,{recursive:true});
    if(fs.realpathSync(directory)!==directory||!fs.statSync(directory).isDirectory())throw new Error('Unsafe evidence output directory');
  }
  for(const file of ['summary.json','playwright-report.sanitized.json'])fs.rmSync(path.join(outDir,file),{force:true});
  outputReady=true;
}
try {
  prepareOutput();
  if (process.argv.length !== 2) throw new Error('No external reports or runner arguments are accepted');
  const head = git('rev-parse','HEAD');
  summary.revision = head;
  const context=classifyRunContext({env:process.env,head,root,
    resolvedWorkspace:process.env.GITHUB_WORKSPACE?fs.realpathSync(process.env.GITHUB_WORKSPACE):null});
  const candidateJob=context.scope==='ci';
  if (candidateJob) {
    if (!clean()) throw new Error('CI checkout must be clean before the browser run');
    git('ls-files','--error-unmatch','--',...trackedFiles);
    summary.run=context.run; summary.runAttempt=context.runAttempt;
    const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
    summary.prHead=validatePrCheckout({event,mergeParents:git('show','-s','--format=%P','HEAD').split(' ')});
  }
  // Local worktrees may contain the applied but uncommitted patch; no CI claim
  // is issued for them. All registered sources/tests must remain unchanged.
  const before=fingerprints();
  const checkUnchanged=()=>{
    if(git('rev-parse','HEAD')!==head || fingerprints()!==before || (candidateJob&&!clean()))
      throw new Error('Checkout changed during the evidence run');
  };
  temporary=fs.mkdtempSync(path.join(os.tmpdir(),'toolya-runtime-v2-'));
  const reportPath=path.join(temporary,'fresh-playwright-report.json');
  const grep='(?:^|\\s)(?:'+REGISTRY.map(item=>escapeRegex(item.testTitle)).join('|')+')$';
  const testFiles=[...new Set(REGISTRY.map(item=>item.testFile))].map(escapeRegex);
  const cli=path.join(root,'node_modules/playwright/cli.js');
  if (!fs.existsSync(cli)) throw new Error('Playwright is not installed; run npm ci first');
  const launchedAt=Date.now();
  const result=spawnSync(process.execPath,[cli,'test','--config=playwright.runtime-v2.config.cjs',
    '--reporter=json','--retries=0','--repeat-each=1','--workers=1','--forbid-only','--grep',grep,...testFiles],{
    cwd:root,stdio:'inherit',env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_FILE:reportPath}
  });
  const finishedAt=Date.now();
  if (result.error || result.status!==0) throw new Error('Browser run did not complete successfully');
  if (!fs.existsSync(reportPath)||fs.realpathSync(reportPath)!==reportPath||!fs.statSync(reportPath).isFile()) throw new Error('Fresh Playwright JSON report missing or unsafe');
  checkUnchanged();
  const raw=fs.readFileSync(reportPath);
  const report=JSON.parse(raw.toString('utf8'));
  validateFreshRun({report,context,launchedAt,finishedAt});
  summary.rawReportSha256=sha256(raw);
  const {adminText}=await import(pathToFileURL(path.join(root,'shared/toolya/i18n/admin-copy.mjs')));
  const {wishesText}=await import(pathToFileURL(path.join(root,'shared/toolya/i18n/wishes-copy.mjs')));
  const validation=validateRuntimeReport({report,root,readSource,
    translate:(item,value,lang)=>item.id.startsWith('admin.')?adminText(value,lang):wishesText(value,lang)});
  if (!validation.ok) {
    summary.errors.push(...validation.errors);
    throw new Error('V2 report failed validation');
  }
  checkUnchanged();
  // Keep the accepted report fields needed for independent review, but omit
  // Playwright's automatic gitDiff, author email, stdout and attachments.
  const minimalMetadata=meta=>({ci:meta?.ci?{commitHash:meta.ci.commitHash,commitHref:meta.ci.commitHref,
    prHref:meta.ci.prHref,buildHref:meta.ci.buildHref}:undefined,gitCommit:meta?.gitCommit?{hash:meta.gitCommit.hash}:undefined});
  const minimalSuite=suite=>({title:suite.title,file:suite.file,suites:(suite.suites||[]).map(minimalSuite),
    specs:(suite.specs||[]).map(spec=>({title:spec.title,file:spec.file,line:spec.line,ok:spec.ok,
      tests:spec.tests.map(t=>({status:t.status,expectedStatus:t.expectedStatus,projectId:t.projectId,annotations:t.annotations,
        results:t.results.map(r=>({status:r.status,retry:r.retry,errors:r.errors,duration:r.duration,startTime:r.startTime,annotations:r.annotations}))}))}))});
  const sanitized={config:{version:report.config.version,rootDir:report.config.rootDir,metadata:minimalMetadata(report.config.metadata),
    projects:report.config.projects.map(p=>({id:p.id,retries:p.retries,repeatEach:p.repeatEach,metadata:minimalMetadata(p.metadata)}))},
    suites:report.suites.map(minimalSuite),stats:report.stats,errors:report.errors};
  assertOutput();
  const exported=JSON.stringify(sanitized,null,2)+'\n';
  fs.writeFileSync(path.join(outDir,'playwright-report.sanitized.json'),exported,{flag:'wx'});
  summary.sanitizedReportSha256=sha256(exported);
  summary.observations=validation.observations;
  // The PR controls this runner, tests and workflow. Never emit trusted release claims.
  summary.classification=candidateJob?'parallel-ci-candidate':'local-diagnostic-only';
  summary.verified=[];
} catch(error) {
  summary.errors.push(error.message);
  summary.verified=[];
  delete summary.rawReportSha256;
  delete summary.sanitizedReportSha256;
  summary.observations=[];
  summary.classification='not-verified';
  process.exitCode=1;
} finally {
  if(temporary)fs.rmSync(temporary,{recursive:true,force:true});
  if(outputReady){
  assertOutput();
  // Prevent a previous report from being retained after a failed validation/run.
  if(summary.classification==='not-verified')fs.rmSync(path.join(outDir,'playwright-report.sanitized.json'),{force:true});
  fs.writeFileSync(path.join(outDir,'summary.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
  }
  console.log('V2 runtime evidence: '+summary.classification+' ('+summary.verified.length+' CI claims, '+summary.observations.length+' observations)');
  for(const error of summary.errors)console.error(error);
}
