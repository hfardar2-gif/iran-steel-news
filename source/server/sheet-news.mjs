const SHEET_ID='1-lPnzJsVUSqIQqGS0a7cU5KVo1PqhywADDnuV-Dp9nc';
const GID='861513485';
export const SHEET_URL='https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/edit?gid='+GID+'#gid='+GID;
export function publishedNews(data){
 if(data.status!=='ok'||!data.table||!Array.isArray(data.table.rows))throw Error('SHEET_RESPONSE_INVALID');
 const cols=data.table.cols.map(c=>c.label),required=['News_ID','Published_Date','Source','Original_Text','Status'];
 if(required.some(key=>!cols.includes(key)))throw Error('NEWS_SHEET_SCHEMA_CHANGED');
 const out=[];
 for(const raw of data.table.rows){
  const row=Object.fromEntries(cols.map((key,i)=>[key,raw.c[i]?.f??raw.c[i]?.v??'']));
  if(row.Status!=='PUBLISHED'||!row.News_ID)continue;
  const ocr=row.OCR_Status==='APPROVED',original=String(row.Original_Text||'');
  out.push({id:String(row.News_ID),date:String(row.Published_Date),source:String(row.Source),title_fa:original.split(/\r?\n/).map(s=>s.trim()).find(Boolean)||'',content_fa:original,title_en:String(row.English_Title||''),content_en:String(row.English_Text||''),content_zh:String(row.Chinese_Text||''),categories:String(row.Category||''),products:String(row.Product_Category||''),media_type:String(row.Media_Type||''),has_image:row.Media_Status==='DOWNLOADED',original_link:String(row.Original_Link||''),ocr_fa:ocr?String(row.OCR_Persian||''):'',ocr_en:ocr?String(row.OCR_English||''):'',ocr_zh:ocr?String(row.OCR_Chinese||''):'',kind:'editorial'});
 }
 return out.slice(0,100);
}
export async function getSheetNews(){
 const url=new URL('https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/gviz/tq');
 url.search=new URLSearchParams({tqx:'out:json',gid:GID,range:'A1:W1000',headers:'1',tq:"select * where O = 'PUBLISHED' order by D desc limit 100"});
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('SHEET_HTTP_'+response.status);
 const text=await response.text();if(text.length>1500000)throw Error('SHEET_TOO_LARGE');
 const start=text.indexOf('('),end=text.lastIndexOf(')');if(start<0||end<start)throw Error('SHEET_RESPONSE_INVALID');
 const articles=publishedNews(JSON.parse(text.slice(start+1,end)));
 return {success:true,count:articles.length,articles,connection:{type:'google-sheet',name:'Iran Steel News - Database',tab:'NEWS',url:SHEET_URL,publishedOnly:true,status:'ok',checkedAt:new Date().toISOString()}};
}
