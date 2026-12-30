const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Projects/steel dashboard/iran-metal-exchange/node_modules/playwright');
(async()=>{
 const base='http://127.0.0.1:8002',browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
  await page.waitForFunction(()=>document.getElementById('price-body').querySelector('strong'),{timeout:45000});
  const data=await(await page.request.get(base+'/api/prices')).json();assert(data.success);assert(data.records.length>100);assert.equal(data.sources.length,3);
  assert(data.records.every(r=>Number.isFinite(r.price)&&r.price>0&&['IRT','IRR'].includes(r.currency)&&['kg','ton','piece'].includes(r.unit)&&Number.isFinite(Date.parse(r.asOf))));
  assert(data.records.some(r=>r.asOfPrecision==='row'));assert(data.records.every(r=>r.origin!=='web'||r.tax==='excluded'));
  const news=await(await page.request.get(base+'/api/news')).json();assert.equal(news.connection.type,'google-sheet');assert(news.articles.every(a=>a.content_fa));assert(news.connection.publishedOnly);
  const views=[];
  for(const width of [1440,390]){await page.setViewportSize({width,height:1000});for(const language of ['fa','en','zh']){
   await page.locator('[data-lang="'+language+'"]').click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Overflow at '+width+'/'+language);
   assert.equal(await page.locator('#price-body tr').count(),20);views.push({width,language,visiblePrices:20,noOverflow:true});
  }}
  await page.locator('#price-category').selectOption('GI');assert((await page.locator('#price-body').innerText()).includes('کاشان')||(await page.locator('#price-body').innerText()).includes('ورق'));
  await page.locator('#price-query').fill('no-such-price-123000');assert.equal(await page.locator('#price-body strong').count(),0);
  await page.locator('#price-query').fill('');await page.locator('#price-category').selectOption('');
  const first=await page.locator('#price-body strong').first().textContent();await page.locator('#price-next').click();assert.notEqual(await page.locator('#price-body strong').first().textContent(),first);await page.locator('#price-prev').click();
  await page.locator('#price-fresh').check();const currentText=await page.locator('#price-pages').innerText();assert(currentText);await page.locator('#price-fresh').uncheck();
  const csvResponse=await page.request.get(base+'/api/prices/export?category=GI'),csv=await csvResponse.body();assert.equal(csvResponse.status(),200);assert.equal(csv.subarray(0,3).toString('hex'),'efbbbf');
  const denied=await page.request.post(base+'/api/prices/import?filename=bad.csv',{headers:{Origin:'https://unrelated.example','Content-Type':'application/octet-stream'},data:csv});assert.equal(denied.status(),403);
  await page.locator('#excel-title').click();await page.locator('#excel-file').setInputFiles({name:'verified-source-prices.csv',mimeType:'text/csv',buffer:csv});
  await page.locator('#excel-preview').click();await page.waitForFunction(()=>!document.getElementById('excel-commit').disabled,{timeout:20000});
  assert((await page.locator('#excel-result').innerText()).length>50);
  const imported=await(await page.request.get(base+'/api/prices')).json();assert.equal(imported.spreadsheet.count,data.spreadsheet.count,'Preview must not modify stored spreadsheet data');
  assert.deepEqual(errors,[]);
  const result={at:new Date().toISOString(),rows:data.records.length,byCategory:Object.fromEntries(['REBAR','HRC','GI'].map(c=>[c,data.records.filter(r=>r.category===c).length])),freshness:Object.fromEntries(['recent','old'].map(s=>[s,data.records.filter(r=>r.freshness===s).length])),sources:data.sources,newsSheet:news.connection,views,checks:['real positive prices with explicit currency/unit','source row dates','published-only original Persian from supplied sheet','category/search/pagination/recent filters','Excel-compatible CSV export','real CSV upload preview','preview does not overwrite data','cross-origin import rejected','no browser errors']};
  fs.writeFileSync('QA_PRICES_RESULT.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
