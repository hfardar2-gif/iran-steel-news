import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import news from './netlify/functions/news.mjs';
import headlines from './netlify/functions/headlines.mjs';
import prices from './server/price-api.mjs';
import {importFile} from './server/excel-import.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url)),port=Number(process.env.PORT||8002);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
let cached=null,until=0;
const sendJSON=(res,value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
async function body(req){const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>5*1024*1024)throw Error('FILE_TOO_LARGE');chunks.push(chunk);}return Buffer.concat(chunks);}
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://'+(req.headers.host||'127.0.0.1:'+port));
  if(!['127.0.0.1','localhost'].includes(url.hostname)){sendJSON(res,{success:false,error:'HOST_DENIED'},403);return;}
  if(url.pathname==='/api/prices/import'){
   if(req.method!=='POST'){sendJSON(res,{success:false,error:'METHOD_NOT_ALLOWED'},405);return;}
   if(req.headers.origin!==url.origin){sendJSON(res,{success:false,error:'ORIGIN_DENIED'},403);return;}
   if(req.headers['content-type']!=='application/octet-stream'){sendJSON(res,{success:false,error:'BINARY_FILE_REQUIRED'},415);return;}
   const data=await body(req),result=await importFile(data,url.searchParams.get('filename')||'',url.searchParams.get('commit')==='1');sendJSON(res,result);return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
  if(['/api/news','/api/headlines','/api/prices','/api/prices/export'].includes(url.pathname)){
   let response;
   if(url.pathname.startsWith('/api/prices'))response=await prices(new Request(url));
   else if(url.pathname==='/api/headlines')response=await headlines(new Request(url));
   else if(url.searchParams.has('image'))response=await news(new Request(url));
   else{
    if(!cached||Date.now()>until){const upstream=await news(new Request(url)),text=await upstream.text();if(upstream.ok){cached=text;until=Date.now()+60000;}else{res.writeHead(upstream.status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(text);return;}}
    response=new Response(cached,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
   }
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
  if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end();return;}
  const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});res.end(req.method==='HEAD'?undefined:data);
 }catch(error){
  if(res.headersSent){res.end();return;}
  if(req.url?.startsWith('/api/'))sendJSON(res,{success:false,error:String(error.message).slice(0,100)},400);else{res.writeHead(404);res.end('Not found');}
 }
});
server.requestTimeout=35000;server.listen(port,'127.0.0.1',()=>console.log('Iran Steel Market preview: http://127.0.0.1:'+port+'/'));
