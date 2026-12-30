'use strict';
const $=id=>document.getElementById(id);
let lang='fa',mode='all',articles=[],rssSources=[],editorialOK=false,rssOK=false,busy=false,loaded=false,lastChecked='',feedStale=false;
try{const saved=localStorage.getItem('steel-language');if(['fa','en','zh'].includes(saved))lang=saved;document.documentElement.classList.toggle('dark',localStorage.getItem('steel-theme')==='dark');}catch{}
const DEMO=new URLSearchParams(location.search).has('demo');
const pick=(fa,en,zh)=>lang==='fa'?fa:lang==='en'?en:zh;
const words={
'eyebrow':['داده از منابع واقعی','SOURCE-ATTRIBUTED INTELLIGENCE','有来源的市场资讯'],
'heading':['بازار فولاد ایران','Iran Steel Market','伊朗钢铁市场'],
'subtitle':['اخبار صنعت، بازار و تجارت فولاد؛ با زمان انتشار و پیوند منبع اصلی.','Industry, market and trade news, with publication dates and original sources.','钢铁行业、市场及贸易新闻，附发布时间与原始来源。'],
'reload':['به‌روزرسانی اخبار','Refresh news','刷新新闻'],
'view-sources':['وضعیت منابع دریافت ←','View source status →','查看来源状态 →'],
'fact-label':['آخرین خبر دریافت‌شده','LATEST PUBLICATION RECEIVED','最新收到的报道'],
'fact-note':['زمان انتشار در منبع، به وقت تهران','Source publication time · Tehran','来源发布时间 · 德黑兰'],
'count-label':['خبر در دسترس','Available news','可用新闻'],'count-note':['تیترهای منابع + اخبار منتشرشده','Source headlines + published news','来源标题及已发布新闻'],
'today-label':['خبر با تاریخ امروز','Published today','今日发布'],'today-note':['بر اساس تاریخ منبع، به وقت تهران','By source date, Tehran time','按德黑兰时间的来源日期'],
'sources-label':['مسیر دریافت فعال','Available connections','可用连接'],'sources-note':['وضعیت هر اتصال در پایین صفحه','Each connection is listed below','各连接状态见下方'],
'last-label':['آخرین تاریخ انتشار','Latest publication date','最新发布日期'],'last-note':['تاریخ خبر با زمان دریافت متفاوت است','Publication date is distinct from retrieval','发布日期与获取时间不同'],
'section-kicker':['رصد صنعت و بازار','INDUSTRY & MARKET WATCH','行业与市场观察'],'latest':['جریان اخبار فولاد','Steel news feed','钢铁新闻流'],
'search-label':['جست‌وجو در اخبار','Search news','搜索新闻'],'product-label':['محصول','Product','产品'],'category-label':['موضوع','Topic','主题'],'source-label':['منبع','Source','来源'],'date-label':['تاریخ میلادی انتشار','Publication date','发布日期'],
'clear':['پاک کردن فیلترها','Clear filters','清除筛选'],
'sources-kicker':['شفافیت منابع','SOURCE TRANSPARENCY','来源透明度'],'source-title':['منابع و وضعیت دریافت','Sources & retrieval status','来源与获取状态'],
'source-note':['تیترهای RSS با متن اصلی و لینک خبر نمایش داده می‌شوند. خبرهای Google Sheets فقط پس از انتشار در همان سامانه نمایش داده می‌شوند.','RSS displays original headlines and source links. Google Sheets articles appear only after publication in the existing system.','RSS仅显示原始标题及来源链接。Google Sheets文章仅在现有系统发布后展示。'],
'foot':['اخبار با ذکر منبع · طراحی و اجرا: حمیدرضا فاردار','Source-attributed news · Developed by Hamidreza Fardar','注明来源的新闻 · Hamidreza Fardar 开发']
};
const labels={
NEWS:['اخبار صنعت','Industry news','行业新闻'],GENERAL:['عمومی','General','综合'],MARKET:['بازار','Market','市场'],PRICE:['قیمت','Prices','价格'],OFFERING:['عرضه','Offerings','挂牌'],TRADING:['معاملات','Trading','交易'],EXPORT:['صادرات','Exports','出口'],IMPORT:['واردات','Imports','进口'],PRODUCTION:['تولید','Production','生产'],ENERGY:['انرژی','Energy','能源'],CURRENCY:['ارز','Currency','汇率'],REGULATION:['مقررات','Regulation','法规'],LOGISTICS:['حمل‌ونقل','Logistics','物流'],
PIG_IRON:['چدن','Pig iron','生铁'],BILLET:['شمش','Billet','钢坯'],SLAB:['اسلب','Slab','板坯'],REBAR:['میلگرد','Rebar','螺纹钢'],HRC:['ورق گرم','HRC','热轧卷板'],CRC:['ورق سرد','CRC','冷轧卷板'],GI:['گالوانیزه','Galvanized steel','镀锌钢'],PPGI:['ورق رنگی','Coated steel','彩涂钢'],DRI:['آهن اسفنجی','DRI','直接还原铁'],HBI:['بریکت گرم','HBI','热压块铁'],PELLET:['گندله','Pellets','球团'],CONCENTRATE:['کنسانتره','Concentrate','铁精矿'],IRON_ORE:['سنگ‌آهن','Iron ore','铁矿石'],SCRAP:['قراضه','Scrap','废钢'],WIRE_ROD:['مفتول','Wire rod','盘条'],SECTION:['مقاطع','Sections','型钢'],PIPE:['لوله','Pipes','钢管'],MINING:['معدن','Mining','矿业']
};
const index=()=>lang==='fa'?0:lang==='en'?1:2;
const label=code=>labels[code]?.[index()]||code;
const codes=value=>String(value||'').split(',').map(s=>s.trim()).filter(Boolean);
const locale=()=>lang==='fa'?'fa-IR':lang==='en'?'en-GB':'zh-CN';
const num=value=>new Intl.NumberFormat(locale()).format(value);
const el=(tag,text='',className='')=>{const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node;};
function safeURL(raw){try{raw=String(raw||'').trim().replace(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/,'$1');const url=new URL(raw);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}}
function dateOf(value){
 const text=String(value||'');if(/^\d{4}-\d{2}-\d{2}T/.test(text)){const d=new Date(text);return Number.isFinite(+d)?d:null;}
 const m=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m)return null;const d=new Date(m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0')+'T'+(m[4]||'00').padStart(2,'0')+':'+(m[5]||'00')+':'+(m[6]||'00')+'+03:30');
 return Number.isFinite(+d)?d:null;
}
function dayOf(value){const d=dateOf(value);if(!d)return '';return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
function dateLabel(value,withTime=false){const d=dateOf(value);if(!d)return String(value||'—');return new Intl.DateTimeFormat(locale(),{timeZone:'Asia/Tehran',year:'numeric',month:'short',day:'numeric',...(withTime?{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{})}).format(d);}
function titleOf(a){if(a.kind==='headline')return a.title_fa||'';if(lang==='fa'&&a.title_fa)return a.title_fa.replace(/^[\s\p{Extended_Pictographic}\ufe0f]+/u,'').trim();return String(lang==='zh'?(a.content_zh||a.title_en||'').split('\n')[0]:a.title_en||'').replace(/^[\s\p{Extended_Pictographic}\ufe0f]+/u,'').trim()||pick('خبر بازار','Market update','市场动态');}
function bodyOf(a){if(lang==='fa'&&a.content_fa)return a.content_fa;return String(lang==='zh'?(a.content_zh||a.content_en||''):(a.content_en||'')).trim();}
function options(id,key,title,split=true){const select=$(id),before=select.value;select.replaceChildren(new Option(title,''));for(const value of [...new Set(articles.flatMap(a=>split?codes(a[key]):[a[key]]).filter(Boolean))].sort())select.add(new Option(split?label(value):value,value));if([...select.options].some(o=>o.value===before))select.value=before;}
function render(){
 document.documentElement.lang=lang==='zh'?'zh-CN':lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';document.title='AKA XII | '+words.heading[index()];
 for(const [id,values]of Object.entries(words))$(id).textContent=values[index()];
 document.querySelectorAll('[data-lang]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.lang===lang)));
 $('theme').setAttribute('aria-label',pick('تغییر حالت روشن و تیره','Toggle theme','切换主题'));
 $('search').placeholder=pick('خبر، کالا یا تولیدکننده…','News, product or producer…','新闻、产品或生产商…');
 $('date').setAttribute('aria-label',words['date-label'][index()]);
 for(const button of document.querySelectorAll('[data-mode]')){button.textContent=button.dataset.mode==='all'?pick('همه اخبار','All news','全部新闻'):button.dataset.mode==='headline'?pick('تیترهای منابع','Source headlines','来源标题'):pick('اخبار منتشرشده','Published articles','已发布文章');button.setAttribute('aria-pressed',String(mode===button.dataset.mode));}
 options('product','products',pick('همه محصولات','All products','全部产品'));options('category','categories',pick('همه موضوعات','All topics','全部主题'));options('source','source',pick('همه منابع','All sources','全部来源'),false);
 const dates=articles.map(a=>dateOf(a.date)).filter(Boolean).sort((a,b)=>b-a),latest=dates[0]?.toISOString(),today=dayOf(new Date().toISOString());
 $('count').textContent=loaded?num(articles.length):'—';$('today').textContent=loaded?num(articles.filter(a=>dayOf(a.date)===today).length):'—';
 $('source-count').textContent=loaded?num(Number(editorialOK)+rssSources.filter(s=>s.status==='ok').length):'—';$('latest-date').textContent=latest?dateLabel(latest):'—';$('fact-value').textContent=latest?dateLabel(latest,true):'—';
 $('status').textContent=busy?pick('در حال دریافت…','Retrieving…','正在获取…'):lastChecked?pick('آخرین بررسی: ','Last checked: ','最后检查：')+dateLabel(lastChecked,true):pick('هنوز دریافت نشده','Not retrieved yet','尚未获取');
 $('checked').textContent=lastChecked?dateLabel(lastChecked,true):'';
 const messages=[];if(DEMO)messages.push(pick('حالت نمایشی؛ داده‌ها ساختگی هستند.','DEMO: fictional data.','演示：虚构数据。'));
 if(loaded&&!editorialOK)messages.push(pick('اتصال اخبار منتشرشده پاسخ نداد.','Published-news connection unavailable.','已发布新闻连接不可用。'));
 if(loaded&&(!rssOK||rssSources.some(s=>s.status!=='ok')))messages.push(pick('دریافت از بعضی منابع ناموفق بود.','Some sources could not be retrieved.','部分来源获取失败。'));
 if(feedStale)messages.push(pick('آخرین برداشت موفق حفظ شده است؛ زمان انتشار را بررسی کنید.','Showing the last successful snapshot; check publication times.','显示上次成功获取的数据，请核对发布时间。'));
 $('notice').hidden=!messages.length;$('notice').textContent=messages.join(' ');
 renderSources();draw();document.dispatchEvent(new CustomEvent("steel-language",{detail:lang}));
}
function renderSources(){
 const root=$('source-cards');root.replaceChildren();
 const sources=[{name:pick('Google Sheets و تلگرام','Google Sheets & Telegram','Google Sheets 与 Telegram'),status:editorialOK?'ok':'unavailable',count:articles.filter(a=>a.kind==='editorial').length,url:'https://docs.google.com/spreadsheets/d/1-lPnzJsVUSqIQqGS0a7cU5KVo1PqhywADDnuV-Dp9nc/edit?gid=861513485',description:pick('فقط خبرهای دارای وضعیت انتشار در شیت NEWS','Only published records in the NEWS sheet','仅展示NEWS表中已发布的记录')},...rssSources];
 for(const source of sources){const card=el('div','','source-card'),head=el('div','','source-head');head.append(el('h3',source.name),el('span',source.status==='ok'?pick('در دسترس','Available','可用'):pick('ناموفق','Unavailable','不可用'),'source-state '+(source.status==='ok'?'':'unavailable')));card.append(head,el('p',num(source.count||0)+' '+pick('خبر دریافت‌شده','articles received','条新闻')));
 if(source.latestPublishedAt)card.append(el('p',pick('آخرین انتشار: ','Latest publication: ','最新发布：')+dateLabel(source.latestPublishedAt,true)));
 if(source.description)card.append(el('p',source.description));
 if(source.url){const link=el('a',source.url.includes('docs.google.com')?pick('\u0628\u0627\u0632 \u06a9\u0631\u062f\u0646 \u0634\u06cc\u062a \u0627\u0635\u0644\u06cc \u2197','Open original sheet \u2197','\u6253\u5f00\u539f\u59cb\u8868\u683c \u2197'):pick('مشاهده خوراک منبع ↗','Open source feed ↗','打开来源订阅 ↗'));link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link);}
 root.append(card);}
}
function draw(){
 const q=$('search').value.trim().toLocaleLowerCase(),p=$('product').value,c=$('category').value,s=$('source').value,d=$('date').value;
 const filtered=articles.filter(a=>(mode==='all'||a.kind===mode)&&(!p||codes(a.products).includes(p))&&(!c||codes(a.categories).includes(c))&&(!s||a.source===s)&&(!d||dayOf(a.date)===d)&&[a.title_fa,a.content_fa,a.title_en,a.content_en,a.content_zh,a.source,...codes(a.products).map(label)].join(' ').toLocaleLowerCase().includes(q));
 const feed=$('feed'),openIds=new Set([...feed.querySelectorAll('details[open]')].map(node=>node.closest('article').id));feed.replaceChildren();feed.classList.toggle('single',filtered.length===1);
 $('result-count').textContent=pick('نمایش ','Showing ','显示 ')+num(filtered.length)+pick(' از ',' of ',' / ')+num(articles.length)+pick(' خبر',' articles',' 条新闻');
 filtered.forEach((a,i)=>{
 const card=el('article','',a.kind);card.id=a.id;const top=el('div','','card-top');top.append(el('span',a.kind==='headline'?pick('تیتر منبع · متن اصلی','Source headline · original text','来源标题 · 原文'):pick('منتشرشده در سامانه','Published article','已发布文章'),'badge'),el('span',String(i+1).padStart(2,'0'),'card-number'));card.append(top);
 const heading=el('h2',titleOf(a));heading.dir='auto';card.append(heading,el('div',dateLabel(a.date,true),'publication'));
 const tags=el('div','','tags');for(const tag of [...new Set([...codes(a.products),...codes(a.categories)])])tags.append(el('span',label(tag),'tag'));card.append(tags);
 if(a.kind==='editorial'){
  if(lang==='fa'&&!a.content_fa)card.append(el('p','متن منتشرشده انگلیسی؛ ترجمه فارسی در منبع موجود نیست.','meta'));
  const body=bodyOf(a),snippet=body.startsWith(titleOf(a))?body.slice(titleOf(a).length).trim():body;
  const content=el('div',snippet.length>300?snippet.slice(0,300)+'…':snippet,'body');content.dir='auto';card.append(content);
  if(snippet.length>300){const details=el('details');details.open=openIds.has(a.id);const full=el('div',snippet,'body');full.dir='auto';details.append(el('summary',pick('خواندن متن کامل','Read full article','阅读全文')),full);card.append(details);}
  const ocr=lang==='fa'?(a.ocr_fa||a.ocr_en):lang==='zh'?a.ocr_zh:a.ocr_en;if(ocr){const details=el('details');details.append(el('summary',pick('متن بازبینی‌شده تصویر','Reviewed image text','已审核的图片文字')),el('div',ocr,'body'));card.append(details);}
  if(a.has_image){const figure=el('figure','','news-image'),link=el('a'),img=el('img');link.href='/api/news?image='+encodeURIComponent(a.id);link.target='_blank';link.rel='noopener noreferrer';img.src=link.href;img.loading='lazy';img.decoding='async';img.alt=titleOf(a);link.append(img);figure.append(link,el('figcaption',pick('باز کردن تصویر اصلی','Open original image','查看原图')));img.onerror=()=>figure.replaceChildren(el('p',pick('تصویر در دسترس نیست.','Image unavailable.','图片不可用。'),'meta'));card.append(figure);}
 }
 card.append(el('p',pick('منبع: ','Source: ','来源：')+a.source,'meta'));const actions=el('div','','actions'),url=safeURL(a.original_link);
 if(url){const link=el('a',pick('مطالعه در منبع اصلی ↗','Read original source ↗','阅读原始来源 ↗'));link.href=url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}
 const share=el('button',pick('اشتراک‌گذاری','Share / Copy','分享 / 复制'));share.type='button';share.onclick=async()=>{const link=location.origin+location.pathname+'#'+encodeURIComponent(a.id),text=titleOf(a)+'\n'+link;try{if(navigator.share)await navigator.share({title:titleOf(a),text});else{await navigator.clipboard.writeText(text);share.textContent=pick('کپی شد','Copied','已复制');}}catch{window.prompt(pick('کپی پیوند','Copy link','复制链接'),text);}};actions.append(share);card.append(actions);feed.append(card);
 });
 if(!filtered.length)feed.append(el('article',busy?pick('در حال دریافت اخبار واقعی…','Retrieving source news…','正在获取新闻…'):pick('خبری مطابق فیلترها پیدا نشد.','No news matches these filters.','没有匹配的新闻。'),'empty'));
}
async function getJSON(url){const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('HTTP_'+response.status);const data=await response.json();if(data.success!==true||!Array.isArray(data.articles))throw Error('INVALID_NEWS');return data;}
async function load(){
 if(busy)return;busy=true;$('reload').disabled=true;render();
 try{
  const results=await Promise.allSettled([getJSON(DEMO?'/sample.json':'/api/news'),DEMO?Promise.resolve({success:true,articles:[],sources:[]}):getJSON('/api/headlines')]);
  const previous=articles;editorialOK=results[0].status==='fulfilled';rssOK=results[1].status==='fulfilled';feedStale=results.some(r=>r.status==='rejected')||Boolean(results[1].value?.stale);
  const editorial=editorialOK?results[0].value.articles.map(a=>({...a,kind:'editorial'})):previous.filter(a=>a.kind==='editorial');
  const headlines=rssOK?results[1].value.articles:previous.filter(a=>a.kind==='headline');
  rssSources=rssOK?(results[1].value.sources||[]):[{name:'چیلان',status:'unavailable',count:0,url:'https://chilanonline.com/feed/'},{name:'فولادبان',status:'unavailable',count:0,url:'https://fouladban.com/feed/'}];
  const unique=new Map();for(const a of [...editorial,...headlines]){const key=safeURL(a.original_link)||a.id;if(!unique.has(key))unique.set(key,a);}
  articles=[...unique.values()].sort((a,b)=>(dateOf(b.date)?.getTime()||0)-(dateOf(a.date)?.getTime()||0));loaded=true;lastChecked=new Date().toISOString();
 }finally{busy=false;$('reload').disabled=false;render();if(location.hash){try{document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();}catch{}}}
}
document.querySelectorAll('[data-lang]').forEach(button=>button.onclick=()=>{lang=button.dataset.lang;try{localStorage.setItem('steel-language',lang);}catch{}render();});
document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{mode=button.dataset.mode;render();});
$('clear').onclick=()=>{for(const id of ['search','product','category','source','date'])$(id).value='';mode='all';render();};
$('theme').onclick=()=>{const dark=document.documentElement.classList.toggle('dark');try{localStorage.setItem('steel-theme',dark?'dark':'light');}catch{}};
$('reload').onclick=()=>{load();window.refreshPrices?.();};['search','product','category','source','date'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',draw));
render();load();if(!DEMO)setInterval(()=>{if(!document.hidden)load();},300000);
