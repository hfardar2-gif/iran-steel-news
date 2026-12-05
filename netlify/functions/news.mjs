const upstream = 'https://script.google.com/macros/s/AKfycbx0WjiJJM6RjlJY8wLqNMyFAwCn6qpX50BsCtk6dxcxxGbyqcO1igpfN45qO7srqwHFmA/exec';
export default async (request) => {
 if (request.method !== 'GET') return new Response('Method not allowed',{status:405});
 try {
  const r=await fetch(upstream+'?limit=100',{signal:AbortSignal.timeout(20000)});
  if(!r.ok) throw Error('upstream');
  const data=await r.json();
  if(data.success!==true || !Array.isArray(data.articles)) throw Error('invalid response');
  return Response.json(data,{headers:{'Cache-Control':'public, max-age=60','Netlify-CDN-Cache-Control':'public, s-maxage=300, stale-while-revalidate=60, durable'}});
 } catch {return Response.json({success:false,message:'News temporarily unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
};
