// RSS integration with existing NEWS sheet and glossary. No new database or endpoint.
const RSS_FEEDS_ = [
  {key:"chilan",name:"\u0686\u06cc\u0644\u0627\u0646",host:"chilanonline.com"},
  {key:"fouladban",name:"\u0641\u0648\u0644\u0627\u062f\u0628\u0627\u0646",host:"fouladban.com"}
];
function rssUrlKey_(url) {
  return String(url || "").trim().replace(/#.*$/,"").replace(/%[0-9a-f]{2}/gi,s=>s.toUpperCase()).replace(/\/$/,"");
}
function rssSafe_(s) { s=String(s||""); return /^[\s]*[=+@-]/.test(s) ? "'"+s : s; }
function rssPlain_(s) {
  return String(s||"").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ")
    .replace(/&(?:nbsp|#160);/gi," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
    .replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();
}
function rssRecord_(feed,item) {
  const title=rssPlain_(item.getChildText("title"));
  const url=String(item.getChildText("link")||"").trim();
  const guid=String(item.getChildText("guid")||"").trim();
  const g=guid.match(/\?p=(\d+)$/);
  const date=new Date(item.getChildText("pubDate"));
  if (!title || !g || guid!=="https://"+feed.host+"/?p="+g[1] ||
      !url.startsWith("https://"+feed.host+"/") || !Number.isFinite(date.getTime())) return null;
  return {id:"RSS_"+feed.key+"_"+g[1],source:feed.name,channel:"RSS_"+feed.key,
    message:g[1],title,url,date};
}
function rssFetch_(feed) {
  const response=UrlFetchApp.fetch("https://"+feed.host+"/feed/",{muteHttpExceptions:true,followRedirects:false});
  if(response.getResponseCode()!==200) throw Error("RSS HTTP "+response.getResponseCode());
  const xml=response.getContentText();
  if(xml.length>2097152 || /<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) throw Error("Invalid RSS");
  const root=XmlService.parse(xml).getRootElement();
  if(root.getName()!=="rss") throw Error("Expected RSS");
  const items=root.getChild("channel").getChildren("item");
  return items.map(i=>rssRecord_(feed,i)).filter(Boolean);
}
function rssHeaderCheck_(sheet) {
  const expected=["News_ID","Channel_ID","Message_ID","Published_Date","Received_Date","Source","Original_Text","English_Title","English_Text","Chinese_Text","Category","Media_Type","Media_ID","Original_Link","Status","Updated_Date","Product_Category","Media_Drive_ID","Media_Status","OCR_Persian","OCR_English","OCR_Chinese","OCR_Status"];
  if(JSON.stringify(sheet.getRange(1,1,1,23).getDisplayValues()[0])!==JSON.stringify(expected)) throw Error("NEWS schema mismatch");
}
function rssNumbers_(s) {
  return (String(s).replace(/[\u06f0-\u06f9\u0660-\u0669]/g,c=>String(c.charCodeAt(0)&15)).match(/\d+/g)||[]).sort().join(",");
}
function processRssNews() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000)) return;
  try {
    const ss=SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID"));
    const sheet=ss.getSheetByName("NEWS");
    rssHeaderCheck_(sheet);
    const existing=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,23).getValues():[];
    const ids=new Set(existing.map(r=>String(r[0])));
    const urls=new Set(existing.map(r=>rssUrlKey_(r[13])).filter(Boolean));
    let added=0,duplicate=0,translated=0;
    for(const feed of RSS_FEEDS_) {
      try {
        const pending=[];
        for(const record of rssFetch_(feed)) {
          const key=rssUrlKey_(record.url);
          if(ids.has(record.id)||urls.has(key)){duplicate++;continue;}
          const c=classifySteelNews(record.title);
          const now=new Date();
          pending.push([record.id,record.channel,record.message,record.date,now,record.source,rssSafe_(record.title),"","","",c.categories,"TEXT","",record.url,"PENDING_REVIEW",now,c.products,"","","","","",""]);
          ids.add(record.id);urls.add(key);
        }
        if(pending.length){sheet.getRange(sheet.getLastRow()+1,1,pending.length,23).setValues(pending);added+=pending.length;}
      }catch(e){Logger.log(feed.key+": "+String(e.message));}
    }
    SpreadsheetApp.flush();
    const rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,23).getValues():[];
    for(let i=0;i<rows.length && translated<10;i++){
      const r=rows[i];
      if(!/^RSS_(chilan|fouladban)_\d+$/.test(String(r[0]))||r[14]!=="PENDING_REVIEW"||!r[6]||r[7]||r[8]||r[9])continue;
      try{
        const en=translateSteelNews(String(r[6]),"en"), zh=translateSteelNews(String(r[6]),"zh-CN");
        if(!en.trim()||!zh.trim())throw Error("Empty translation");
        const warning=rssNumbers_(r[6])!==rssNumbers_(en)||rssNumbers_(r[6])!==rssNumbers_(zh);
        // Do not publish automatically; warnings remain visible in cell notes.
        sheet.getRange(i+2,8,1,3).setValues([[rssSafe_(en),rssSafe_(en),rssSafe_(zh)]]);
        sheet.getRange(i+2,8,1,3).setNote(warning?"NUMBER_REVIEW; verify against source":"Machine translated headline; editorial review required");
        sheet.getRange(i+2,16).setValue(new Date());
        translated++;
      }catch(e){Logger.log(String(r[0])+": "+String(e.message));}
    }
    Logger.log(JSON.stringify({added,duplicate,translated}));
  }finally{lock.releaseLock();}
}
// Owner runs once in the original Apps Script editor. No changes to Telegram triggers.
function enableRssAutomation() {
  const matches=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="processRssNews");
  if(matches.length===0) ScriptApp.newTrigger("processRssNews").timeBased().everyMinutes(15).create();
  else for(let i=1;i<matches.length;i++) ScriptApp.deleteTrigger(matches[i]);
}
