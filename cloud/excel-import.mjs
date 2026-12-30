import fs from './fs.mjs';
import {unzipSync,strFromU8} from 'fflate';
import {parseCSV,validatePriceRows} from '../source/server/market-data.mjs';
import {textOnly} from '../source/netlify/functions/headlines.mjs';
const DEST=new URL('../data/imported-prices.json',import.meta.url);
const attr=(s,key)=>(s.match(new RegExp('(?:^|\\s)'+key+'=["\']([^"\']*)["\']'))||[])[1]||'';
function readXLSX(buffer){
 let expanded=0,count=0;
 const files=unzipSync(buffer,{filter:file=>{if(++count>600||file.originalSize>10000000||(expanded+=file.originalSize)>30000000)throw Error('ZIP_LIMIT');if(/vbaproject/i.test(file.name))throw Error('MACROS_NOT_ALLOWED');return /\.xml$|\.rels$/.test(file.name);}});
 const xml=name=>{const data=files[name];if(!data)return '';const s=strFromU8(data);if(/<!\s*(DOCTYPE|ENTITY)\b/i.test(s))throw Error('XML_ENTITY_NOT_ALLOWED');return s;};
 const book=xml('xl/workbook.xml'),sheets=[...book.matchAll(/<sheet\b([^>]*?)\/?\s*>/g)];
 const sheet=sheets.find(m=>attr(m[1],'name')==='Prices')||sheets[0];if(!sheet)throw Error('EMPTY_SHEET');
 const id=attr(sheet[1],'r:id'),rel=[...xml('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*?)\/?\s*>/g)].find(m=>attr(m[1],'Id')===id);
 let target=rel?attr(rel[1],'Target'):'';if(target.startsWith('/'))target=target.slice(1);else target='xl/'+target;if(target.includes('..')||!target.startsWith('xl/worksheets/'))throw Error('INVALID_SHEET_PATH');
 const shared=[...xml('xl/sharedStrings.xml').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m=>[...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(t=>textOnly(t[1])).join(''));
 const styles=xml('xl/styles.xml'),formats=new Map([...styles.matchAll(/<numFmt\b([^>]*?)\/?\s*>/g)].map(m=>[Number(attr(m[1],'numFmtId')),attr(m[1],'formatCode')]));
 const xfs=(styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)||[])[1]||'',dateStyles=[...xfs.matchAll(/<xf\b([^>]*?)\/?\s*>/g)].map(m=>{const n=Number(attr(m[1],'numFmtId'));return (n>=14&&n<=22)||(n>=45&&n<=47)||/yy|dd/i.test(formats.get(n)||'');});
 const rows=[];
 for(const match of xml(target).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
  if(rows.length>5000)throw Error('SHEET_LIMIT');const row=[];
  for(const cell of match[1].matchAll(/<c\b([^>]*?)(?:\/\s*>|>([\s\S]*?)<\/c>)/g)){
   const attrs=cell[1],body=cell[2]||'',ref=attr(attrs,'r').match(/^[A-Z]+/)?.[0];if(!ref)throw Error('INVALID_CELL');let column=0;for(const letter of ref)column=column*26+letter.charCodeAt(0)-64;column--;if(column>=40)throw Error('SHEET_LIMIT');
   if(/<f(?:\s|>)/.test(body))throw Error('FORMULA_NOT_ALLOWED');const type=attr(attrs,'t');let value=(body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)||[])[1]||'';
   if(type==='s')value=shared[Number(value)]??'';else if(type==='inlineStr')value=[...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m=>textOnly(m[1])).join('');else if(value!==''&&type!=='str'&&type!=='b'&&type!=='e'){value=Number(value);if(dateStyles[Number(attr(attrs,'s')||0)]&&Number.isFinite(value)){const epoch=/date1904=["'](?:1|true)/.test(book)?24107:25569;value=new Date((value-epoch)*86400000).toISOString().slice(0,19);}}
   row[column]=value;
  }
  if(row.some(v=>v!==''&&v!==undefined))rows.push(row);
 }
 if(rows.length<2)throw Error('EMPTY_SHEET');const headers=rows.shift().map(v=>String(v||'').trim());if(!headers.length||headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error('INVALID_HEADERS');
 return {sheet:attr(sheet[1],'name'),rows:rows.map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]??''])))};
}
export async function readImported(){try{const data=JSON.parse(await fs.readFile(DEST,'utf8'));return Array.isArray(data.records)?data:{records:[]};}catch{return {records:[]};}}
export async function importFile(buffer,filename,commit=false){
 if(buffer.length>5*1024*1024)throw Error('FILE_TOO_LARGE');filename=filename.replaceAll('\\','/').split('/').pop().slice(0,150);if(!/\.(xlsx|csv)$/i.test(filename))throw Error('XLSX_OR_CSV_REQUIRED');
 const data=/\.xlsx$/i.test(filename)?readXLSX(buffer):{sheet:'CSV',rows:parseCSV(new TextDecoder().decode(buffer))};if(data.rows.length>5000)throw Error('SHEET_LIMIT');const result=validatePriceRows(data.rows,filename);if(commit&&result.errors.length)throw Error('VALIDATION_FAILED');if(commit&&!result.records.length)throw Error('EMPTY_SHEET');
 const importedAt=new Date().toISOString();if(commit){const temp=new URL('../data/imported-prices.tmp',import.meta.url);await fs.writeFile(temp,JSON.stringify({filename,sheet:data.sheet,importedAt,records:result.records}));await fs.rename(temp,DEST);}
 return {success:!result.errors.length,committed:commit,filename,sheet:data.sheet,totalRows:result.totalRows,accepted:result.records.length,rejected:result.errors.length,errors:result.errors.slice(0,20),preview:result.records.slice(0,10),importedAt:commit?importedAt:null};
}
export {readXLSX};
