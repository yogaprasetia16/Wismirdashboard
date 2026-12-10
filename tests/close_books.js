// Tutup buku stok bulanan (Code.gs v24): old months of POS Stok are rolled up (1 row per month + product + from + to + kind
// [+ COGS on the date, + shift store]), the details go to 'POS Stok Arsip', a full copy to 'POS Stok Cadangan', the month is locked.
// Checks: stock per product x location, sales totals and supplier value stay the same; dry run changes nothing; old tablets block it;
// locked month refuses writes; Telegram report; a tablet that already holds the details drops them and does not count twice.
// Needs the fake server (node fake_sheets_server.js). Sample data is made up.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dump=async()=>(await (await fetch(B+'/dump')).json()).o||(await (await fetch(B+'/dump')).json());
const rows=(o,tab)=>{const t=o[tab];if(!t||!t.v.length)return[];const h=t.v[0];return t.v.slice(1).filter(r=>r[0]!=='').map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
const post=b=>fetch(URL_,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
const call=(fn,a,b)=>fetch(B+'/call?fn='+fn+(a?'&a='+a:'')+(b?'&b=1':'')).then(r=>r.text()).then(t=>t?JSON.parse(t):null);
const prop=(k,v)=>fetch(B+'/prop?k='+k+'&v='+v);
const stockOf=l=>{const m={};l.forEach(x=>{if(x.status==='void')return;const q=+x.qty||0,p=x.pid;if(x.ke)m[p+'|'+x.ke]=(m[p+'|'+x.ke]||0)+q;if(x.dari)m[p+'|'+x.dari]=(m[p+'|'+x.dari]||0)-q});return m};
const same=(a,b)=>{const k=new Set([...Object.keys(a),...Object.keys(b)]);return [...k].every(x=>(a[x]||0)===(b[x]||0))};
const mv=(id,d,pid,dari,ke,qty,o={})=>Object.assign({id,tanggal:d,jam:'10:00',produk:pid==='pa'?'Gamis Alpha':'Tunik Beta',dari,ke,qty,oleh:'Toko A',catatan:'',status:'ok',jenis:'',ref:'',pid,t:String(Date.parse(d+'T10:00:00+07:00')+(+id.replace(/\D/g,'')||0))},o);
(async()=>{
 // ---- master data + history ----
 await post({data:{Stok:[{id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active',cogs:100000},{id:'pb',nama:'Tunik Beta',sku:'BB02',min:3,aktif:'Active',cogs:50000}],
  Store:[{id:'s1',name:'Toko A',type:'Physical store'},{id:'s2',name:'Toko B',type:'Physical store'},{id:'s3',name:'Gudang',type:'Warehouse'}],
  Staff:[{id:'k1',name:'Rina',aktif:'Active'}],
  COGS:[{id:'c-pa-start',pid:'pa',dari:'',cogs:100000},{id:'c-pa-2026-11-15',pid:'pa',dari:'2026-11-15',cogs:120000}]}});
 const hist=[
  mv('m1','2026-10-03','pa','Supplier','Gudang',20),mv('m2','2026-10-04','pb','Supplier','Gudang',30),
  mv('m3','2026-10-10','pa','Gudang','Toko A',8),mv('m4','2026-10-10','pa','Gudang','Toko B',6),
  mv('m5','2026-11-05','pa','Supplier','Gudang',10),mv('m6','2026-11-20','pa','Supplier','Gudang',10),mv('m7','2026-11-09','pa','Toko A','Supplier',2),
  mv('m8','2026-11-07','pa','Gudang','Toko A',5),mv('m9','2026-11-08','pa','Gudang','Toko A',1),
  mv('S-sh1-pa','2026-11-10','pa','Toko A','Sale',4,{jenis:'sale',ref:'sh1',nilai:400000,oleh:'Sistem'}),
  mv('S-sh3-pa','2026-11-12','pa','Toko A','Sale',2,{jenis:'sale',ref:'sh3',nilai:220000,oleh:'Sistem'}),
  mv('S-sh2-pa','2026-11-12','pa','Toko B','Sale',3,{jenis:'sale',ref:'sh2',nilai:330000,oleh:'Sistem'}),
  mv('S-sh2-pb','2026-11-12','pb','Toko B','Sale',2,{jenis:'sale',ref:'sh2',nilai:100000,oleh:'Sistem'}),
  mv('D-77-0-pa','2026-11-13','pa','Toko A','Sale',1,{jenis:'sale',ref:'D-2026-11-13-Online',nilai:150000}),
  mv('m10','2026-11-14','pb','Gudang','Toko A',99,{status:'void'}),
  mv('op-2026-11-30-pa-Toko A','2026-11-30','pa','Toko A','Toko A',0,{jenis:'opname',qty:0}),
  mv('m11','2026-12-02','pa','Gudang','Toko A',3),mv('S-sh9-pa','2026-12-03','pa','Toko A','Sale',1,{jenis:'sale',ref:'sh9',nilai:110000})];
 await post({action:'upsert',rows:{'POS Shift':[{id:'sh1',tanggal:'2026-11-10',toko:'Toko A'},{id:'sh3',tanggal:'2026-11-12',toko:'Toko A'},{id:'sh2',tanggal:'2026-11-12',toko:'Toko B'},{id:'sh9',tanggal:'2026-12-03',toko:'Toko A'}],'POS Stok':hist}});
 let o=await dump();const orig=rows(o,'POS Stok');
 ok(orig.length===hist.length,'history written ('+orig.length+' rows)');
 const stock0=stockOf(orig);

 // ---- a tablet that already holds the details (before the books are closed) ----
 const br=await chromium.launch();const errs=[];
 const A=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
 await A.goto(B+'/pos.html');await A.click('#ownBtn');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
 await A.fill('#gsu',URL_);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
 await until(()=>A.evaluate(h=>window.__wismir.S.moves.length===h,hist.length),10000,'tablet pull');
 const tabStock=()=>A.evaluate(()=>{const m={};window.__wismir.S.moves.forEach(x=>{if(x.status==='void')return;if(x.to)m[x.pid+'|'+x.to]=(m[x.pid+'|'+x.to]||0)+x.qty;if(x.from)m[x.pid+'|'+x.from]=(m[x.pid+'|'+x.from]||0)-x.qty});return m});
 ok(same(await tabStock(),stock0),'tablet stock = sheet stock before closing');

 // ---- dry run changes nothing; Telegram not connected yet ----
 let r=await call('tutupBuku','2026-11',true);
 ok(r.ok&&/CEK/.test(r.text),'dry run ok: '+r.text.slice(0,150));
 ok(rows(await dump(),'POS Stok').length===hist.length&&!(await dump())['POS Stok Arsip'],'dry run changed nothing');
 r=await call('tutupBuku','2026-12',true);ok(!r.ok&&/sudah lewat/.test(r.text),'current month cannot be closed');


 // ---- real run through the monthly trigger function, report goes to Telegram ----
 await prop('TG_TOKEN','111:AAAAAAAAAAAAAAAAAAAAAAAA');await prop('TG_CHAT','5');
 await call('tutupBukuOtomatis');
 o=await dump();const now=rows(o,'POS Stok'),arch=rows(o,'POS Stok Arsip'),cad=rows(o,'POS Stok Cadangan');
 const cands=orig.filter(x=>x.tanggal<'2026-12');
 ok(now.length<orig.length,'POS Stok shrank '+orig.length+' → '+now.length);
 ok(arch.length===cands.length,'archive holds every detail row ('+arch.length+')');
 ok(cad.length===orig.length,'full backup copy kept ('+cad.length+')');
 ok(same(stockOf(now),stock0),'stock per product × location unchanged');
 const sale=(l,ref)=>l.filter(x=>x.ke==='Sale'&&x.status!=='void');
 ok(sale(now).reduce((a,x)=>a+x.qty,0)===sale(orig).reduce((a,x)=>a+x.qty,0)&&sale(now).reduce((a,x)=>a+(+x.nilai||0),0)===sale(orig).reduce((a,x)=>a+(+x.nilai||0),0),'sales pieces and rupiah unchanged');
 const nov=now.filter(x=>x.id.startsWith('TB-2026-11'));
 const aSale=nov.find(x=>x.ke==='Sale'&&x.dari==='Toko A'&&x.pid==='pa'&&x.ref==='sh1');
 ok(aSale&&aSale.qty===6&&+aSale.nilai===620000,'Toko A shifts of the same product merged (6 pcs, Rp 620.000), ref = a shift of that store');
 ok(nov.find(x=>x.ke==='Sale'&&x.ref==='')&&nov.find(x=>x.ke==='Sale'&&x.ref==='').qty===1,'manual (online) sale kept apart, no shift store');
 ok(nov.filter(x=>x.dari==='Supplier'&&x.pid==='pa').length===2,'supplier stock in split where the COGS changed mid-month (so the bill does not change)');
 ok(!now.some(x=>x.id==='m10')&&arch.some(x=>x.id==='m10'),'void row only in the archive');
 ok(now.some(x=>x.id==='m11')&&now.some(x=>x.id==='S-sh9-pa'),'December rows untouched');
 const tg=await (await fetch(B+'/tg')).json();
 ok(tg.length>=1&&/BERHASIL/.test(tg[tg.length-1].p||''),'Telegram report sent');
 // supplier value of November (qty x COGS on the date) before = after
 const sup=l=>l.filter(x=>x.status!=='void'&&x.tanggal.startsWith('2026-11')&&(x.dari==='Supplier'||x.ke==='Supplier')&&x.pid==='pa').reduce((a,x)=>a+(x.dari==='Supplier'?1:-1)*x.qty*(x.tanggal>='2026-11-15'?120000:100000),0);
 ok(sup(now)===sup(orig),'November supplier bill unchanged ('+sup(now)+')');

 // ---- the month is locked ----
 const w=await post({action:'upsert',rows:{'POS Stok':[mv('x1','2026-11-15','pa','Gudang','Toko A',1),mv('x2','2026-12-05','pa','Gudang','Toko A',1)]}});
 ok(w.ok&&w.locked===1,'write into the closed month refused (locked=1)');
 const ids=rows(await dump(),'POS Stok').map(x=>x.id);ok(!ids.includes('x1')&&ids.includes('x2'),'only the December row was written');
 // ---- an old tablet (pull without pv) never receives the summary rows ----
 const old=await (await fetch(URL_+'?pos=1&pin=9999&since=0')).json(),nw=await (await fetch(URL_+'?pos=1&pin=9999&since=0&pv=2')).json();
 ok(!old.data['POS Stok'].some(x=>x.id.startsWith('TB-'))&&nw.data['POS Stok'].some(x=>x.id.startsWith('TB-')),'old tablet gets no summary rows, new tablet does');
 // ---- running again does nothing ----
 r=await call('tutupBuku','2026-11');ok(r.ok&&/tidak ada transaksi/.test(r.text),'second run: nothing to do');

 // ---- the tablet drops its details and takes the summaries: no double count ----
 await A.click('#lm');
 await until(()=>A.evaluate(()=>window.__wismir.S.closedTo==='2026-11'),15000,'tablet sees closing');
 await until(async()=>{const l=await A.evaluate(()=>window.__wismir.S.moves.length);return l===now.length+1},20000,'tablet moves after closing');
 const sheetNow=stockOf(rows(await dump(),'POS Stok'));
 ok(same(await tabStock(),sheetNow),'tablet stock = sheet stock after closing (no double count)');
 ok(await A.evaluate(()=>window.__wismir.S.moves.filter(m=>/^\d+$/.test(m.id)===false&&m.id.startsWith('m')&&m.id.length<4&&new Date(m.t).getMonth()===10).length===0),'tablet dropped the November detail rows');
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await br.close();
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
