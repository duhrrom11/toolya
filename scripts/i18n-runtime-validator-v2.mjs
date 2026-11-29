import {createHash} from 'node:crypto';
import path from 'node:path';
import {REGISTRY, SCHEMA_VERSION, ANNOTATION_TYPE} from './i18n-runtime-register-v2.mjs';

const digest = value => createHash('sha256').update(value, 'utf8').digest('hex');
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const count = (text, needle) => text.split(needle).length - 1;
const normalized = value => value.split(path.sep).join('/');

// These checks bind evidence to this specific job's checkout. They are not a
// cryptographic attestation against a PR author who can edit the workflow itself.
export function classifyRunContext({env, head, root, resolvedWorkspace}) {
  if (env.CI !== 'true' && env.GITHUB_ACTIONS !== 'true') return {scope:'local',revision:head};
  const valid = env.CI==='true' && env.GITHUB_ACTIONS==='true' &&
    env.GITHUB_REPOSITORY==='duhrrom11/toolya' && env.GITHUB_EVENT_NAME==='pull_request' &&
    env.GITHUB_REF==='refs/pull/360/merge' && env.GITHUB_HEAD_REF==='feature/budget-full-release' &&
    env.GITHUB_JOB==='runtime-evidence-v2' && /^[0-9a-f]{40}$/.test(env.GITHUB_SHA||'') && env.GITHUB_SHA===head &&
    /^[1-9]\d*$/.test(env.GITHUB_RUN_ID||'') && /^[1-9]\d*$/.test(env.GITHUB_RUN_ATTEMPT||'') &&
    Boolean(env.GITHUB_WORKSPACE) && resolvedWorkspace===root;
  if (!valid) throw new Error('CI checkout/run metadata does not match the expected PR job');
  return {scope:'ci',revision:head,run:env.GITHUB_RUN_ID,runAttempt:env.GITHUB_RUN_ATTEMPT};
}

// Consistency check for the actual GitHub PR merge checkout. Not attestation.
export function validatePrCheckout({event,mergeParents}) {
  const pr=event?.pull_request, repo='duhrrom11/toolya';
  if(event?.number!==360 || pr?.number!==360 || pr?.head?.repo?.full_name!==repo ||
      pr?.base?.repo?.full_name!==repo || pr?.head?.ref!=='feature/budget-full-release' ||
      pr?.base?.ref!=='main' || !/^[0-9a-f]{40}$/.test(pr?.head?.sha||'') ||
      !Array.isArray(mergeParents)||mergeParents.length!==2||mergeParents[1]!==pr.head.sha)
    throw new Error('PR payload does not match merge checkout');
  return pr.head.sha;
}

// Called only on the newly created private report path after the owned child
// process exits. Cross-check the report's own Playwright metadata, not just env.
export function validateFreshRun({report, context, launchedAt, finishedAt}) {
  const start = Date.parse(report?.stats?.startTime);
  if (!Number.isFinite(launchedAt) || !Number.isFinite(finishedAt) || finishedAt<launchedAt ||
      !Number.isFinite(start) || start<launchedAt-1000 || start>finishedAt+1000 ||
      !Number.isFinite(report?.stats?.duration) || report.stats.duration<0 ||
      start+report.stats.duration>finishedAt+1000) throw new Error('Report is stale or outside the owned browser run');
  // Every recorded test must also belong to this execution window.
  const suites=[...(report.suites||[])];
  while(suites.length){
    const suite=suites.pop();
    if(!plain(suite))throw new Error('Invalid timed suite');
    suites.push(...(suite.suites||[]));
    for(const spec of suite.specs||[])for(const test of spec.tests||[])for(const result of test.results||[]){
      const testStart=Date.parse(result.startTime),duration=result.duration;
      if(!Number.isFinite(testStart)||!Number.isFinite(duration)||duration<0||
          testStart<start-1000||testStart+duration>start+report.stats.duration+1000)
        throw new Error('Test result lies outside the fresh report window');
    }
  }
  if (context.scope==='local') return;
  if (context.scope!=='ci') throw new Error('Unknown evidence context');
  const base='https://github.com/duhrrom11/toolya';
  const metadata=[report?.config?.metadata,report?.config?.projects?.[0]?.metadata];
  for (const meta of metadata) {
    if (meta?.ci?.commitHash!==context.revision || meta?.gitCommit?.hash!==context.revision ||
        meta?.ci?.commitHref!==base+'/commit/'+context.revision ||
        meta?.ci?.prHref!==base+'/pull/360' || meta?.ci?.buildHref!==base+'/actions/runs/'+context.run)
      throw new Error('Playwright report revision or CI run metadata does not match');
  }
}

// Pure validation of a report. This does NOT establish its CI provenance.
// Neither the runner nor this validator can issue trusted release evidence.
export function validateRuntimeReport({report, root, readSource, translate}) {
  const errors = [], observations = [];
  const reject = message => errors.push(message);
  const expected = new Map(REGISTRY.map(item => [item.id, item]));
  const seen = new Set();
  if (!plain(report) || !plain(report.config) || !Array.isArray(report.suites)) {
    return {ok:false, errors:['Invalid Playwright report shape'], observations:[]};
  }
  if (!path.isAbsolute(root)) throw new Error('Repository root must be absolute');
  const reportRoot = report.config.rootDir;
  const allowedRoots = [path.resolve(root), path.resolve(root, 'tests/browser')];
  if (typeof reportRoot !== 'string' || !path.isAbsolute(reportRoot) || !allowedRoots.includes(path.resolve(reportRoot))) {
    return {ok:false, errors:['Unexpected report rootDir'], observations:[]};
  }
  if (report.config.version !== '1.62.1') reject('Unexpected Playwright report version');
  const projects = report.config.projects;
  if (!Array.isArray(projects) || projects.length !== 1 || typeof projects[0]?.id !== 'string' || projects[0].retries !== 0 || projects[0].repeatEach !== 1) {
    reject('Expected exactly one Playwright project with retries disabled and repeatEach=1');
  }
  const stats = report.stats;
  if (!plain(stats) || stats.expected !== REGISTRY.length || stats.unexpected !== 0 || stats.flaky !== 0 || stats.skipped !== 0) {
    reject('Report statistics are incomplete, unexpected, flaky or skipped');
  }
  if (!Array.isArray(report.errors) || report.errors.length !== 0) reject('Report contains errors or lacks error metadata');
  const specs = [];
  function walk(suite) {
    if (!plain(suite)) { reject('Invalid suite'); return; }
    if (suite.specs !== undefined && !Array.isArray(suite.specs)) reject('Invalid specs array');
    else for (const spec of suite.specs ?? []) specs.push(spec);
    if (suite.suites !== undefined && !Array.isArray(suite.suites)) reject('Invalid nested suites array');
    else for (const child of suite.suites ?? []) walk(child);
  }
  for (const suite of report.suites) walk(suite);
  if (specs.length !== REGISTRY.length) reject('Expected exactly '+REGISTRY.length+' registered test specs');
  for (const spec of specs) {
    if (!plain(spec) || spec.ok !== true || !Array.isArray(spec.tests) || spec.tests.length !== 1) {
      reject('Invalid or unsuccessful test spec'); continue;
    }
    const test = spec.tests[0];
    if (!plain(test) || test.status !== 'expected' || test.expectedStatus !== 'passed' ||
        test.projectId !== projects?.[0]?.id || !Array.isArray(test.results) || test.results.length !== 1 ||
        test.results[0]?.status !== 'passed' || test.results[0]?.retry !== 0 ||
        !Array.isArray(test.results[0]?.errors) || test.results[0].errors.length !== 0) {
      reject('Test did not pass cleanly on first attempt: '+String(spec.title)); continue;
    }
    if (!Array.isArray(test.annotations)) { reject('Missing test annotations'); continue; }
    const notes = test.annotations.filter(note => note?.type === ANNOTATION_TYPE);
    if (notes.length !== 1) { reject('Expected exactly one V2 annotation: '+String(spec.title)); continue; }
    const resultNotes = test.results[0].annotations;
    if (!Array.isArray(resultNotes) || resultNotes.filter(note=>note?.type===ANNOTATION_TYPE).length!==1 ||
        resultNotes.find(note=>note?.type===ANNOTATION_TYPE).description!==notes[0].description) {
      reject('Passed result lacks the matching V2 annotation: '+String(spec.title)); continue;
    }
    let claim;
    try { claim = JSON.parse(notes[0].description); } catch { reject('Malformed V2 annotation'); continue; }
    if (!plain(claim) || Object.keys(claim).sort().join(',') !== 'id,schemaVersion' ||
        claim.schemaVersion !== SCHEMA_VERSION || typeof claim.id !== 'string' || !expected.has(claim.id)) {
      reject('Unknown or invalid V2 claim'); continue;
    }
    if (seen.has(claim.id)) { reject('Duplicate evidence ID: '+claim.id); continue; }
    seen.add(claim.id);
    const item = expected.get(claim.id);
    if (typeof spec.file !== 'string' || path.isAbsolute(spec.file) || spec.file.split(/[\\/]/).includes('..') ||
        normalized(path.relative(root,path.resolve(reportRoot,spec.file))) !== item.testFile || spec.title !== item.testTitle) {
      reject('Wrong test file or title: '+item.id); continue;
    }
    try {
      const source = readSource(item.file);
      if (typeof source !== 'string' || count(source,item.anchor) !== 1 ||
          !source.split(/\r?\n/)[item.line-1]?.includes(item.anchor) || !item.anchor.includes(item.de)) {
        reject('Missing, moved or ambiguous source occurrence: '+item.id); continue;
      }
      if (translate(item,item.de,'de') !== item.de || translate(item,item.de,'en') !== item.en) {
        reject('Catalogue mismatch: '+item.id); continue;
      }
      observations.push({id:item.id, file:item.file, line:item.line, handler:item.handler, kind:item.kind,
        target:item.target, de:item.de, en:item.en, testFile:item.testFile, testTitle:item.testTitle,
        anchorSha256:digest(item.anchor), sourceSha256:digest(source)});
    } catch (error) { reject('Source/catalogue verification failed: '+item.id+' ('+error.message+')'); }
  }
  for (const id of expected.keys()) if (!seen.has(id)) reject('Missing registered evidence: '+id);
  if (observations.length !== REGISTRY.length) reject('Not all registered observations were verified');
  // Atomic fail-closed: no partial acceptance if anything is wrong.
  return {ok:errors.length===0, errors, observations:errors.length ? [] : observations};
}
