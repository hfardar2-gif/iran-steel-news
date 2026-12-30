import {Buffer} from 'node:buffer';
import assets from './assets.mjs';
import news from '../source/netlify/functions/news.mjs';
import headlines from '../source/netlify/functions/headlines.mjs';
import prices from '../source/server/price-api.mjs';
import {importFile} from './excel-import.mjs';
import {canManage} from './access.mjs';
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
    if(!canManage(request,env))return json({success:false,error:'OWNER_ONLY'},403);
    if(request.headers.get('origin')!==url.origin)return json({success:false,error:'ORIGIN_DENIED'},403);
    if(request.headers.get('content-type')!=='application/octet-stream')return json({success:false,error:'BINARY_FILE_REQUIRED'},415);
    return json(await importFile(await limitedBody(request),url.searchParams.get('filename')||'',url.searchParams.get('commit')==='1'));
   }
   if(request.method!=='GET'&&request.method!=='HEAD')return json({success:false,error:'METHOD_NOT_ALLOWED'},405);
   if(url.pathname==='/api/session')return json({canImport:canManage(request,env)});
   if(url.pathname==='/api/news')return news(request);
   if(url.pathname==='/api/headlines')return headlines(request);
   if(url.pathname==='/api/prices'||url.pathname==='/api/prices/export')return prices(request);
   if(url.pathname==='/api/health'){
    const result=await env.DB.prepare('SELECT 1 AS available').first();
    return json({success:true,version:'1.4.2',runtime:'cloudflare-worker',build:'public-view-owner-write',storage:result?.available===1?'D1':'unavailable',laptopRequired:false,checkedAt:new Date().toISOString()});
   }
   const pathname=url.pathname==='/'?'/index.html':url.pathname,asset=assets[pathname];
   if(!asset)return new Response('Not found',{status:404,headers:safeHeaders});
   return new Response(request.method==='HEAD'?null:asset.body,{headers:{...safeHeaders,'Content-Type':asset.type}});
  }catch(error){return json({success:false,error:String(error.message).slice(0,160)},400);}
 }
};
