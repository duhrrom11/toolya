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
test('outbound landmarks reverse without changing start or destination',()=>{
 const spot={sector:'B2'};
 const route='Lift\r\n\n Door \nShop';
 assert.deepEqual(publicRouteCard(spot,'West',route,true),{entrance:'West',landmark:'Shop\nDoor\nLift',sector:'B2'});
 assert.equal(publicRouteCard(spot,'West',route).landmark,'Lift\nDoor\nShop');
 assert.equal(publicRouteCard(spot,'West','a\n'.repeat(9)),null);
 assert.equal(publicRouteCard(spot,'West','a'.repeat(181)),null);
});

test('only explicitly approved JPEGs are attached to the numbered step, never saved GPS or photo',()=>{
 const card=publicRouteCard({sector:'B2',photo:'SECRET',gps:{lat:1}},'West','Lift\nDoor\nShop',true);
 // Structural data URL fixture; real decoding and image display are checked in Chromium.
 const image='data:image/jpeg;base64,/9j/AA==';
 const html=parkingRouteHtml(card,true,[{step:1,image}]);
 assert.match(html,/Shop<img alt="Landmark photo" src="data:image\/jpeg;base64,/);
 assert.doesNotMatch(html,/SECRET|gps|https?:\/\//);
 assert.equal((html.match(/<img /g)||[]).length,1);
 assert.doesNotMatch(parkingRouteHtml(card,true),/<img /);
 for(const photos of [[{step:1,image:'https://invalid.example/photo'}],[{step:1,image:'data:image/svg+xml;base64,YQ=='}],
  [{step:1,image},{step:1,image}],[{step:9,image}]])assert.throws(()=>parkingRouteHtml(card,true,photos));
});
