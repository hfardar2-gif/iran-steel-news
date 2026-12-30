import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {zipSync,strToU8} from 'fflate';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
await mkdir('outputs',{recursive:true});
await build({entryPoints:['cloud/excel-import.mjs'],outfile:'outputs/excel-test-bundle.mjs',bundle:true,format:'esm',platform:'node',plugins:[{name:'test-env',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:path.resolve('tests/cloud-env.mjs')}));}}]});
const {readXLSX}=await import('../outputs/excel-test-bundle.mjs');
const files={
 'xl/workbook.xml':'<workbook xmlns:r="r"><sheets><sheet name="Prices" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'
};
const headers=['product','price','currency','unit','asOf'],values=['Test fixture only','100','IRT','kg','2026-12-29'];
const row=(values,n)=>'<row r="'+n+'">'+values.map((v,i)=>'<c r="'+String.fromCharCode(65+i)+n+'" t="inlineStr"><is><t>'+v+'</t></is></c>').join('')+'</row>';
files['xl/worksheets/sheet1.xml']='<worksheet><sheetData>'+row(headers,1)+row(values,2)+'</sheetData></worksheet>';
const zip=()=>zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)])));
let result=readXLSX(zip());assert.equal(result.rows[0].price,'100');assert.equal(result.sheet,'Prices');
files['xl/worksheets/sheet1.xml']=files['xl/worksheets/sheet1.xml'].replace('<t>100</t>','<f>1+1</f><t>100</t>');assert.throws(()=>readXLSX(zip()),/FORMULA_NOT_ALLOWED/);
console.log('PASS: cloud XLSX import preserves schema and rejects formulas without Python');
