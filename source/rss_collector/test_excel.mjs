import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {importFile,readImported} from '../server/excel-import.mjs';
// A minimal in-memory XLSX test fixture. Never served or saved as product data.
const fixture=String.raw`
import io,zipfile,sys
from xml.sax.saxutils import escape
headers=['product','price','currency','unit','asOf']
values=['QA fixture only','100','IRT','kg','2026-12-29']
sheet='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:E2"/><sheetData>'
for n,row in enumerate([headers,values],1):
 sheet+='<row r="'+str(n)+'">'
 for i,value in enumerate(row):
  ref=chr(65+i)+str(n)
  if n==2 and i==1 and len(sys.argv)>1: sheet+='<c r="'+ref+'"><f>1+1</f><v>2</v></c>'
  else: sheet+='<c r="'+ref+'" t="inlineStr"><is><t>'+escape(value)+'</t></is></c>'
 sheet+='</row>'
sheet+='</sheetData></worksheet>'
data=io.BytesIO()
with zipfile.ZipFile(data,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
 z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
 z.writestr('xl/workbook.xml','<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Prices" sheetId="1" r:id="rId1"/></sheets></workbook>')
 z.writestr('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
 z.writestr('xl/worksheets/sheet1.xml',sheet)
sys.stdout.buffer.write(data.getvalue())
`;
const buffer=execFileSync(process.env.PYTHON_EXECUTABLE||'python',['-c',fixture],{windowsHide:true});
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'fardar-price-qa-')),destination=pathToFileURL(path.join(directory,'prices.json'));
try{
 const preview=await importFile(buffer,'fixture.xlsx',false,destination);assert(preview.success);assert.equal(preview.accepted,1);assert.equal(preview.sheet,'Prices');
 assert.equal((await readImported(destination)).records.length,0);
 const applied=await importFile(buffer,'fixture.xlsx',true,destination);assert(applied.committed);assert.equal((await readImported(destination)).records[0].price,100);
 const before=await fs.readFile(destination,'utf8');
 await assert.rejects(importFile(Buffer.from('product,price,currency,unit,asOf\nBad,100,,kg,2026-12-29'),'bad.csv',true,destination),/VALIDATION_FAILED/);
 assert.equal(await fs.readFile(destination,'utf8'),before);
 const formula=execFileSync(process.env.PYTHON_EXECUTABLE||'python',['-c',fixture,'formula'],{windowsHide:true});
 await assert.rejects(importFile(formula,'formula.xlsx',false,destination),/FORMULA_NOT_ALLOWED/);
 console.log('PASS: native XLSX read, explicit preview, isolated atomic commit, invalid import retains prior data, formulas rejected; no QA rows entered product data');
}finally{await fs.rm(directory,{recursive:true,force:true});}
