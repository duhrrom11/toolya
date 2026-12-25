// Pinned CDN files must be rejected when their bytes differ. No real CDN request is made.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
const altered={contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:'window.__alteredLibraryRan=true;window.jspdf={jsPDF:class{save(){}}};window.QRCode=class{};window.Html5Qrcode=class{};'};

for(const [name,pattern,run] of [
 ['PDF','**/jspdf.umd.min.js',()=>exportInventoryPDF()],
 ['QR code','**/qrcodejs/1.0.0/qrcode.min.js',()=>showQrCode(7,'Muster')],
 ['scanner','**/html5-qrcode.min.js',()=>openScannerModal()]
])test(`altered ${name} library never runs and shows the retry message`,async({page})=>{
 await isolated(page,true);let requests=0;
 await page.route(pattern,route=>{requests++;return route.fulfill(altered)});
 await page.goto(origin+'/tools/moving/index.html');
 await page.evaluate(()=>{window.alert=message=>{window.mockError=message}});
 await page.evaluate(run);
 await expect.poll(()=>page.evaluate(()=>window.mockError)).toContain('erneut');
 expect(requests).toBeGreaterThan(0);
 expect(await page.evaluate(()=>window.__alteredLibraryRan)).toBeUndefined();
});
