import {parse} from 'parse5';
import fs from 'node:fs/promises';
import {compact,numberValue,sourceDate,quoteStatus,stableId} from './market-data.mjs';
const ROOT=new URL('../data/cache/',import.meta.url);
export const PRICE_SOURCES=[
 {id:'ahanmelal-rebar',name:'آهن ملل · میلگرد',category:'REBAR',url:'https://ahanmelal.com/rebar/ribbed-rebar-price'},
 {id:'ahanmelal-hrc',name:'آهن ملل · ورق سیاه',category:'HRC',url:'https://ahanmelal.com/steel-sheet/steel-black-sheet-price'},
 {id:'ahanmelal-gi',name:'آهن ملل · گالوانیزه',category:'GI',url:'https://ahanmelal.com/steel-sheet/galvanized-sheet-price'}
];
let cached=null,expires=0,pending=null;
const attr=(node,key)=>node.attrs?.find(a=>a.name===key)?.value||'';
const has=(node,cls)=>attr(node,'class').split(/\s+/).includes(cls);
function nodes(root,test){const out=[],stack=[root];while(stack.length){const n=stack.pop();if(test(n))out.push(n);for(let i=(n.childNodes?.length||0)-1;i>=0;i--)stack.push(n.childNodes[i]);}return out;}
const text=node=>nodes(node,n=>n.nodeName==='#text').map(n=>n.value).join(' ');
export function parsePricePage(html,source,observedAt=new Date().toISOString()){
 if(html.length>3000000)throw Error('SOURCE_TOO_LARGE');
 const document=parse(html),groups=nodes(document,n=>has(n,'filterTable')),records=[],seen=new Set();
 if(!groups.length)throw Error('PRICE_SCHEMA_CHANGED');
 for(const group of groups){
  const dateNode=nodes(group,n=>has(n,'updatedate'))[0],dateText=compact(dateNode?text(dateNode):''),at=sourceDate(dateText);
  if(!at||quoteStatus(at)==='future')continue;
  const image=nodes(group,n=>n.tagName==='img'&&attr(n,'alt'))[0],manufacturer=compact(attr(image||{},'alt')||attr(group,'data-table-title'));
  const headerRow=nodes(group,n=>has(n,'tr')&&(n.childNodes||[]).some(c=>has(c,'th')))[0];
  const headers=(headerRow?.childNodes||[]).filter(n=>has(n,'th')).map(n=>compact(text(n)));
  const normalHeader=value=>compact(value).replace(/[\s\u200c():]/g,'');
  const column=label=>headers.findIndex(h=>normalHeader(h).includes(normalHeader(label)));
  const link=nodes(group,n=>has(n,'h2titleproduct'))[0],groupLink=attr(link||{},'href'),sourceURL=groupLink.startsWith('https://ahanmelal.com/')?groupLink:source.url;
  for(const priceNode of nodes(group,n=>has(n,'priceText'))){
   let row=priceNode.parentNode;while(row&&!has(row,'tr'))row=row.parentNode;if(!row)continue;
   const cells=(row.childNodes||[]).filter(n=>has(n,'td'));
   const productIndex=headers.findIndex(h=>normalHeader(h).startsWith('نوع')||normalHeader(h)==='نامکالا');
   const productCell=cells[productIndex>=0?productIndex:0],product=compact(productCell?text(productCell):'');
   const specification=headers.map((h,i)=>/حالت|آنالیز|ابعاد|عرض|سایز/.test(h)&&cells[i]?compact(text(cells[i])):'').filter(Boolean).join(' \u00b7 ');
   const target=cells.map(n=>attr(n,'href')).find(value=>value.startsWith('#collapse_'))||'';
   const detail=target?nodes(group,n=>attr(n,'id')===target.slice(1))[0]:null;
   const labelNode=detail?nodes(detail,n=>has(n,'th'))[0]:null,valueNode=detail?nodes(detail,n=>has(n,'td'))[0]:null;
   const detailLabels=(labelNode?.childNodes||[]).filter(n=>n.tagName==='span').map(n=>compact(text(n)).replace(/\s*:\s*$/,''));
   const detailValues=(valueNode?.childNodes||[]).filter(n=>n.tagName==='span').map(n=>compact(text(n)));
   const lookup=label=>detailValues[detailLabels.findIndex(s=>s.includes(label))]||'';
   const inline=label=>{const i=column(label);return i>=0&&cells[i]?compact(text(cells[i])):'';};
   const rawUnit=inline('واحد')||lookup('واحد'),delivery=inline('بارگیری')||lookup('بارگیری'),rawDate=inline('به روز')||lookup('به روز'),rowDate=sourceDate(rawDate);
   const unit=rawUnit==='\u06a9\u06cc\u0644\u0648\u06af\u0631\u0645'?'kg':rawUnit==='\u062a\u0646'?'ton':['\u0634\u0627\u062e\u0647','\u0639\u062f\u062f'].includes(rawUnit)?'piece':null;
   if(!unit)continue;
   const price=numberValue(text(priceNode)),taxInclusivePrice=numberValue(attr(priceNode,'data-price'));
   if(!product||price===null||price<=0||price>1e12||price!==numberValue(attr(priceNode,'data-price2')))continue;
   const chart=nodes(row,n=>attr(n,'onclick').includes('showChart'))[0],chartId=attr(chart||{},'onclick').match(/showChart\(['"]([^'"]+)['"]\)/)?.[1];
   const id=stableId(source.id,target||chartId||[attr(group,'id'),product,specification,delivery,price].join('|'));if(seen.has(id))continue;seen.add(id);
   records.push({id,product,manufacturer,specification:specification+(delivery?' \u00b7 '+delivery:''),delivery,category:source.category,price,taxInclusivePrice,currency:'IRT',unit,tax:'excluded',asOf:rowDate||at,asOfPrecision:rowDate?'row':'table',sourceDateRaw:rowDate?rawDate:dateText,source:source.name,sourceURL,origin:'web',observedAt});
  }
 }
 if(!records.length)throw Error('NO_VALID_PRICE_ROWS');return records;
}
async function boundedText(response){
 if(Number(response.headers.get('content-length'))>3000000)throw Error('SOURCE_TOO_LARGE');
 let n=0;const chunks=[];for await(const chunk of response.body){n+=chunk.length;if(n>3000000)throw Error('SOURCE_TOO_LARGE');chunks.push(chunk);}return Buffer.concat(chunks).toString('utf8');
}
async function collectPrices(){
 const results=await Promise.all(PRICE_SOURCES.map(async source=>{
  const checkedAt=new Date().toISOString(),file=new URL(source.id+'.json',ROOT);
  try{
   const response=await fetch(source.url,{signal:AbortSignal.timeout(18000),redirect:'error',headers:{Accept:'text/html'}});
   if(!response.ok)throw Error('HTTP_'+response.status);
   const records=parsePricePage(await boundedText(response),source,checkedAt);
   const result={...source,status:'ok',checkedAt,count:records.length,records};
   await fs.mkdir(ROOT,{recursive:true});await fs.writeFile(new URL(source.id+'.tmp',ROOT),JSON.stringify(result));await fs.rename(new URL(source.id+'.tmp',ROOT),file);
   return result;
  }catch(error){
   let old=null;try{old=JSON.parse(await fs.readFile(file,'utf8'));}catch{}
   return {...source,status:old?'cached':'unavailable',checkedAt,lastSuccess:old?.checkedAt||null,error:error.message,count:old?.records.length||0,records:old?.records||[]};
  }
 }));
 const result={success:true,records:results.flatMap(s=>s.records),sources:results.map(({records,...source})=>source),checkedAt:new Date().toISOString()};
 cached=result;expires=Date.now()+(results.every(s=>s.status==='ok')?300000:60000);return result;
}
export async function getWebPrices(){
 if(cached&&Date.now()<expires)return cached;
 if(!pending)pending=collectPrices().finally(()=>pending=null);return pending;
}
