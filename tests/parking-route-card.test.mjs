import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicRouteCard,parkingRouteHtml} from '../tools/parking/route-card.mjs';
test('uses saved section and explicit entrance only; photo and location are never included',()=>{
 const card=publicRouteCard({desc:'PRIVATE',sector:'-2 / C17',gps:{lat:1},photo:'PRIVATE PHOTO'},' Entrance A ','Lift');
 assert.deepEqual(card,{entrance:'Entrance A',landmark:'Lift',sector:'-2 / C17'});
 assert.equal(publicRouteCard({sector:''},'Door','Lift'),null);
 assert.equal(publicRouteCard({sector:'Blue'},'   ','Lift'),null);
});
test('offline directions escape text and omit empty optional landmarks',()=>{
 const html=parkingRouteHtml({sector:'-2 / C17',entrance:'<door>',landmark:''},true);
 assert.match(html,/&lt;door&gt;/);assert.match(html,/-2 \/ C17/);
 assert.doesNotMatch(html,/<door>|Look for this|https?:\/\//);
});
