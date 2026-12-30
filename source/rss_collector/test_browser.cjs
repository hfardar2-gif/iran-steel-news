const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Projects/steel dashboard/iran-metal-exchange/node_modules/playwright');
(async()=>{
const base='http://127.0.0.1:8002';
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const results={at:new Date().toISOString(),base,views:[],checks:[]};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!document.getElementById('reload').disabled&&document.querySelectorAll('#feed article:not(.empty)').length>2,{timeout:45000});
 const headlines=await (await page.request.get(base+'/api/headlines')).json();
 const published=await (await page.request.get(base+'/api/news')).json();
 assert.equal(headlines.success,true);assert(headlines.articles.length>0);assert.equal(headlines.sources.length,4);
 assert(headlines.articles.every(a=>a.kind==='headline'&&a.original_link.startsWith('https://')));
 results.live={headlines:headlines.articles.length,published:published.articles.length,sources:headlines.sources};
 const total=await page.locator('#feed article').count();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:1000});
  for(const language of ['fa','en','zh']){
   await page.locator('[data-lang="'+language+'"]').click();
   assert.equal(await page.locator('html').getAttribute('dir'),language==='fa'?'rtl':'ltr');
   assert.equal(await page.locator('#feed article').count(),total);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   assert.equal(overflow,false,'Horizontal overflow: '+width+' '+language);
   results.views.push({width,language,articles:total,noOverflow:true});
  }
 }
 await page.locator('[data-mode="editorial"]').click();assert.equal(await page.locator('#feed article').count(),published.articles.length);
 assert.equal(await page.locator('#feed article.headline').count(),0);results.checks.push('editorial tab');
 await page.locator('[data-mode="headline"]').click();assert.equal(await page.locator('#feed article').count(),headlines.articles.length);results.checks.push('headlines tab');
 await page.locator('#search').fill('no-such-news-129823');assert.equal(await page.locator('#feed .empty').count(),1);
 await page.locator('#clear').click();assert.equal(await page.locator('#feed article').count(),total);results.checks.push('search, empty state and clear');
 const firstSource=headlines.sources.find(s=>s.count>0).name;await page.locator('#source').selectOption(firstSource);
 assert((await page.locator('#feed article').count())>0);
 assert((await page.locator('#feed article').count())<total);results.checks.push('source filter');
 await page.locator('#clear').click();
 const oldTitle=await page.title();await page.locator('[data-lang="en"]').click();assert((await page.title()).includes('Iran Steel'));
 await page.locator('[data-lang="fa"]').click();assert(!(await page.title()).includes('Iran Steel'));results.checks.push('localized page titles');
 await page.locator('#theme').click();assert(await page.locator('html').evaluate(e=>e.classList.contains('dark')));results.checks.push('dark theme');
 const image=published.articles.find(a=>a.has_image);
 if(image){const response=await page.request.get(base+'/api/news?image='+encodeURIComponent(image.id),{timeout:30000});const body=await response.body();results.image={status:response.status(),bytes:body.length,jpeg:body[0]===255&&body[1]===216};assert.equal(response.status(),200);assert(body[0]===255&&body[1]===216);}
 assert.deepEqual(errors,[]);results.checks.push('no browser runtime errors');
 require('node:fs').writeFileSync(require('node:path').join(__dirname,'../QA_RESULT.json'),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
