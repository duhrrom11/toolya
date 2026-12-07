import test from 'node:test';
import assert from 'node:assert/strict';
import {extractHouseholdReceiptTotal as total} from '../../shared/toolya/receipt-ocr.mjs';

test('WG receipt total: explicit labels, not the first item price',()=>{
 assert.equal(total('BROT 2,50 EUR\nMILCH 1,75 EUR\nSUMME 4,25 EUR'),'4.25');
 assert.equal(total('TOTAL\n12.34 EUR'),'12.34');
 assert.equal(total('GESAMTBETRAG 1.234,56 EUR'),'1234.56');
 assert.equal(total('Grand total € 1,234.56'),'1234.56');
 assert.equal(total('SUMME 4,25\nTOTAL 4.25'),'4.25');
});
test('WG receipt total: fail closed on missing, conflicting or invalid totals',()=>{
 for(const value of [null,'','BROT 2,50 EUR','Zwischensumme 12,34','SUBTOTAL 12.34','Netto Summe 12,34','SUMME -4,25','SUMME 0,00','SUMME 1,23,45','SUMME 4,25\nTOTAL 8,25','SUMME\nBROT 2,50','TOTAL 12,34 USD','TOTAL 1.000.000,00 EUR'])assert.equal(total(value),null,String(value));
});
