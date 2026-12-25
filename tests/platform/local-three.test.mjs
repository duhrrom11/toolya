import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

test('Backstudio loads the unmodified local three 0.170.0 module',()=>{
 const source=readFileSync('tools/baking/backstudio-pro.js','utf8');
 assert.match(source,/import\('\/assets\/vendor\/three-0\.170\.0\.module\.min\.js'\)/);
 assert.doesNotMatch(source,/import\('https?:/);
 // SHA-256 of build/three.module.min.js in the npm package three@0.170.0.
 const digest=createHash('sha256').update(readFileSync('assets/vendor/three-0.170.0.module.min.js')).digest('hex');
 assert.equal(digest,'08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7');
 assert.match(readFileSync('assets/vendor/three-0.170.0.LICENSE','utf8'),/MIT License/);
});
