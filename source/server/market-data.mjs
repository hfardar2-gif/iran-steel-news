import jalaali from 'jalaali-js';
import {createHash} from 'node:crypto';
export const digits=v=>String(v??'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
export const compact=v=>digits(v).replace(/\s+/g,' ').trim();
export function numberValue(v){
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 const s=compact(v).replace(/[,٬\s]/g,'').replace(/٫/g,'.');
 return /^\d+(\.\d+)?$/.test(s)?Number(s):null;
}
export function sourceDate(v){
 const raw=compact(v),m=raw.match(/(?:^|\D)(1[34]\d{2}|20\d{2})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s]+(?:ساعت\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
 if(!m)return null;
 let [,y,month,d,h='00',min='00',s='00']=m;y=+y;month=+month;d=+d;
 try{
  if(y<1700){if(!jalaali.isValidJalaaliDate(y,month,d))return null;const g=jalaali.toGregorian(y,month,d);y=g.gy;month=g.gm;d=g.gd;}
  if(month<1||month>12||d<1||d>new Date(Date.UTC(y,month,0)).getUTCDate()||+h>23||+min>59||+s>59)return null;
  if(/^20\d{2}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(raw)){const date=new Date(raw);return Number.isFinite(+date)?date.toISOString():null;}
  return new Date(y+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0')+'T'+h.padStart(2,'0')+':'+min+':'+s+'+03:30').toISOString();
 }catch{return null;}
}
export function quoteStatus(at,now=Date.now()){
 const t=Date.parse(at);return !Number.isFinite(t)?'undated':t>now+86400000?'future':now-t>48*3600000?'old':'recent';
}
export function stableId(...p){return createHash('sha256').update(JSON.stringify(p)).digest('hex').slice(0,24);}
export function safeHTTP(v){try{const u=new URL(String(v));return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function validatePriceRows(objects,filename){
 const records=[],errors=[],seen=new Map();
 const aliases={product:['product','نام کالا','محصول','نام محصول'],price:['price','قیمت','نرخ'],currency:['currency','واحد پول','ارز'],unit:['unit','واحد','واحد فروش'],asOf:['asOf','date','source_date','تاریخ','تاریخ قیمت','تاریخ بروزرسانی'],manufacturer:['manufacturer','تولیدکننده','کارخانه'],specification:['specification','مشخصات','سایز'],source:['source','منبع'],sourceURL:['sourceURL','source_url','لینک منبع'],tax:['tax','مالیات','ارزش افزوده'],category:['category','دسته']};
 for(let i=0;i<objects.length;i++){
  const input=objects[i],r={};for(const [key,names]of Object.entries(aliases)){const found=Object.keys(input).find(k=>names.includes(k.trim()));r[key]=found?input[found]:'';}
  const price=numberValue(r.price),at=sourceDate(r.asOf),ct=String(r.currency).trim().toUpperCase(),ut=String(r.unit).trim().toLowerCase();
  const currency=['IRT','TOMAN','تومان'].includes(ct)?'IRT':['IRR','RIAL','ریال'].includes(ct)?'IRR':null,unit=['kg','کیلوگرم','کیلو'].includes(ut)?'kg':['ton','t','تن'].includes(ut)?'ton':['piece','شاخه','عدد'].includes(ut)?'piece':null;
  const issue=[];if(!String(r.product).trim())issue.push('PRODUCT_REQUIRED');if(price===null||price<=0||price>1e12)issue.push('INVALID_PRICE');if(!currency)issue.push('EXPLICIT_IRR_OR_IRT_REQUIRED');if(!unit)issue.push('EXPLICIT_UNIT_REQUIRED');if(!at||quoteStatus(at)==='future')issue.push('INVALID_SOURCE_DATE');
  if(Object.values(r).some(v=>typeof v==='string'&&v.length>1500))issue.push('CELL_TOO_LONG');
  if(issue.length){errors.push({row:i+2,issues:issue});continue;}
  const product=String(r.product).trim(),manufacturer=String(r.manufacturer).trim(),specification=String(r.specification).trim(),id=stableId('excel',product,manufacturer,specification,currency,unit,at);
  if(seen.has(id)){if(seen.get(id)!==price)errors.push({row:i+2,issues:['CONFLICTING_DUPLICATE']});continue;}seen.set(id,price);
  records.push({id,product,manufacturer,specification,category:String(r.category||'GENERAL'),price,currency,unit,asOf:at,asOfPrecision:'file',tax:String(r.tax||'unspecified').slice(0,100),source:String(r.source||filename).slice(0,200),sourceURL:safeHTTP(r.sourceURL),origin:'excel',importFile:filename,observedAt:new Date().toISOString()});
 }
 return {records,errors,totalRows:objects.length};
}
export function csvRows(rows){
 const keys=['product','manufacturer','specification','price','currency','unit','asOf','source','sourceURL','tax','category'];
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\ufeff'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\r\n');
}
export function parseCSV(text){
 text=text.replace(/^\ufeff/,'');const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;if(cell.length>10000||rows.length>5001)throw Error('SHEET_LIMIT');}
 if(quoted)throw Error('INVALID_CSV');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);if(rows.length<2)throw Error('EMPTY_SHEET');
 const headers=rows.shift().map(s=>s.trim());if(headers.length>40||new Set(headers).size!==headers.length)throw Error('INVALID_HEADERS');if(rows.some(r=>r.length!==headers.length))throw Error('ROW_WIDTH_MISMATCH');
 return rows.map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]])));
}
