// Dashboard loads POS Stok step by step (Code.gs v25): the first load is full, later loads only fetch rows changed since the
// last load (merged by id into the saved copy), a full load again after "Mulai baru" / tutup buku (marker changes) and at least
// once a day. The saved copy always equals the Sheet. Sample data only. Needs the fake server.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(200)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(URL_,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
const call=(fn,a)=>fetch(B+'/call?fn='+fn+(a?'&a='+a:'')).then(r=>r.text());
const mv=(id,d,qty,o={})=>Object.assign({id,tanggal:d,jam:'10:00',produk:'Gamis Alpha',dari:'Supplier',ke:'Toko A',qty,oleh:'x',catatan:'',status:'ok',jenis:'',ref:'',pid:'pa',t:String(Date.parse(d+'T10:00:00+07:00'))},o);
(async()=>{
 await post({data:{Stok:[{id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active',cogs:100000}],Store:[{id:'s1',name:'Toko A',type:'Physical store'}]}});
 await post({action:'upsert',rows:{'POS Stok':[mv('a1','2026-10-03',10),mv('a2','2026-11-04',5),mv('a3','2026-11-05',7)]}});
 const br=await chromium.launch(),errs=[];
 const D=await (await br.newContext({viewport:{width:1280,height:850}})).newPage();D.on('pageerror',e=>errs.push(e.message));
 const gets=[];D.on('request',r=>{if(r.url().startsWith(URL_)&&r.method()==='GET')gets.push(r.url())});
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1&&(S.pos.stok||[]).length===3),10000,'first load');
 ok(!/stokSince/.test(gets[0]),'first load is a full load');
 const ids=()=>D.evaluate(()=>(S.pos.stok||[]).map(x=>x.id+':'+x.qty+':'+x.status).sort().join());
 const sheet=async()=>(await (await fetch(B+'/dump')).json());
 const sheetIds=async()=>{const o=await sheet(),t=(o.o||o)['POS Stok'],h=t.v[0];return t.v.slice(1).filter(r=>r[0]!=='').map(r=>{const x=Object.fromEntries(h.map((k,i)=>[k,r[i]]));return x.id+':'+x.qty+':'+x.status}).sort().join()};
 ok(await ids()===await sheetIds(),'saved copy = Sheet after the first load');
 // new row + an edited row + a voided row
 await sleep(60);
 await post({action:'upsert',rows:{'POS Stok':[mv('a4','2026-12-01',3),mv('a2','2026-11-04',6),mv('a3','2026-11-05',7,{status:'void'})]}});
 const n0=gets.length;await D.evaluate(()=>pullSheets());await until(()=>gets.length>n0,5000,'second load');await sleep(500);
 ok(/stokSince=\d+/.test(gets[n0]),'second load asks only for rows changed since the last load');
 ok(await ids()===await sheetIds(),'saved copy = Sheet after an incremental load (new, edited and voided rows): '+await ids());
 const got=await D.evaluate(()=>S.pos.stok.length);ok(got===4,'4 rows kept in the saved copy ('+got+')');
 // nothing changed
 await sleep(60);const n1=gets.length;await D.evaluate(()=>pullSheets());await until(()=>gets.length>n1,5000,'third load');await sleep(400);
 ok(await ids()===await sheetIds(),'a load without changes keeps the copy');
 // tutup buku changes the marker: full load, summaries replace the details
 await D.evaluate(()=>{});await call('tutupBuku','2026-11');
 const n2=gets.length;await D.evaluate(()=>pullSheets());await until(()=>gets.length>n2,5000,'after closing');await sleep(500);
 ok(await ids()===await sheetIds(),'after tutup buku the copy = Sheet (full load, no leftover details): '+await ids());
 ok(await D.evaluate(()=>!S.pos.stok.some(x=>x.id==='a2')&&S.pos.stok.some(x=>String(x.id).startsWith('TB-'))),'detail rows replaced by the summary rows');
 // a full load at least once a day
 await D.evaluate(()=>{S.cfg.stokFull=Date.now()-25*3600e3});
 const n3=gets.length;await D.evaluate(()=>pullSheets());await until(()=>gets.length>n3,5000,'daily full');
 ok(!/stokSince/.test(gets[n3]),'after a day the load is full again');
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
