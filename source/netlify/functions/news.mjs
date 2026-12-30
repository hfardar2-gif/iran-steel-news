import {getSheetNews} from '../../server/sheet-news.mjs';
const upstream = 'https://script.google.com/macros/s/AKfycbx0WjiJJM6RjlJY8wLqNMyFAwCn6qpX50BsCtk6dxcxxGbyqcO1igpfN45qO7srqwHFmA/exec';
export default async (request) => {
 if (request.method !== 'GET') return new Response('Method not allowed',{status:405});
 const url=new URL(request.url), image=url.searchParams.get('image');
 const noStore={'Cache-Control':'no-store'};
 try {
  if(image!==null){
   if(!/^-?\d+_\d+$/.test(image)||image.length>64)return new Response('Not found',{status:404,headers:noStore});
   const r=await fetch(upstream+'?image='+encodeURIComponent(image),{signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('upstream');
   const d=await r.json();
   if(d.success!==true||d.mime!=='image/jpeg'||typeof d.data!=='string'||d.data.length>2796204)return new Response('Not found',{status:404,headers:noStore});
   const b=Buffer.from(d.data,'base64');
   if(b.length<3||b.length>2097152||b[0]!==255||b[1]!==216||b[2]!==255)return new Response('Not found',{status:404,headers:noStore});
   return new Response(b,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=60','Netlify-CDN-Cache-Control':'public, s-maxage=60'}});
  }
  try{return Response.json(await getSheetNews(),{headers:{'Cache-Control':'public, max-age=60'}});}catch{}
  const r=await fetch(upstream+'?limit=100',{signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('upstream');
  const data=await r.json();
  if(data.success!==true||!Array.isArray(data.articles))throw Error('invalid response');
  return Response.json(data,{headers:{'Cache-Control':'public, max-age=60','Netlify-CDN-Cache-Control':'public, s-maxage=300, stale-while-revalidate=60, durable'}});
 }catch{return Response.json({success:false,message:'News temporarily unavailable'},{status:503,headers:noStore});}
};