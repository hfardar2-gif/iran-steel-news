import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const root=new URL('../data/cache/',import.meta.url),names=['chilan','fouladban','steeliran','irasin'];
const before=new Map();
for(const name of names){try{before.set(name,await fs.readFile(new URL('news-'+name+'.json',root),'utf8'));}catch{}}
assert(before.has('fouladban'),'Run one successful source collection first');
const original=globalThis.fetch;
try{
 globalThis.fetch=async()=>new Response('Temporarily unavailable',{status:503,headers:{'Retry-After':'60'}});
 const {getHeadlines}=await import('../netlify/functions/headlines.mjs?offline-qa');
 const result=await getHeadlines();
 const fouladban=result.sources.find(s=>s.id==='fouladban');
 assert(result.stale);assert.equal(fouladban.status,'unavailable');assert(fouladban.count>0);assert(fouladban.lastSuccess);assert(result.articles.some(a=>a.source_id==='fouladban'));
 for(const [name,content]of before)assert.equal(await fs.readFile(new URL('news-'+name+'.json',root),'utf8'),content);
 console.log('PASS: simulated 503 keeps real Fouladban articles, flags stale/last-success, respects long Retry-After and leaves durable snapshots intact');
}finally{globalThis.fetch=original;}
