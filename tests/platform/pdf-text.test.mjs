import test from 'node:test';import assert from 'node:assert/strict';
const {pdfText}=await import('../../shared/toolya/pdf-export.mjs');
test('PDF text keeps Western characters and makes others readable',()=>{
 for(const same of ['Größe Ä Ö ü ß é ñ € – — „Zitat“ ‚x‘ … • ™','a\nb\tc','','=1+1'])assert.equal(pdfText(same),same);
 for(const [input,output] of [['Łódź','Lódz'],['Şeker ığ İ','Seker ig I'],['čaj Žižka','caj Žižka'],['Nguyễn','Nguyen'],['ﬁ ①','fi 1'],['e\u0301','é'],['a\u200bb','ab'],['1\u202f000','1 000'],['日本 Привет','?? ??????'],['Kuchen 🎂','Kuchen ?'],['👩‍🍳','??']])assert.equal(pdfText(input),output,input);
});
