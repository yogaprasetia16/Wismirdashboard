// Fake Google Apps Script runtime + HTTP server that runs the real ../Code.gs against an in-memory spreadsheet.
// Emulates Sheets turning date-like / number-like text into dates/numbers unless the cell format is plain text ('@').
// Serves the repo files too. PIN in this fake = 9999. GET /dump shows the sheet contents.
const fs=require('fs'),http=require('http'),vm=require('vm'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
function Sheet(name){this.name=name;this.v=[];this.f=[];}
Sheet.prototype.getLastRow=function(){let n=this.v.length;while(n&&this.v[n-1].every(x=>x===''))n--;return n};
Sheet.prototype.getLastColumn=function(){return Math.max(0,...this.v.map(r=>{let n=r.length;while(n&&r[n-1]==='')n--;return n}))};
Sheet.prototype.setFrozenRows=function(){};Sheet.prototype.getName=function(){return this.name};
Sheet.prototype.deleteRow=function(r){this.v.splice(r-1,1);this.f.splice(r-1,1)};
Sheet.prototype.clear=function(){this.v=[];this.f=[]};
Sheet.prototype.cell=function(r,c){while(this.v.length<r){this.v.push([]);this.f.push([])}const row=this.v[r-1];while(row.length<c)row.push('');const fr=this.f[r-1];while(fr.length<c)fr.push('');};
Sheet.prototype.getDataRange=function(){return this.getRange(1,1,Math.max(1,this.getLastRow()),Math.max(1,this.getLastColumn()))};
Sheet.prototype.getRange=function(r,c,nr=1,nc=1){const sh=this;const each=fn=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){sh.cell(r+i,c+j);fn(i,j)}};
 const R={
  getValues(){const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++){sh.cell(r+i,c+j);row.push(sh.v[r+i-1][c+j-1])}o.push(row)}return o},
  setValues(m){each((i,j)=>{let x=m[i][j];const fmt=sh.f[r+i-1][c+j-1];
    // emulate Sheets auto-conversion when the cell is not plain text
    if(fmt!=='@'&&typeof x==='string'){if(/^\d{4}-\d{2}-\d{2}$/.test(x))x=new Date(x+'T00:00:00+07:00');else if(/^-?\d+(\.\d+)?$/.test(x))x=Number(x)}
    sh.v[r+i-1][c+j-1]=x});return R},
  getNumberFormats(){const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++){sh.cell(r+i,c+j);row.push(sh.f[r+i-1][c+j-1])}o.push(row)}return o},
  setNumberFormat(f){each((i,j)=>sh.f[r+i-1][c+j-1]=f);return R},
  setNumberFormats(m){each((i,j)=>sh.f[r+i-1][c+j-1]=m[i][j]);return R},
  clearContent(){each((i,j)=>sh.v[r+i-1][c+j-1]='');return R},
  setFontWeight(){return R}};return R};
const PROPS={PIN:'9999'};const TG=[];const TRIG=[];
// books (spreadsheets) by id, folders and Drive files, for the backup feature (Code.gs v30)
const BOOKS={};let bookN=0;
function Book(id){this.id=id;this.sheets={}}
Book.prototype.getId=function(){return this.id};Book.prototype.getSheetByName=function(n){return this.sheets[n]||null};Book.prototype.insertSheet=function(n){return this.sheets[n]=new Sheet(n)};
Book.prototype.getSheets=function(){return Object.values(this.sheets)};Book.prototype.getSpreadsheetTimeZone=function(){return 'Asia/Jakarta'};Book.prototype.setSpreadsheetTimeZone=function(){};
const SS=new Book('ss-main');BOOKS['ss-main']=SS;
const FILES={},FOLDERS={};let clock=Date.now();
function mkFile(id,name,folder,at){const f={id,name,folder,at:at||++clock,trashed:false,isTrashed:()=>f.trashed,getBlob:()=>({getBytes:()=>f.bytes||[]}),getId:()=>id,getName:()=>f.name,getDateCreated:()=>new Date(f.at),setTrashed(v){f.trashed=!!v;return f},
 makeCopy(nm,fo){if(globalThis.__failCopy)throw new Error('Drive penuh');const nid='ss-'+(++bookN),b=new Book(nid);for(const k in BOOKS[id].sheets){const o=BOOKS[id].sheets[k],c=new Sheet(k);c.v=o.v.map(r=>r.slice());c.f=o.f.map(r=>r.slice());b.sheets[k]=c}BOOKS[nid]=b;return mkFile(nid,nm,fo?fo.id:null)}};FILES[id]=f;return f}
mkFile('ss-main','Dashboard-wismir',null);
function mkFolder(name){const id='fo-'+(Object.keys(FOLDERS).length+1),fo={id,name,trashed:false,getId:()=>id,getUrl:()=>'https://drive.google.com/drive/folders/'+id,isTrashed:()=>fo.trashed,
 createFile(blob){const f=mkFile('fi-'+(++clock),blob.name,id);f.bytes=blob.bytes;return f},
 getFiles(){const l=Object.values(FILES).filter(f=>f.folder===id&&!f.trashed);let i=0;return {hasNext:()=>i<l.length,next:()=>l[i++]}},
 getFilesByName(n){const l=Object.values(FILES).filter(f=>f.folder===id&&!f.trashed&&f.name===n);let i=0;return {hasNext:()=>i<l.length,next:()=>l[i++]}}};return FOLDERS[id]=fo}
const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>SS,getActive:()=>SS,openById:id=>BOOKS[id],flush(){}},
 DriveApp:{getFileById:id=>FILES[id],getFolderById(id){if(!FOLDERS[id])throw new Error('Not found');return FOLDERS[id]},createFolder:n=>mkFolder(n),getFoldersByName(n){const l=Object.values(FOLDERS).filter(f=>f.name===n&&!f.trashed);let i=0;return {hasNext:()=>i<l.length,next:()=>l[i++]}}},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},
 Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(a,v)=>require('crypto').createHash('sha256').update(String(v)).digest(),newBlob:(b,t,n)=>({bytes:b,name:n,type:t}),base64Decode:s=>Array.from(Buffer.from(s,'base64')),base64Encode:b=>Buffer.from(b).toString('base64'),getUuid:()=>require('crypto').randomUUID(),formatDate:(d,tz,f)=>{const s=new Date(d.getTime()+7*3600e3).toISOString();return f==='HH:mm'?s.slice(11,16):f==='yyyy-MM-dd HH:mm'?s.slice(0,10)+' '+s.slice(11,16):f==='yyyy-MM'?s.slice(0,7):s.slice(0,10)}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>PROPS[k]||null,setProperty:(k,v)=>{PROPS[k]=v},deleteProperty:k=>{delete PROPS[k]}})},
 ScriptApp:{getProjectTriggers:()=>TRIG.slice(),deleteTrigger(t){const i=TRIG.indexOf(t);if(i>=0)TRIG.splice(i,1)},newTrigger:fn=>{const t={getHandlerFunction:()=>fn,fn,hour:null};return {timeBased(){return this},onMonthDay(){return this},atHour(h){t.hour=h;return this},inTimezone(){return this},everyDays(){return this},create(){TRIG.push(t)}}}},
 UrlFetchApp:{fetch:(u,o)=>{TG.push({u,p:o&&o.payload});return {getContentText:()=>'{"ok":true}'}}},Logger:{log(){}},
 console,Date,JSON,Number,String,Object,Math,isFinite};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(ROOT+'/Code.gs','utf8'),ctx);
// pre-existing dashboard data written by the OLD script (dates already converted by Sheets)
const k=SS.insertSheet('Keuangan');k.v=[['id','tanggal','jenis','kategori','jumlah','channel','catatan'],['old1',new Date('2026-11-01T00:00:00+07:00'),'Income','Sales',500000,'Instagram','lama']];k.f=[[],[]];
let hits={get:0,post:0};
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/exec'){
  const send=o=>{res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});res.end(o.t)};
  if(req.method==='GET'){hits.get++;return send(ctx.doGet({parameter:Object.fromEntries(u.searchParams)}))}
  let b='';req.on('data',d=>b+=d);req.on('end',()=>{hits.post++;send(ctx.doPost({postData:{contents:b}}))});return;
 }
 // test hooks: /call?fn=tutupBuku&a=2026-11&b=1 runs a Code.gs function; /prop?k=&v= sets a script property; /tg lists Telegram calls
 if(u.pathname==='/call'){const a=[u.searchParams.get('a'),u.searchParams.get('b')==='1'];res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(ctx[u.searchParams.get('fn')](...a)))}
 if(u.pathname==='/prop'){PROPS[u.searchParams.get('k')]=u.searchParams.get('v');res.writeHead(200);return res.end('ok')}
 // /drive?op=add&name=&at=<ms> adds a fake backup file; op=list shows files; op=failcopy&v=1 makes makeCopy fail; op=edit&sheet=&r=&c=&val= edits a cell of the live Sheet
 if(u.pathname==='/drive'){const op=u.searchParams.get('op');res.writeHead(200,{'Content-Type':'application/json'});
  if(op==='add'){const fo=Object.values(FOLDERS)[0],nid='ss-'+(++bookN),b=new Book(nid);b.sheets._meta=new Sheet('_meta');b.sheets._meta.v=[['bukuTutup',''],['dashVer','0'],['posEpoch','0']];b.sheets._meta.f=[[],[],[]];BOOKS[nid]=b;mkFile(nid,u.searchParams.get('name'),fo.id,Number(u.searchParams.get('at')))}
  if(op==='age'){FILES[u.searchParams.get('id')].at=Number(u.searchParams.get('at'))}
  if(op==='failcopy')globalThis.__failCopy=u.searchParams.get('v')==='1';
  if(op==='edit'){const sh=SS.sheets[u.searchParams.get('sheet')];sh.cell(+u.searchParams.get('r'),+u.searchParams.get('c'));sh.v[+u.searchParams.get('r')-1][+u.searchParams.get('c')-1]=u.searchParams.get('val')}
  return res.end(JSON.stringify(Object.values(FILES).filter(f=>f.folder).map(f=>({id:f.id,name:f.name,trashed:f.trashed,at:f.at}))))}
 if(u.pathname==='/triggers'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(TRIG.map(t=>({fn:t.fn,hour:t.hour}))))}
 if(u.pathname==='/tg'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(TG))}
 if(u.pathname==='/dump'){res.writeHead(200,{'Content-Type':'application/json'});const o={};for(const n in SS.sheets)o[n]={v:SS.sheets[n].v.slice(0,SS.sheets[n].getLastRow()),f:SS.sheets[n].f.slice(0,3)};return res.end(JSON.stringify({hits,o}))}
 const f=path.join(ROOT,u.pathname);if(fs.existsSync(f)&&fs.statSync(f).isFile()){const T={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.md':'text/plain'};res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});return res.end(fs.readFileSync(f))}
 res.writeHead(404);res.end();
}).listen(8765,()=>console.log('listening'));
