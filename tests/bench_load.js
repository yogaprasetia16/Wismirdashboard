// Speed check of the dashboard load (doGet): how many Sheet cells the script reads and how many bytes it answers, for a year of
// sample data, first (full) load and a repeat load. Usage: node bench_load.js <path to Code.gs> [inc]
// "inc" = send the incremental parameters of the newest dashboard (incSince / incKey / prodFrom) and also the older stokSince / stokKey.
// Real Apps Script time is roughly proportional to the cells read, so fewer cells and bytes = faster. Sample data only.
const fs=require('fs'),vm=require('vm'),path=require('path');
const file=path.resolve(process.argv[2]||path.join(__dirname,'..','Code.gs')),inc=process.argv[3]==='inc';
const cnt={cells:0,calls:0};
function Sheet(name){this.name=name;this.v=[];this.f=[]}
Sheet.prototype.getLastRow=function(){return this.v.length};
Sheet.prototype.getLastColumn=function(){return this.v.reduce((m,r)=>Math.max(m,r.length),0)};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.cell=function(r,c){while(this.v.length<r){this.v.push([]);this.f.push([])}const row=this.v[r-1];while(row.length<c)row.push('')};
Sheet.prototype.getRange=function(r,c,nr=1,nc=1){const sh=this;const R={
 getValues(){cnt.cells+=nr*nc;cnt.calls++;const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++){sh.cell(r+i,c+j);row.push(sh.v[r+i-1][c+j-1])}o.push(row)}return o},
 setValues(m){for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){sh.cell(r+i,c+j);sh.v[r+i-1][c+j-1]=m[i][j]}return R},
 setNumberFormat(){return R},setNumberFormats(){return R},clearContent(){for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){sh.cell(r+i,c+j);sh.v[r+i-1][c+j-1]=''}return R},setFontWeight(){return R}};return R};
const PROPS={PIN:'9999'},SS={sheets:{},getSheetByName(n){return this.sheets[n]||null},insertSheet(n){return this.sheets[n]=new Sheet(n)},getSpreadsheetTimeZone(){return 'Asia/Jakarta'}};
const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>SS},ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},
 Utilities:{formatDate:(d,tz,f)=>{const s=new Date(d.getTime()+7*3600e3).toISOString();return f==='HH:mm'?s.slice(11,16):s.slice(0,10)}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>PROPS[k]||null,setProperty:(k,v)=>{PROPS[k]=v},deleteProperty:k=>{delete PROPS[k]}})},console,Date,JSON,Number,String,Object,Math,isFinite};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
const HEADERS=vm.runInContext('HEADERS',ctx),POSC=vm.runInContext('POS',ctx),colsFor=n=>vm.runInContext('colsFor('+JSON.stringify(n)+')',ctx);
const fill=(n,rows)=>{const sh=SS.insertSheet(n),cols=colsFor(n);sh.v=[cols.slice()].concat(rows.map(o=>cols.map(c=>o[c]==null?'':o[c])));sh.f=sh.v.map(()=>[])};
const day=i=>{const d=new Date(Date.UTC(2026,11,19)-i*864e5);return d.toISOString().slice(0,10)};
const stores=['Toko A','Toko B','Online'],pids=Array.from({length:120},(_,i)=>'p'+i);
// a year of data (months closed into the archive are not in POS Stok: 3 months of details + summaries)
const kasir=[],stok=[],shift=[],absen=[],audit=[],keu=[];let rid=0,now0=Date.now()-86400e3*400;
for(let d=364;d>=0;d--)stores.forEach((s,si)=>{const sid='SH'+d+'-'+si;shift.push({id:sid,tanggal:day(d),toko:s,totalPenjualan:3e6,transaksi:25,_upd:now0+d});
 for(let k=0;k<3;k++)absen.push({id:'A'+d+si+k,tanggal:day(d),toko:s,nama:'Rina',shiftId:sid,_upd:now0+d});
 for(let r=0;r<18;r++){const it=[{pid:pids[(r*7+d)%120],qty:1+r%3,price:150000},{pid:pids[(r*11+d)%120],qty:1,price:125000}];
  kasir.push({id:'R'+(rid++),tanggal:day(d),jam:'10:00',toko:s,shiftId:sid,metode:'Tunai',total:275000,dibayar:300000,kembalian:25000,rincian:'Gamis x1, Blus x1 '+'.'.repeat(60),status:'OK',items:JSON.stringify(it),pays:'[{"m":"Tunai","a":275000}]',t:String(now0+d),_upd:now0+d})}
 if(d<90)pids.slice(0,40).forEach(p=>stok.push({id:'S-'+sid+'-'+p,tanggal:day(d),jam:'10:00',produk:'Produk '+p,dari:s,ke:'Sale',qty:2,oleh:'Sistem',status:'ok',jenis:'sale',ref:sid,pid:p,t:String(now0+d),_upd:now0+d,nilai:300000}))});
for(let i=0;i<1500;i++)keu.push({id:'k'+i,tanggal:day(i%365),jenis:'Expense',kategori:'Iklan',jumlah:100000});
for(let i=0;i<300;i++)audit.push({id:'Toko A|f'+i+'.jpg',toko:'Toko A',produk:'P'+i,foto:'f'+i+'.jpg',status:'{"S":"ok","M":"low"}',oleh:'Rina',waktu:'x',t:'1',_upd:now0});
fill('POS Kasir',kasir);fill('POS Stok',stok);fill('POS Shift',shift);fill('POS Absen',absen);fill('POS Audit',audit);fill('Keuangan',keu);
fill('Stok',pids.map(p=>({id:p,nama:'Produk '+p,sku:p,cogs:100000,aktif:'Active'})));
const load=(extra)=>{cnt.cells=0;cnt.calls=0;const t=Date.now();const r=ctx.doGet({parameter:Object.assign({pin:'9999'},extra||{})});const body=r.t,j=JSON.parse(body);return {cells:cnt.cells,calls:cnt.calls,kb:Math.round(body.length/1024),ms:Date.now()-t,j}};
const show=(l,r)=>console.log(l.padEnd(34),('cells '+r.cells).padEnd(14),('calls '+r.calls).padEnd(10),('answer '+r.kb+' KB').padEnd(16),'cpu '+r.ms+' ms');
console.log('file:',path.basename(file),inc?'(incremental parameters)':'(no incremental parameters)','· rows: Kasir',kasir.length,'Stok',stok.length,'Shift',shift.length,'Absen',absen.length,'Audit',audit.length);
const full=load();show('first load (full)',full);
let extra={};
if(inc){const st=full.j.stok||{};const since=Math.max(0,(st.now||Date.now())-5000);extra={stokSince:since,stokKey:st.key,incSince:since,incKey:st.key,prodFrom:'2026-11'}}
else if(full.j.stok){const since=Math.max(0,full.j.stok.now-5000);extra={stokSince:since,stokKey:full.j.stok.key}}
const rep=load(extra);show('repeat load (nothing changed)',rep);
console.log(JSON.stringify({first:{cells:full.cells,kb:full.kb},repeat:{cells:rep.cells,kb:rep.kb}}));
