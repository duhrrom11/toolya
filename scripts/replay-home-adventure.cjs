// Exact approved homepage redesign; historical performance snapshots only.
// Validate all replaced lines and exact resulting content, never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const patch=require('../docs/home-adventure-replay.json');
const root=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&root!==process.cwd(),'isolated snapshot required');
const reverse=process.argv[3]==='--reverse';
for(const [file,ops] of Object.entries(patch)){
 const p=path.join(root,file),lines=fs.readFileSync(p,'utf8').split('\n');
 for(const op of [...ops].reverse()){
  const start=reverse?op.target:op.start,before=reverse?op.after:op.before,after=reverse?op.before:op.after;
  assert.deepEqual(lines.slice(start,start+before.length),before,file+' unexpected redesign source at '+start);
  lines.splice(start,before.length,...after);
 }
 fs.writeFileSync(p,lines.join('\n'));
}
