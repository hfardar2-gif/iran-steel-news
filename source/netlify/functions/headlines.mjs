import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

export const SOURCES = Object.freeze([
  {id:'chilan',name:'چیلان',url:'https://chilanonline.com/feed/'},
  {id:'fouladban',name:'فولادبان',url:'https://fouladban.com/feed/'},
  {id:'steeliran',name:'\u0627\u0646\u062c\u0645\u0646 \u0641\u0648\u0644\u0627\u062f \u0627\u06cc\u0631\u0627\u0646',url:'https://steeliran.org/feed/'},
  {id:'irasin',name:'\u0627\u06cc\u0631\u0627\u0633\u06cc\u0646',url:'https://www.irasin.ir/rss',filterSteel:true}
]);
let cached=null, expires=0, pending=null;
const lastGood=new Map();
export function textOnly(value='') {
  return String(value).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/<[^>]+>/g,'').replace(/&(?:amp|lt|gt|quot|apos|nbsp);|&#(?:x[0-9a-f]+|[0-9]+);/gi, entity=>{
      const named={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '};
      if(named[entity.toLowerCase()])return named[entity.toLowerCase()];
      const hex=entity[2]?.toLowerCase()==='x',n=parseInt(entity.slice(hex?3:2,-1),hex?16:10);
      return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
    }).replace(/\s+/g,' ').trim();
}
function safeSourceURL(value, source) {
  try {const url=new URL(textOnly(value)),base=new URL(source.url);
    if(url.protocol!=='https:'||url.hostname.replace(/^www\./,'')!==base.hostname.replace(/^www\./,'')||url.username||url.password||url.port)return '';
    url.hash='';return url.href;
  }catch{return '';}
}
export function parseFeed(xml,source) {
  if(xml.length>1048576||/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)||!/<rss\b/i.test(xml))throw Error('INVALID_FEED');
  const result=[],seen=new Set(),field=(item,key)=>{const match=item.match(new RegExp('<'+key+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+key+'>','i'));return match?textOnly(match[1]):'';};
  for(const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
    const item=match[1],title=field(item,'title').slice(0,400),link=safeSourceURL(field(item,'link'),source),at=Date.parse(field(item,'pubDate'));
    if(!title||!link||!Number.isFinite(at)||at>Date.now()+86400000||seen.has(link))continue;
    seen.add(link);
    result.push({id:'rss-'+source.id+'-'+createHash('sha256').update(link).digest('hex').slice(0,16),
      date:new Date(at).toISOString(),source:source.name,source_id:source.id,title_fa:title,
      original_link:link,kind:'headline',products:classify(title),categories:'NEWS',has_image:false});
    if(result.length>=10)break;
  }
  return result;
}
function classify(text) {
  const rules=[['REBAR',/میلگرد/],['BILLET',/شمش/],['HRC',/ورق.*گرم/],['CRC',/ورق.*سرد/],['GI',/گالوانیزه/],['IRON_ORE',/سنگ.?آهن/],['DRI',/اسفنجی/],['PELLET',/گندله/],['SCRAP',/قراضه/],['SECTION',/تیرآهن|مقاطع/]];
  return rules.filter(([,pattern])=>pattern.test(text)).map(([code])=>code).join(',')||'GENERAL';
}
async function readLimited(response) {
  if(Number(response.headers.get('content-length'))>1048576)throw Error('FEED_TOO_LARGE');
  const reader=response.body.getReader();let size=0;const chunks=[];
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1048576){await reader.cancel();throw Error('FEED_TOO_LARGE');}chunks.push(value);}}
  finally{reader.releaseLock();}
  return Buffer.concat(chunks).toString('utf8');
}
const CACHE_ROOT=new URL('../../data/cache/',import.meta.url);
let diskLoaded=false;
async function loadDisk(){
 if(diskLoaded)return;diskLoaded=true;
 for(const source of SOURCES){
  try{const saved=JSON.parse(await fs.readFile(new URL('news-'+source.id+'.json',CACHE_ROOT),'utf8'));if(saved.id===source.id&&Array.isArray(saved.articles))lastGood.set(source.id,saved);}catch{}
 }
 if(!lastGood.has('fouladban'))try{
  const source=SOURCES.find(s=>s.id==='fouladban'),file=new URL('fouladban-feed.xml',CACHE_ROOT),stat=await fs.stat(file);
  const articles=parseFeed(await fs.readFile(file,'utf8'),source);
  if(articles.length)lastGood.set(source.id,{...source,status:'ok',checkedAt:stat.mtime.toISOString(),count:articles.length,articles,latestPublishedAt:articles.reduce((v,a)=>a.date>v?a.date:v,'')});
 }catch{}
}
async function fetchFeed(source){
 for(let attempt=0;attempt<2;attempt++){
  const response=await fetch(source.url,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(response.ok)return response;
  if(attempt===0&&[502,503,504].includes(response.status)){
   const wait=Number(response.headers.get('retry-after')||1);
   if(wait>2)throw Error('HTTP_'+response.status);
   await response.body?.cancel();await new Promise(resolve=>setTimeout(resolve,Math.max(1,wait)*1000));continue;
  }
  throw Error('HTTP_'+response.status);
 }
}
async function collect() {
  const sources=await Promise.all(SOURCES.map(async source=>{
    const checkedAt=new Date().toISOString();
    try{
      const response=await fetchFeed(source);
      if(!response.ok)throw Error('HTTP_'+response.status);
      let articles=parseFeed(await readLimited(response),source);
      if(source.filterSteel)articles=articles.filter(a=>/\u0641\u0648\u0644\u0627\u062f|\u0622\u0647\u0646|\u0645\u0639\u062f\u0646|\u06af\u0646\u062f\u0644\u0647|\u0645\u06cc\u0644\u06af\u0631\u062f|\u0627\u0646\u0631\u0698\u06cc/.test(a.title_fa));
      if(!articles.length)throw Error('NO_VALID_ITEMS');
      const result={...source,status:'ok',checkedAt,count:articles.length,latestPublishedAt:articles.reduce((latest,a)=>a.date>latest?a.date:latest,''),articles};
      lastGood.set(source.id,result);
      try{await fs.mkdir(CACHE_ROOT,{recursive:true});await fs.writeFile(new URL('news-'+source.id+'.tmp',CACHE_ROOT),JSON.stringify(result));await fs.rename(new URL('news-'+source.id+'.tmp',CACHE_ROOT),new URL('news-'+source.id+'.json',CACHE_ROOT));}catch{}
      return result;
    }catch(error){const previous=lastGood.get(source.id);return {...source,status:'unavailable',checkedAt,count:previous?.articles.length||0,error:error.message==='fetch failed'?'NETWORK_ERROR':error.message,latestPublishedAt:previous?.latestPublishedAt||null,lastSuccess:previous?.checkedAt||null,stale:Boolean(previous),articles:previous?.articles||[]};}
  }));
  const articles=sources.flatMap(s=>s.articles).sort((a,b)=>b.date.localeCompare(a.date));
  const result={success:true,articles,sources:sources.map(({articles,...source})=>source),checkedAt:new Date().toISOString()};
  if(articles.length){cached={...result,stale:sources.some(source=>source.stale)};expires=Date.now()+(sources.every(source=>source.status==='ok')?300000:30000);return cached;}
  if(cached)return {...cached,stale:true,sources:result.sources,checkedAt:result.checkedAt};
  return result;
}
export async function getHeadlines() {
  await loadDisk();
  if(cached&&Date.now()<expires)return cached;
  if(!pending)pending=collect().finally(()=>{pending=null;});
  return pending;
}
export default async function handler(request) {
  if(request.method!=='GET')return Response.json({success:false},{status:405,headers:{Allow:'GET'}});
  return Response.json(await getHeadlines(),{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
