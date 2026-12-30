import {Buffer} from 'node:buffer';
import assets from './assets.mjs';
import news from '../source/netlify/functions/news.mjs';
import headlines from '../source/netlify/functions/headlines.mjs';
import prices from '../source/server/price-api.mjs';
import {importFile} from './excel-import.mjs';
import {parse} from 'parse5';
import {sourceDate,compact} from '../source/server/market-data.mjs';
globalThis.Buffer=Buffer;
const safeHeaders={'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Cache-Control':'no-store'};
const json=(value,status=200)=>Response.json(value,{status,headers:safeHeaders});
async function limitedBody(request){if(Number(request.headers.get('content-length'))>5*1024*1024)throw Error('FILE_TOO_LARGE');const reader=request.body?.getReader();if(!reader)throw Error('EMPTY_FILE');const chunks=[];let bytes=0;try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>5*1024*1024){await reader.cancel();throw Error('FILE_TOO_LARGE');}chunks.push(value);}}finally{reader.releaseLock();}return Buffer.concat(chunks);}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url);
  try{
   if(url.pathname==='/api/prices/import'){
    if(request.method!=='POST')return json({success:false,error:'METHOD_NOT_ALLOWED'},405);
    if(!request.headers.get('oai-authenticated-user-id'))return json({success:false,error:'SIGN_IN_REQUIRED'},401);
    if(request.headers.get('origin')!==url.origin)return json({success:false,error:'ORIGIN_DENIED'},403);
    if(request.headers.get('content-type')!=='application/octet-stream')return json({success:false,error:'BINARY_FILE_REQUIRED'},415);
    return json(await importFile(await limitedBody(request),url.searchParams.get('filename')||'',url.searchParams.get('commit')==='1'));
   }
   if(request.method!=='GET'&&request.method!=='HEAD')return json({success:false,error:'METHOD_NOT_ALLOWED'},405);
   if(url.pathname==='/api/news')return news(request);
   if(url.pathname==='/api/headlines')return headlines(request);
   if(url.pathname==='/api/prices'||url.pathname==='/api/prices/export')return prices(request);
   if(url.pathname==='/api/diagnostics/prices'){
    const r=await fetch('https://ahanmelal.com/rebar/ribbed-rebar-price',{headers:{Accept:'text/html'},signal:AbortSignal.timeout(18000)}),html=await r.text(),doc=parse(html);
    const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value||'',has=(n,c)=>attr(n,'class').split(/\s+/).includes(c),all=(n,f)=>{const out=[],stack=[n];while(stack.length){const x=stack.pop();if(f(x))out.push(x);for(const ch of x.childNodes||[])stack.push(ch);}return out;},text=n=>all(n,x=>x.nodeName==='#text').map(n=>n.value).join(' ');
    const groups=all(doc,n=>has(n,'filterTable')),g=groups.at(-1),p=g&&all(g,n=>has(n,'priceText')).at(-1),date=g&&all(g,n=>has(n,'updatedate')).at(-1),row=p?.parentNode,cells=row?.childNodes?.filter(n=>has(n,'td'))||[],target=cells.map(n=>attr(n,'href')).find(v=>v.startsWith('#collapse_')),detail=target&&all(g,n=>attr(n,'id')===target.slice(1))[0];
    return json({success:true,status:r.status,bytes:html.length,groupCount:groups.length,priceNodes:all(doc,n=>has(n,'priceText')).length,date:date?compact(text(date)):null,parsedDate:date?sourceDate(compact(text(date))):null,price:p?text(p):null,price2:p?attr(p,'data-price2'):null,rowClass:row?attr(row,'class'):null,headers:g?all(g,n=>has(n,'th')).reverse().slice(0,12).map(n=>compact(text(n))):[],cells:cells.map(n=>({text:compact(text(n)).slice(0,100),attributes:n.attrs})),target,detailText:detail?text(detail).slice(0,700):null,now:new Date().toISOString()});
   }
   if(url.pathname==='/api/health'){
    const result=await env.DB.prepare('SELECT 1 AS available').first();
    return json({success:true,version:'1.4.1',runtime:'cloudflare-worker',storage:result?.available===1?'D1':'unavailable',laptopRequired:false,checkedAt:new Date().toISOString()});
   }
   const pathname=url.pathname==='/'?'/index.html':url.pathname,asset=assets[pathname];
   if(!asset)return new Response('Not found',{status:404,headers:safeHeaders});
   return new Response(request.method==='HEAD'?null:asset.body,{headers:{...safeHeaders,'Content-Type':asset.type}});
  }catch(error){return json({success:false,error:String(error.message).slice(0,160)},400);}
 }
};
