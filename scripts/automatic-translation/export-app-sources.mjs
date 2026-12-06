import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {generatedAppSourceEntries} from '../../shared/toolya/i18n/generated-app-contract.mjs';

const entries=generatedAppSourceEntries();
const hash=text=>createHash('sha256').update(text,'utf8').digest('hex');
const manifest={schema:1,releaseApproved:false,sourceSha256:hash(JSON.stringify(entries)),entries:entries.map(x=>({...x,id:hash(x.source)}))};
const dest=new URL('../../test-results/generated-app-inventory/',import.meta.url);
mkdirSync(fileURLToPath(dest),{recursive:true});
writeFileSync(new URL('sources.json',dest),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({entries:entries.length,sourceSha256:manifest.sourceSha256,releaseApproved:false}));
