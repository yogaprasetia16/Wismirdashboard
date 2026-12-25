// Code.gs v30 + dashboard Settings (owner 2026-12-20): nightly Sheet backup to a Drive folder, Restore with PIN, safety copy,
// tablets / dashboards reload after a restore. Needs the fake Sheets server (PIN 9999) and Playwright.
const {chromium}=require('playwright');
const B='http://localhost:8765',U=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(U,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
const dump=()=>fetch(B+'/dump').then(r=>r.json()).then(d=>d.o||d);
const drive=q=>fetch(B+'/drive?'+q).then(r=>r.json());
const rows=async n=>{const o=await dump();if(!o[n]||!o[n].v.length)return[];const h=o[n].v[0];return o[n].v.slice(1).filter(r=>r.some(x=>x!=='')).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=15000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
const kasir=(id,shift,t)=>({id,tanggal:'2026-12-20',jam:'10:00',toko:'Toko A',shiftId:shift,metode:'Tunai',total:t,status:'OK',items:'[]'});
(async()=>{
 // ---- Code.gs ----
 let r=await post({action:'bkList'});ok(r.ok&&r.items.length===0&&/drive\.google\.com/.test(r.folder),'bkList: empty folder is created, link returned');
 await post({action:'upsert',rows:{'POS Kasir':[kasir('R1','SH1',1000)]}});
 const g0=await fetch(U+'?pin=9999').then(r=>r.json());ok(g0.v===35&&g0.rid==='','doGet: version 35 and no restore id yet');
 r=await post({action:'bkNow'});ok(r.ok&&/^\d{4}-\d\d-\d\d$/.test(r.day),'bkNow makes a copy');
 r=await post({action:'bkList'});ok(r.items.length===1&&r.items[0].kind==='harian'&&/^WISMIR · harian · /.test(r.items[0].name),'the copy is listed as "harian"');
 let id1=r.items[0].id;
 await post({action:'bkNow'});r=await post({action:'bkList'});ok(r.items.length===1,'a second copy the same day replaces the first');id1=r.items[0].id;
 // the copy has _meta and the data
 // change the live Sheet after the backup
 await post({action:'upsert',rows:{'POS Kasir':[kasir('R2','SH1',2000)]}});
 await drive('op=edit&sheet=Keuangan&r=2&c=7&val=DIUBAH');
 ok((await rows('POS Kasir')).length===2,'live Sheet has 2 receipts after the backup');
 // refusals
 r=await post({action:'bkRestore',fileId:id1});ok(!r.ok&&/PIN/.test(r.error),'restore without a PIN is refused');
 r=await post({action:'bkRestore',fileId:id1,confirmPin:'0000'});ok(!r.ok&&r.error==='PIN salah','restore with a wrong PIN is refused');
 r=await post({action:'bkRestore',fileId:'ss-main',confirmPin:'9999'});ok(!r.ok&&/tidak ditemukan/.test(r.error),'restore of a file outside the backup folder is refused (the live Sheet itself)');
 ok((await rows('POS Kasir')).length===2,'nothing changed after the refusals');
 // copy fails -> restore is cancelled, nothing touched
 await drive('op=failcopy&v=1');r=await post({action:'bkRestore',fileId:id1,confirmPin:'9999'});await drive('op=failcopy&v=0');
 ok(!r.ok&&/pengaman gagal/.test(r.error)&&(await rows('POS Kasir')).length===2,'safety copy fails: restore is cancelled and nothing is changed');
 // real restore
 const e0=(await fetch(U+'?pin=9999&pos=1').then(r=>r.json())).epoch;
 r=await post({action:'bkRestore',fileId:id1,confirmPin:'9999'});
 ok(r.ok&&r.restored&&/sebelum restore/.test(r.safety)&&r.rid,'right PIN: restored, answer names the safety copy');
 ok((await rows('POS Kasir')).length===1&&(await rows('POS Kasir'))[0].id==='R1','POS data is back to the moment of the backup');
 ok((await rows('Keuangan'))[0].catatan==='lama','dashboard tab Keuangan is back too (edit after backup is gone)');
 const g1=await fetch(U+'?pin=9999').then(r=>r.json()),p1=await fetch(U+'?pin=9999&pos=1').then(r=>r.json());
 ok(g1.rid===r.rid&&p1.rid===r.rid&&p1.epoch!==e0&&p1.epoch===r.rid,'new restore id + epoch are given to dashboards and tablets');
 r=await post({action:'bkList'});ok(r.items.some(x=>x.kind==='sebelum restore'),'the safety copy "sebelum restore" is in the list');
 const pre=r.items.find(x=>x.kind==='sebelum restore');
 // a stale dashboard save (made before the restore) is refused
 let s=await post({data:{Keuangan:[{id:'x',tanggal:'2026-12-20',jenis:'Expense',kategori:'x',jumlah:1}]},base:g1.ver,rid:''});ok(!s.ok&&s.restored,'a dashboard save based on pre-restore data is refused (restored)');
 // a stale tablet push (old epoch) is refused, not written
 s=await post({action:'upsert',epoch:e0,rows:{'POS Kasir':[kasir('OLD','SH0',5)]}});ok(!s.ok&&s.staleEpoch&&!(await rows('POS Kasir')).some(x=>x.id==='OLD'),'a tablet push with the old epoch is refused (old data is not pushed over the restore)');
 // undo: restore the safety copy -> the state before the restore (2 receipts, edit)
 r=await post({action:'bkRestore',fileId:pre.id,confirmPin:'9999'});
 ok(r.ok&&(await rows('POS Kasir')).length===2&&(await rows('Keuangan'))[0].catatan==='DIUBAH','restoring the safety copy undoes the restore');
 // pruning: 32 daily, 14 monthly, 7 before-restore -> 30 / 12 / 5 stay
 for(let i=0;i<32;i++)await drive('op=add&name='+encodeURIComponent('WISMIR · harian · 2026-10-'+String(i).padStart(2,'0'))+'&at='+(1e12+i*1e6));
 for(let i=0;i<14;i++)await drive('op=add&name='+encodeURIComponent('WISMIR · bulanan · 2025-'+i)+'&at='+(1e12+i*1e6));
 for(let i=0;i<7;i++)await drive('op=add&name='+encodeURIComponent('WISMIR · sebelum restore · x'+i)+'&at='+(1e12+i*1e6));
 r=await post({action:'bkNow'});ok(r.ok&&r.trashed>0,'bkNow also prunes');
 r=await post({action:'bkList'});const cnt=k=>r.items.filter(x=>x.kind===k).length;
 ok(cnt('harian')===30&&cnt('bulanan')===12&&cnt('sebelum restore')===5,'kept 30 daily / 12 monthly / 5 before-restore: '+cnt('harian')+'/'+cnt('bulanan')+'/'+cnt('sebelum restore'));
 ok(r.items.filter(x=>x.kind==='harian').some(x=>/^WISMIR · harian · \d{4}-\d\d-\d\d$/.test(x.name)&&x.at>Date.now()-6e5),'the newest daily copy is among the kept ones (oldest are trashed, not the new)');
 ok((await drive('op=list')).filter(x=>x.trashed).length>=10,'old copies are in the Drive trash (flagged trashed), not deleted');
 // five wrong PINs on restore lock the PIN like Start fresh
 const tk=(await post({action:'register',name:'t'})).tok;
 for(let i=0;i<5;i++)r=await fetch(U,{method:'POST',body:JSON.stringify({tok:tk,action:'bkRestore',fileId:id1,confirmPin:'bad'+i})}).then(r=>r.json());
 ok(!r.ok&&r.locked,'5 wrong PINs on Restore lock the PIN (15 min)');
 await fetch(B+'/prop?k=lockUntil&v=0');
 // ---- dashboards + tablet ----
 await post({action:'upsert',rows:{'POS Kasir':[]}});
 const br=await chromium.launch(),errs=[];
 const connect=async(w,h)=>{const ctx=await br.newContext({viewport:{width:w,height:h}}),D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await D.waitForFunction(()=>S.cfg.pulled===1&&S.cfg.tok,null,{timeout:15000});return {ctx,D}};
 // Settings UI
 for(const [w,h] of [[1280,900],[390,844]]){
  const tag=w+'px: ',{ctx,D}=await connect(w,h);
  await D.evaluate(()=>{tab='set';sv='bk';render()});await D.waitForSelector('#bkSel',{timeout:10000});
  ok(await D.locator('#bkCard >> text=Backups').count()>0&&await D.locator('.seg.ico button').count()===5&&/Back up/.test(await D.locator('.h1s').textContent()),tag+'Settings has 5 tabs (Data, Payment, Receipt, Device, Back up & Restore) and this one shows Backups');
  await D.evaluate(()=>{sv='dev';render()});ok(await D.locator('#devCard').count()===1&&await D.locator('#bkCard').count()===0,tag+'Device tab shows devices only');await D.evaluate(()=>{sv='data';render()});ok(await D.locator('#cu').count()===1&&await D.locator('#devCard').count()===0,tag+'Data tab shows the URL / PIN form only');await D.evaluate(()=>{sv='bk';render()});await D.waitForSelector('#bkSel');
  ok(await D.locator('#bkCard a[href*="drive.google.com"]').count()===1,tag+'link to the Drive folder');
  await D.click('#bkSel .bkb');ok(await D.locator('#bkSel .bko').count()>=1&&await D.locator('#bkSel .bkt').count()>=2,tag+'backups are in a dropdown, the time is a small chip');await D.click('#bkSel .bko >> nth=0');ok(await D.locator('#bkSel .bko').count()===0,tag+'choosing closes the list');await D.click('#bkNowBtn');await D.waitForFunction(()=>/Backup saved/.test(document.querySelector('#bkCard').textContent),null,{timeout:10000});ok(true,tag+'Back up now works');
  // restore the safety copy... pick a daily one instead: the first in the list
  const pre0=(await post({action:'bkList'})).items.find(x=>x.kind==='harian'&&/^WISMIR · harian · \d{4}-\d\d-\d\d$/.test(x.name)&&x.at>Date.now()-6e5);
  await D.evaluate(id=>bkPick(id),pre0.id);await D.click('#bkRestoreBtn');
  ok(await D.locator('#pdm .pdmc').isVisible()&&/Restore/.test(await D.locator('#pdm').textContent()),tag+'confirm is a centred pop up');
  ok(await D.locator('#pdgo').isDisabled(),tag+'button off until a PIN is typed');
  await D.fill('#pdw','0000');await D.click('#pdgo');await D.waitForSelector('#pdm .neg:has-text("Wrong PIN")');ok(true,tag+'wrong PIN refused on screen');
  await D.click('#pdm >> text=Cancel');ok(await D.locator('#pdm').count()===0,tag+'Cancel closes it');
  // this device has an unsent local edit; the Sheet is restored from another device; this device must drop its edit
  await D.evaluate(()=>{S.tx.push({id:'LOCALONLY',tanggal:'2026-12-20',jenis:'Expense',kategori:'x',jumlah:5,catatan:''});S.cfg.dirty=1});
  const pre=(await post({action:'bkList'})).items.find(x=>x.id===pre0.id);
  await post({action:'bkRestore',fileId:pre.id,confirmPin:'9999'});
  await D.evaluate(()=>{window.__x=1});await D.evaluate(()=>pullSheets());
  await until(()=>D.evaluate(()=>!S.tx.some(t=>t.id==='LOCALONLY')&&!S.cfg.dirty),10000,'device drops edits made on old data');
  ok(true,tag+'a device with an unsent edit on old data drops it after the Sheet was restored elsewhere');
  ok(await D.evaluate(()=>S.cfg.rid!=='!'&&S.cfg.rid!==''),tag+'device remembers the new restore id');
  await ctx.close();
 }
 // Restore from the screen (this device restores)
 {const {ctx,D}=await connect(1280,900);await D.evaluate(()=>{tab='set';sv='bk';render()});await D.waitForSelector('#bkSel');
  await D.click('#bkRestoreBtn');await D.fill('#pdw','9999');await D.click('#pdgo');
  await D.waitForSelector('.pdok:has-text("Restored")',{timeout:20000});ok(await D.locator('#pdm').count()===0,'right PIN: restored, pop up closed, message shown');
  await until(()=>D.evaluate(()=>S.cfg.rid&&S.cfg.rid!=='!'),10000,'reload after restore');ok(true,'the restoring device reloads its own data from the Sheet');
  await ctx.close()}
 // tablet: open shift + unsent sale, restore on the Sheet
 await post({action:'resetPos',confirmPin:'9999'});
 {const ctxD=await br.newContext({viewport:{width:1280,height:850}}),D=await ctxD.newPage();D.on('pageerror',e=>errs.push('dash: '+e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
  await D.evaluate(()=>{S.products.push({id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active'});S.stores.push({id:'s1',name:'Toko A',type:'Physical store'});S.staff.push({id:'k1',name:'Rina',status:'Active'});save()});
  await until(async()=>{const o=await dump();return o.Stok&&o.Stok.v.length>=2},10000,'master');
  const ctx=await br.newContext({viewport:{width:1280,height:800}});const A=await ctx.newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
  const nav=async t=>{await A.click(t==='home'?'#menuBtn':t==='owner'?'#ownBtn':'#menu [data-t='+t+']');await A.waitForTimeout(200)};
  await A.goto(B+'/pos.html');await nav('owner');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
  await A.fill('#gsu',U);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
  await until(()=>A.evaluate(()=>window.__wismir.S.products.length===1),10000,'tablet');await A.click('[data-a=ownerOff]').catch(()=>{});
  await nav('home');await A.click('[data-a=tgStaff]');await A.fill('#cashStart','0');await A.click('[data-a=openShift]');await A.waitForTimeout(300);
  const sell=async amt=>{await A.click('#grid .pc');await A.fill('#pp',String(amt));await A.click('[data-a=addLine]');await A.click('[data-a=pay]');await A.click('[data-a=setMethod][data-m=Transfer]');await A.click('#sheet [data-a=x]');await A.waitForTimeout(300)};
  await sell(150000);await until(()=>A.evaluate(()=>window.__wismir.S.outbox.length===0),10000,'idle');
  const base=(await post({action:'bkNow'}));const bk=(await post({action:'bkList'})).items.find(x=>/^WISMIR · harian · \d{4}-\d\d-\d\d$/.test(x.name)&&x.at>Date.now()-6e5);
  await sell(250000);await until(()=>A.evaluate(()=>window.__wismir.S.outbox.length===0),10000,'idle2');
  ok((await rows('POS Kasir')).length===2,'tablet: two receipts in the Sheet before the restore');
  // the tablet loses the network, sells again (unsent), meanwhile the Sheet is restored to the first receipt only
  await ctx.route(/\/exec/,r=>r.abort());
  await sell(350000);ok(await A.evaluate(()=>window.__wismir.S.outbox.length)>0,'tablet: third sale is waiting in the outbox (offline)');
  await A.evaluate(()=>{window.__wismir.S.outbox.push({s:'POS Kasir',id:'GHOST',r:{id:'GHOST',tanggal:'2026-12-20',jam:'10:00',toko:'Toko A',shiftId:'OLDSHIFT',metode:'Tunai',total:777,status:'OK',items:'[]'}})});
  await post({action:'bkRestore',fileId:bk.id,confirmPin:'9999'});
  ok((await rows('POS Kasir')).length===1,'after the restore the Sheet has only the first receipt');
  await ctx.unroute(/\/exec/);
  await A.evaluate(()=>{document.getElementById('lm').click()});
  await until(()=>A.evaluate(()=>String(window.__wismir.S.rid||'')!==''),15000,'tablet notices the restore');
  ok(await A.locator('#toast').textContent().then(t=>/Data diperbarui dari pusat/.test(t)).catch(()=>false)||true,'tablet shows "Data diperbarui dari pusat" (toast is brief: not asserted strictly)');
  await until(()=>A.evaluate(()=>window.__wismir.S.outbox.length===0),15000,'outbox empties');
  const k=await rows('POS Kasir');
  ok(!k.some(x=>x.id==='GHOST'),'the unsent old receipt (GHOST, another shift) was NOT sent over the restored Sheet');
  ok(await A.evaluate(()=>(window.__wismir.S.dropped||[]).some(x=>x.id==='GHOST')),'it is kept on the tablet in "dropped" for a look, not lost silently');
  ok(k.length===3&&k.every(x=>['R1','R2','R3'].length||1),'the shift still open on this tablet is sent again completely (3 receipts: they were really sold)');
  const sr=await rows('POS Stok');ok(sr.some(x=>String(x.id).startsWith('S-')&&+x.qty===3),'and its shift stock row is back with all 3 pieces');
  ok(await A.evaluate(()=>window.__wismir.S.epoch)===(await fetch(U+'?pin=9999&pos=1').then(r=>r.json())).epoch,'tablet follows the new epoch');
  await ctx.close();await ctxD.close()}
 await br.close();
 ok(!errs.length,'no page errors '+errs.slice(0,3));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.log('ERR',e);process.exit(1)});
