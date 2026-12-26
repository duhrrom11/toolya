import test from 'node:test';import assert from 'node:assert/strict';
const {pdfText}=await import('../../shared/toolya/pdf-export.mjs');
test('PDF text keeps Western characters and makes others readable',()=>{
 for(const same of ['Größe Ä Ö ü ß é ñ € – — „Zitat“ ‚x‘ … • ™','a\nb\tc','','=1+1'])assert.equal(pdfText(same),same);
 for(const [input,output] of [['Łódź','Lódz'],['Şeker ığ İ','Seker ig I'],['čaj Žižka','caj Žižka'],['Nguyễn','Nguyen'],['ﬁ ①','fi 1'],['e\u0301','é'],['a\u200bb','ab'],['1\u202f000','1 000'],['日本 Привет','?? ??????'],['Kuchen 🎂','Kuchen ?'],['👩‍🍳','??']])assert.equal(pdfText(input),output,input);
});
test('PDF text keeps European letters when the bundled font is there',()=>{
 for(const same of ['Łódź Şeker ığ','Nguyễn Văn Đức','Привет Мир Їжак','Ελληνικά','5 ₺ 3 ₴'])assert.equal(pdfText(same,true),same);
 assert.equal(pdfText('日本 Kuchen 🎂 Łuk',true),'?? Kuchen ? Łuk');
});
test('only text that needs it uses the bundled font, and the chosen font comes back',async()=>{
 const log=[];
 class Doc{constructor(){this.font={fontName:'helvetica',fontStyle:'bold'}}addFileToVFS(){}addFont(){}
  setFont(fontName,fontStyle){this.font={fontName,fontStyle}}getFont(){return this.font}
  text(value){log.push([value,this.font.fontName,this.font.fontStyle])}}
 const saved={window:globalThis.window,fetch:globalThis.fetch};
 const run=async ok=>{globalThis.fetch=async()=>({ok,arrayBuffer:async()=>new Uint8Array([0,1,0,0]).buffer});
  const {createExportPdf}=await import('../../shared/toolya/pdf-export.mjs?font='+ok);
  const doc=await createExportPdf('de');doc.text('Größe 5 € Š');doc.text(['Größe','Łódź']);assert.deepEqual(doc.font,{fontName:'helvetica',fontStyle:'bold'});};
 globalThis.window={jspdf:{jsPDF:Doc}};
 try{await run(true);await run(false);}finally{globalThis.window=saved.window;globalThis.fetch=saved.fetch;}
 assert.deepEqual(log,[['Größe 5 € Š','helvetica','bold'],[['Größe','Łódź'],'noto-sans','bold'],['Größe 5 € Š','helvetica','bold'],[['Größe','Lódz'],'helvetica','bold']]);
});
