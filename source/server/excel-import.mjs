import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parseCSV,validatePriceRows} from './market-data.mjs';
const DEST=new URL('../data/imported-prices.json',import.meta.url);
async function readXLSX(buffer){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.env.PYTHON_EXECUTABLE||'python',[fileURLToPath(new URL('./read_excel.py',import.meta.url))],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  let output='',size=0;const timer=setTimeout(()=>{child.kill();reject(Error('XLSX_READ_TIMEOUT'));},15000);
  child.stdout.on('data',data=>{size+=data.length;if(size>5000000){child.kill();reject(Error('SHEET_LIMIT'));}else output+=data.toString('utf8');});child.stderr.resume();
  child.on('error',()=>{clearTimeout(timer);reject(Error('PYTHON_READER_UNAVAILABLE'));});
  child.on('close',()=>{clearTimeout(timer);try{const result=JSON.parse(output);if(!result.success)throw Error(result.error||'XLSX_READ_FAILED');resolve(result);}catch(error){reject(Error(error.message.startsWith('Unexpected')?'XLSX_READ_FAILED':error.message));}});
  child.stdin.on('error',()=>{});child.stdin.end(buffer);
 });
}
export async function readImported(destination=DEST){
 try{const data=JSON.parse(await fs.readFile(destination,'utf8'));return Array.isArray(data.records)?data:{records:[]};}catch{return {records:[]};}
}
export async function importFile(buffer,filename,commit=false,destination=DEST){
 if(buffer.length>5*1024*1024)throw Error('FILE_TOO_LARGE');
 filename=path.basename(filename.replaceAll('\\','/')).slice(0,150);if(!/\.(csv|xlsx)$/i.test(filename))throw Error('XLSX_OR_CSV_REQUIRED');
 let objects,sheet;
 if(/\.xlsx$/i.test(filename)){const result=await readXLSX(buffer);objects=result.rows;sheet=result.sheet;}else objects=parseCSV(buffer.toString('utf8'));
 if(objects.length>5000)throw Error('SHEET_LIMIT');if(!objects.length)throw Error('EMPTY_SHEET');
 const result=validatePriceRows(objects,filename);
 if(commit&&result.errors.length)throw Error('VALIDATION_FAILED');
 if(commit&&!result.records.length)throw Error('NO_VALID_PRICE_ROWS');
 const importedAt=new Date().toISOString();
 if(commit){await fs.mkdir(new URL('./',destination),{recursive:true});const temp=new URL(destination.href+'.tmp');await fs.writeFile(temp,JSON.stringify({filename,sheet,importedAt,records:result.records}));await fs.rename(temp,destination);}
 return {success:result.errors.length===0,committed:commit,filename,sheet:sheet||'CSV',totalRows:result.totalRows,accepted:result.records.length,rejected:result.errors.length,errors:result.errors.slice(0,20),preview:result.records.slice(0,10),importedAt:commit?importedAt:null};
}
