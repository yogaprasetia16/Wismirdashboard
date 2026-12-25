// Code.gs v29 + dashboard Settings (owner 2026-12-20): registered devices (grouped, rename, revoke) and Start fresh (PIN, backup, then erase).
// Needs the fake Sheets server (PIN 9999) and Playwright.
const {chromium}=require('playwright');
const B='http://localhost:8765',U=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(U,{method:'POST',body:JSON.stringify(b)}).then(r=>r.json());
const dump=()=>fetch(B+'/dump').then(r=>r.json()).then(d=>d.o||d);
const rows=async n=>{const o=await dump();return o[n]?o[n].v.slice(1):[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 // ---- Code.gs actions ----
 const reg=async n=>(await post({action:'register',pin:'9999',name:n})).tok;
 const tD=await reg('Dashboard · MacBook'),tA=await reg('POS Toko A · Tablet 1'),tB=await reg('POS Toko A');
 let r=await post({tok:tD,action:'devList'});
 ok(r.ok&&r.devs.length===3&&r.v===33&&r.devs.every(d=>d.h&&d.n&&d.at),'devList: 3 devices with hash, name, times, version 33');
 ok(!JSON.stringify(r).includes(tD),'devList never returns a key');
 const hB=r.devs.find(d=>d.n==='POS Toko A').h,hD=r.devs.find(d=>/MacBook/.test(d.n)).h;
 r=await post({tok:tD,action:'devRename',h:hB,n:'POS Toko A · iPad Pro'});ok(r.ok,'devRename');
 r=await post({tok:tD,action:'devList'});ok(r.devs.some(d=>d.n==='POS Toko A · iPad Pro'),'new name is listed');
 r=await post({tok:tD,action:'devRevoke',h:hD});ok(!r.ok&&/dipakai/.test(r.error),'a device cannot revoke itself');
 r=await post({tok:tD,action:'devRevoke',h:hB});ok(r.ok&&r.gone===1,'devRevoke removes another device');
 r=await fetch(U+'?tok='+tB+'&pos=1').then(r=>r.json());ok(!r.ok&&r.unreg,'the revoked device is refused');
 // ---- resetPos: PIN + backup ----
 await post({tok:tA,action:'upsert',rows:{'POS Kasir':[{id:'R1',tanggal:'2026-12-01',jam:'10:00',toko:'Toko A',shiftId:'SH1',metode:'Tunai',total:50000,status:'OK',items:'[]'}],'POS Stok':[{id:'M1',tanggal:'2026-12-01',jam:'10:00',produk:'P1',dari:'Toko A',ke:'Sale',qty:2,jenis:'sale',status:'ok'}]}});
 ok((await rows('POS Kasir')).length===1,'trial receipt is in the Sheet');
 r=await post({tok:tD,action:'resetPos'});ok(!r.ok&&/PIN/.test(r.error),'a key without the PIN cannot erase');
 r=await post({tok:tD,action:'resetPos',confirmPin:'0000'});ok(!r.ok&&r.error==='PIN salah','a wrong PIN is refused');
 ok((await rows('POS Kasir')).length===1,'nothing erased after the refusals');
 r=await post({tok:tD,action:'resetPos',confirmPin:'9999'});
 ok(r.ok&&r.reset&&r.backup&&r.backup['POS Kasir']===1&&r.backup['POS Stok']===1,'right PIN: reset answers with the backup counts');
 ok((await rows('POS Kasir')).length===0&&(await rows('POS Stok')).length===0,'POS tabs are emptied');
 ok((await rows('Cadangan POS Kasir')).length===1&&(await rows('Cadangan POS Stok')).length===1,'the old rows are in the "Cadangan POS ..." tabs');
 // a second reset replaces the backup (only the last copy is kept)
 r=await post({tok:tD,action:'resetPos',confirmPin:'9999'});ok(r.ok&&(await rows('Cadangan POS Kasir')).length===0,'a second reset replaces the backup');
 // ---- dashboard UI ----
 const br=await chromium.launch(),errs=[];
 for(const [w,h] of [[1280,900],[390,844]]){
  const tag=w+'px: ';
  const ctx=await br.newContext({viewport:{width:w,height:h}}),D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});
  await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await D.waitForFunction(()=>S.cfg.pulled===1&&S.cfg.tok,null,{timeout:15000});
  await D.evaluate(()=>{tab='set';sv='dev';render()});await D.waitForSelector('.pdrow',{timeout:10000});
  const g=await D.locator('.pdbt').allTextContents();
  ok(g.includes('Dashboard')&&g.includes('POS'),tag+'Dashboard and POS are separate boxes');
  ok(await D.locator('.pdme').count()===1,tag+'this device is tagged');
  // rename this dashboard's own entry
  await D.locator('.pdpen').first().click();await D.fill('#pdnm','iPhone 15');await D.press('#pdnm','Enter');
  await D.waitForFunction(()=>[...document.querySelectorAll('.pdrow b')].some(b=>/iPhone 15/.test(b.textContent)),null,{timeout:8000});
  ok(true,tag+'rename shows the new name');
  // revoke the other POS device with two taps
  const n0=await D.locator('.pdrow').count();
  await D.locator('.pdx:has-text("Revoke")').first().click();await D.locator('.pdx.arm').click();
  await D.waitForFunction(n=>document.querySelectorAll('.pdrow').length<n,n0,{timeout:8000});
  ok(true,tag+'revoke (two taps) removes the device');
  // Start fresh: modal with PIN
  await D.click('.pdb');ok(await D.locator('#pdm .pdmc').isVisible(),tag+'confirm is a centred pop up');
  ok(await D.locator('#pdgo').isDisabled(),tag+'erase button off until a PIN is typed');
  await D.fill('#pdw','0000');await D.click('#pdgo');await D.waitForSelector('#pdm .neg:has-text("Wrong PIN")');
  ok(true,tag+'wrong PIN: refused on screen');
  await D.click('#pdm >> text=Cancel');ok(await D.locator('#pdm').count()===0,tag+'Cancel closes the pop up');
  await post({tok:tA,action:'upsert',rows:{'POS Kasir':[{id:'R2'+w,tanggal:'2026-12-02',jam:'10:00',toko:'Toko A',shiftId:'SH2',metode:'Tunai',total:1000,status:'OK',items:'[]'}]}}).catch(()=>{});
  await D.click('.pdb');await D.fill('#pdw','9999');await D.click('#pdgo');
  await D.waitForSelector('.pdok',{timeout:15000});
  ok(/Done/.test(await D.locator('.pdok').textContent())&&await D.locator('#pdm').count()===0,tag+'right PIN: done, pop up closed');
  ok((await rows('POS Kasir')).length===0,tag+'POS tabs empty after Start fresh');
  await ctx.close();
 }
 {// old Code.gs (version below 29): no device calls, a clear notice instead
  const ctx=await br.newContext({viewport:{width:1100,height:800}}),D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{S.cfg.url='http://localhost:8765/exec';S.cfg.codeOld=true;window.__calls=0;const f=window.jfetch;tab='set';sv='dev';render()});
  ok(/Update Code\.gs/.test(await D.locator('#devCard').textContent())&&await D.locator('.pdb').count()===0,'old Code.gs: notice, no Start fresh button');
  await ctx.close();}
 await br.close();
 ok(!errs.length,'no page errors '+errs.slice(0,2));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.log('ERR',e);process.exit(1)});
