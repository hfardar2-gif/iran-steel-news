(()=>{
const $=id=>document.getElementById(id),locale=()=>document.documentElement.lang,language=()=>locale()==='fa'?0:locale()==='en'?1:2;
const t=(fa,en,zh)=>[fa,en,zh][language()],num=value=>new Intl.NumberFormat(locale(),{maximumFractionDigits:2}).format(value);
const node=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};
let records=[],sources=[],spreadsheet={},checked='',loading=false,failed=false,page=1,previewed=null,uploading=false;
const labels={
'owner-login':['ورود مدیریت','Owner sign-in','所有者登录'],
'price-kicker':['قیمت و داده‌های بازار','MARKET PRICES & DATA','市场价格与数据'],'price-title':['تابلوی قیمت محصولات فولادی','Steel product prices','钢铁产品价格'],
'price-refresh':['به‌روزرسانی قیمت‌ها','Refresh prices','刷新价格'],'price-note':['قیمت پیشنهادی فروشنده با واحد و مالیات مشخص؛ تاریخ هر قیمت از ردیف منبع یا با برچسب از جدول گرفته می‌شود. نرخ‌های قدیمی برچسب دارند.','Supplier quotes with explicit currency, units and tax basis. Dates come from each source row, or the table when labelled; older quotes are marked.','供应商报价明确标注币种、单位及税务口径。日期来自来源表，旧报价有标记。'],
'price-total-label':['قیمت ثبت‌شده','Available quotes','可用报价'],'price-fresh-label':['دارای تاریخ ۴۸ ساعت اخیر','Dated within 48 hours','日期在48小时内'],'excel-total-label':['ردیف فایل قیمت','Connected spreadsheet rows','已连接的表格行'],
'price-search-label':['جست‌وجوی محصول یا کارخانه','Product or producer','产品或生产商'],'price-category-label':['گروه محصول','Product group','产品类别'],'price-origin-label':['مسیر داده','Data connection','数据连接'],'price-fresh-only':['فقط ۴۸ ساعت اخیر','Last 48 hours only','仅最近48小时'],'price-export':['دریافت CSV برای اکسل','Download Excel-compatible CSV','下载Excel兼容CSV'],
'price-th-product':['کالا و مشخصات','Product & specification','产品及规格'],'price-th-price':['قیمت','Price','价格'],'price-th-unit':['واحد قیمت','Quote unit','报价单位'],'price-th-tax':['مالیات','Tax','税务口径'],'price-th-date':['تاریخ قیمت','Source quote date','来源报价日期'],'price-th-source':['منبع','Source','来源'],
'price-prev':['قبلی','Previous','上一页'],'price-next':['بعدی','Next','下一页'],
'excel-title':['اتصال فایل اکسل و پیش‌نمایش داده‌ها','Connect a spreadsheet & preview data','连接表格并预览数据'],
'excel-note':['فایل XLSX یا CSV را انتخاب کنید؛ ابتدا پیش‌نمایش را بررسی و سپس ثبت کنید. اطلاعات معتبر جایگزین آخرین فایل واردشده می‌شود. قیمت، واحد پول، واحد فروش و تاریخ باید مشخص باشند.','Choose XLSX or CSV, preview, then apply. A valid file replaces the last imported file. Price, currency, sales unit and source date are required.','选择XLSX或CSV，预览后再应用。有效文件将替换上次导入文件。价格、币种、销售单位及来源日期为必填。'],
'excel-schema-note':['ستون‌های بالا الزامی‌اند؛ عنوان‌های فارسی «محصول، قیمت، واحد پول، واحد، تاریخ» نیز پذیرفته می‌شوند. currency: IRT یا IRR؛ unit: kg، ton یا piece. تاریخ شمسی یا میلادی.','Required columns above; Persian aliases are supported. Currency: IRT or IRR; unit: kg, ton or piece. Gregorian or Jalali source dates.','上列为必需字段，支持波斯语列名。币种：IRT或IRR；单位：kg、ton或piece。日期支持公历或波斯历。'],
'excel-preview':['بررسی و پیش‌نمایش','Validate & preview','验证并预览'],'excel-commit':['ثبت اتصال فایل','Apply spreadsheet','应用表格'],
'jump-prices':['قیمت‌های بازار','Market prices','市场价格'],'jump-news':['اخبار فولاد','Steel news','钢铁新闻']
};
const date=value=>{const d=new Date(value);return Number.isFinite(+d)?new Intl.DateTimeFormat(locale(),{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(d):'—';};
const category=value=>({REBAR:['میلگرد','Rebar','螺纹钢'],HRC:['ورق سیاه','Hot-rolled sheet','热轧板'],GI:['گالوانیزه','Galvanized sheet','镀锌板'],GENERAL:['سایر','Other','其他']})[value]?.[language()]||value;
function formatUnit(r){const currency=r.currency==='IRT'?t('تومان','toman','托曼'):r.currency==='IRR'?t('ریال','rial','里亚尔'):r.currency;const unit=r.unit==='kg'?t('کیلوگرم','kg','千克'):r.unit==='ton'?t('تن','tonne','吨'):t('شاخه / عدد','piece','件');return currency+' / '+unit;}
function refreshLabels(){
 for(const [id,values]of Object.entries(labels))$(id).textContent=values[language()];
 const old=$('price-category').value;$('price-category').replaceChildren(new Option(t('همه محصولات','All products','全部产品'),''));
 for(const value of [...new Set(records.map(r=>r.category))].sort())$('price-category').add(new Option(category(value),value));$('price-category').value=old;
 const origin=$('price-origin').value;$('price-origin').replaceChildren(new Option(t('همه اتصال‌ها','All connections','全部连接'),''),new Option(t('دریافت از سایت','Website prices','网站价格'),'web'),new Option(t('فایل اکسل','Spreadsheet','表格'),'excel'));$('price-origin').value=origin;
 $('price-query').placeholder=t('کالا، کارخانه، ضخامت یا سایز…','Product, producer, thickness or size…','产品、工厂、厚度或尺寸…');$('excel-file').setAttribute('aria-label',t('فایل قیمت اکسل یا CSV','XLSX or CSV price file','XLSX或CSV价格文件'));
 render();
}
function filtered(){const q=$('price-query').value.toLocaleLowerCase().trim(),cat=$('price-category').value,origin=$('price-origin').value,fresh=$('price-fresh').checked;return records.filter(r=>(!cat||r.category===cat)&&(!origin||r.origin===origin)&&(!fresh||r.freshness==='recent')&&(!q||[r.product,r.manufacturer,r.specification].join(' ').toLocaleLowerCase().includes(q)));}
function render(){
 $('price-count').textContent=loading&&!records.length?'—':num(records.length);$('price-fresh-count').textContent=num(records.filter(r=>r.freshness==='recent').length);$('excel-count').textContent=num(spreadsheet.count||0);
 const rows=filtered(),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages);
 $('price-pages').textContent=num(rows.length)+t(' نتیجه · صفحه ',' results · page ',' 条结果 · 页 ')+num(page)+' / '+num(pages);
 $('price-prev').disabled=page<=1;$('price-next').disabled=page>=pages;$('price-export').disabled=!rows.length;
 $('price-status').textContent=loading?t('در حال دریافت قیمت‌های واقعی…','Retrieving source prices…','正在获取来源价格…'):failed?t('دریافت اخیر ناموفق بود؛ آخرین داده موجود نمایش داده می‌شود.','Refresh failed; showing the last available data.','刷新失败，显示上次可用数据。'):(checked?t('زمان بررسی: ','Last checked: ','最后检查：')+date(checked):'');
 const body=$('price-body');body.replaceChildren();
 for(const r of rows.slice((page-1)*20,page*20)){
  const tr=node('tr'),product=node('td'),name=node('strong',r.product);name.dir='auto';const detail=node('small',[r.manufacturer,r.specification].filter(Boolean).join(' · '));detail.dir='auto';product.append(name,detail);
  const price=node('td',num(r.price),'quote-number'),unit=node('td',formatUnit(r));
  const tax=node('td',r.tax==='excluded'?t('بدون مالیات','Excl. tax','不含税'):r.tax==='included'?t('با مالیات','Incl. tax','含税'):t('نامشخص','Unspecified','未注明'));
  if(Number.isFinite(r.taxInclusivePrice)){tax.title=t('قیمت با مالیات در منبع: ','Source tax-inclusive price: ','来源含税价格：')+num(r.taxInclusivePrice)+' '+formatUnit(r);}
  const asOf=node('td',date(r.asOf));if(r.asOfPrecision==='table')asOf.append(node('small',t('\u062a\u0627\u0631\u06cc\u062e \u062c\u062f\u0648\u0644','Table date','\u8868\u683c\u65e5\u671f')));if(r.freshness!=='recent')asOf.append(node('small',t('قدیمی / نیازمند بررسی','Older / verify','旧报价 / 请核实'),'old-quote'));
  const source=node('td');let link;try{const u=new URL(r.sourceURL);if(['http:','https:'].includes(u.protocol))link=u.href;}catch{}
  if(link){const a=node('a',r.source+' ↗');a.href=link;a.target='_blank';a.rel='noopener noreferrer';source.append(a);}else source.textContent=r.source;
  if(r.origin==='excel')source.append(node('small',t('ورودی اکسل','Spreadsheet input','表格输入')));
  tr.append(product,price,unit,tax,asOf,source);body.append(tr);
 }
 if(!rows.length){const tr=node('tr'),td=node('td',loading?t('در حال دریافت…','Loading…','加载中…'):t('قیمتی مطابق این فیلترها موجود نیست.','No quotes match these filters.','没有匹配的报价。'));td.colSpan=6;tr.append(td);body.append(tr);}
 const health=$('price-source-health');health.replaceChildren();
 for(const s of sources){const status=s.status==='ok'?t('دریافت موفق','Retrieved','已获取'):s.status==='cached'?t('آخرین برداشت؛ اتصال ناموفق','Cached; refresh unavailable','缓存；刷新不可用'):t('دریافت ناموفق','Unavailable','不可用');health.append(node('span',s.name+' · '+num(s.count||0)+' · '+status,s.status==='ok'?'healthy':'unhealthy'));}
 if(spreadsheet.filename)health.append(node('span',t('فایل متصل: ','Connected file: ','已连接文件：')+spreadsheet.filename,'healthy'));
}
async function loadPrices(){
 if(loading)return;loading=true;render();try{const response=await fetch('/api/prices',{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error();const data=await response.json();if(!data.success||!Array.isArray(data.records))throw Error();records=data.records;sources=data.sources||[];spreadsheet=data.spreadsheet||{};checked=data.checkedAt;failed=false;refreshLabels();}catch{failed=true;}finally{loading=false;render();}
}
function uploadResult(data){
 const root=$('excel-result');root.replaceChildren();root.append(node('p',num(data.accepted||0)+t(' ردیف معتبر؛ ',' valid rows; ',' 条有效行；')+num(data.rejected||0)+t(' خطادار',' invalid rows',' 条无效行')));
 for(const error of data.errors||[])root.append(node('p',t('ردیف ','Row ','行 ')+num(error.row)+': '+error.issues.join(', '),'old-quote'));
 if(data.committed)root.append(node('p',t('فایل متصل شد و داده‌ها در جدول قیمت قابل مشاهده‌اند.','Spreadsheet applied; the quotes are now visible in the price table.','表格已应用，报价现已显示在价格表中。'),'healthy'));
 for(const r of data.preview||[]){const line=node('p',r.product+' · '+num(r.price)+' '+formatUnit(r)+' · '+date(r.asOf));line.dir='auto';root.append(line);}
}
async function upload(commit=false){
 const file=$('excel-file').files[0];if(!file){$('excel-result').textContent=t('ابتدا فایل را انتخاب کنید.','Select a file first.','请先选择文件。');return;}
 if(file.size>5*1024*1024){$('excel-result').textContent=t('حداکثر حجم فایل ۵ مگابایت است.','The maximum file size is 5 MB.','文件最大为5MB。');return;}
 if(uploading)return;if(commit&&previewed!==file)return;uploading=true;$('excel-preview').disabled=true;$('excel-commit').disabled=true;
 try{const response=await fetch('/api/prices/import?filename='+encodeURIComponent(file.name)+(commit?'&commit=1':''),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,signal:AbortSignal.timeout(20000)}),data=await response.json();if(!response.ok)throw Error(data.error||'IMPORT_FAILED');uploadResult(data);previewed=data.success?file:null;if(commit){previewed=null;await loadPrices();}else $('excel-commit').disabled=!data.success;}
 catch(error){previewed=null;$('excel-result').textContent=t('فایل ثبت نشد: ','File not applied: ','未应用文件：')+error.message;}
 finally{uploading=false;$('excel-preview').disabled=false;$('excel-commit').disabled=!previewed;}
}
$('price-refresh').onclick=loadPrices;$('price-prev').onclick=()=>{page--;render();};$('price-next').onclick=()=>{page++;render();};
for(const id of ['price-query','price-category','price-origin','price-fresh'])$(id).addEventListener(id==='price-query'?'input':'change',()=>{page=1;render();});
$('price-export').onclick=()=>{const q=new URLSearchParams({q:$('price-query').value,category:$('price-category').value,origin:$('price-origin').value,recent:$('price-fresh').checked?'1':'0'});location.href='/api/prices/export?'+q;};
$('excel-preview').onclick=()=>upload(false);$('excel-commit').onclick=()=>upload(true);$('excel-file').onchange=()=>{previewed=null;$('excel-commit').disabled=true;$('excel-result').replaceChildren();};
fetch('/api/session',{cache:'no-store'}).then(r=>r.json()).then(data=>{const allowed=data.canImport===true;$('excel-import').hidden=!allowed;$('owner-login').hidden=allowed;}).catch(()=>{$('excel-import').hidden=true;});
document.addEventListener('steel-language',refreshLabels);window.refreshPrices=loadPrices;refreshLabels();loadPrices();setInterval(()=>{if(!document.hidden)loadPrices();},300000);
})();
