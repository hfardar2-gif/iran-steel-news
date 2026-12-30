import {getWebPrices} from './prices.mjs';
import {readImported} from './excel-import.mjs';
import {quoteStatus,csvRows} from './market-data.mjs';
export async function priceData(){
 const [web,imported]=await Promise.all([getWebPrices(),readImported()]);
 const records=[...web.records,...imported.records].map(row=>({...row,freshness:quoteStatus(row.asOf)}));
 return {success:true,records,sources:web.sources,checkedAt:web.checkedAt,spreadsheet:{connected:Boolean(imported.records.length),count:imported.records.length,filename:imported.filename||null,importedAt:imported.importedAt||null}};
}
export default async function priceAPI(request){
 if(request.method!=='GET')return Response.json({success:false,error:'METHOD_NOT_ALLOWED'},{status:405});
 const data=await priceData(),url=new URL(request.url);
 if(url.pathname.endsWith('/export')){
  const category=url.searchParams.get('category'),origin=url.searchParams.get('origin'),query=(url.searchParams.get('q')||'').toLowerCase(),recent=url.searchParams.get('recent')==='1';
  const rows=data.records.filter(r=>(!category||r.category===category)&&(!origin||r.origin===origin)&&(!recent||r.freshness==='recent')&&(!query||[r.product,r.manufacturer,r.specification].join(' ').toLowerCase().includes(query)));
  return new Response(csvRows(rows),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="steel-prices.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 return Response.json(data,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
