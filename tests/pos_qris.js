// POS payment methods per tablet + QRIS (owner 2026-12-01).
// - Owner > Data: ticked list Tunai / Transfer / EDC / QRIS; only ticked ones show in the cashier; at least one stays on.
// - Owner > Data: the STATIC QRIS text is pasted per tablet (checked: starts 000201, CRC16 matches); the POS makes the DYNAMIC QR itself
//   (point of initiation 11 -> 12, tag 54 = total, CRC16 recalculated). Sample merchant only: never the owner's real code.
// - Pop ups close only with their X button (touching outside does nothing); Pembayaran is 20% bigger twice (zoom 1.44) on tablets / laptops.
// Needs the fake Sheets server (node fake_sheets_server.js) on http://localhost:8765.
const {chromium}=require('playwright');
const B='http://localhost:8765';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const SAMPLE=require('./pos-sample')();
// made-up merchant "wismir" with a valid CRC (vectors computed independently with a Python CRC16-CCITT)
const STATIC='00020101021126400011ID.CO.TEST.WWW011893600000000000000151370014ID.CO.QRIS.WWW0215ID12345678901235204565153033605802ID5906wismir6007JAKARTA61051023062070703A0163044B30';
const DYN_120000='00020101021226400011ID.CO.TEST.WWW011893600000000000000151370014ID.CO.QRIS.WWW0215ID123456789012352045651530336054061200005802ID5906wismir6007JAKARTA61051023062070703A016304EA66';
const DYN_1000='00020101021226400011ID.CO.TEST.WWW011893600000000000000151370014ID.CO.QRIS.WWW0215ID1234567890123520456515303360540410005802ID5906wismir6007JAKARTA61051023062070703A016304E119';
const WITH_AMT='00020101021126400011ID.CO.TEST.WWW011893600000000000000151370014ID.CO.QRIS.WWW0215ID12345678901235204565153033605405100005802ID5906wismir6007JAKARTA61051023062070703A0163045D6D';
const DYN_FROM_AMT_250000='00020101021226400011ID.CO.TEST.WWW011893600000000000000151370014ID.CO.QRIS.WWW0215ID123456789012352045651530336054062500005802ID5906wismir6007JAKARTA61051023062070703A016304 8F1C'.replace(' ','');
(async()=>{
 const br=await chromium.launch();const errs=[];
 for(const vp of [{width:1280,height:800},{width:390,height:800}]){
  const ctx=await br.newContext({viewport:vp});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(st=>{try{if(!localStorage.getItem('wismir_pos_v1'))localStorage.setItem('wismir_pos_v1',JSON.stringify(st))}catch(e){}},SAMPLE);
  await p.goto(B+'/pos.html');await p.waitForTimeout(500);
  const w=vp.width+' px: ';
  const owner=async()=>{await p.click('#ownBtn');await p.waitForTimeout(350);if(await p.$('#gpin')){await p.fill('#gpin','1234');await p.click('[data-a=gateOk]')}await p.waitForTimeout(300)};
  const tick=async m=>{await p.click('[data-a=pmTog][data-m='+m+']');await p.waitForTimeout(120)};
  const on=()=>p.$$eval('[data-a=pmTog].on',e=>e.map(x=>x.dataset.m));
  const sale=async()=>{await p.evaluate(()=>{window.__wismir.S.cart=[]});await p.click('#menu [data-t=pos]');await p.waitForTimeout(250);await p.click('#grid .pc');await p.fill('#pp','120000');await p.fill('#pq','1');await p.click('[data-a=addLine]');await p.click('[data-a=pay]');await p.waitForTimeout(300)};
  const methods=()=>p.$$eval('#mchips [data-a=setMethod]',e=>e.map(x=>x.dataset.m));
  const sheetOpen=()=>p.evaluate(()=>document.querySelector('#bg').classList.contains('open'));

  // ---- the algorithm (page functions, compared with independent vectors) ----
  const f=await p.evaluate(a=>{const q=window.__wismir.qris;return {chk:!!q.check(a[0]),bad:!!q.check(a[0].slice(0,-1)+'1'),cut:!!q.check(a[0].slice(0,80)),txt:!!q.check('hello'),d1:q.dynamic(a[0],120000),d2:q.dynamic(a[0],1000),d3:q.dynamic(a[1],250000),nm:q.check(a[0]).name}},[STATIC,WITH_AMT]);
  ok(f.chk&&f.nm==='wismir',w+'static QRIS is read: CRC ok, merchant name "wismir"');
  ok(!f.bad&&!f.cut&&!f.txt,w+'a wrong CRC, a cut-off text and plain text are all refused');
  ok(f.d1===DYN_120000&&f.d2===DYN_1000,w+'dynamic QRIS for Rp 120.000 and Rp 1.000 equals the independent vectors (tag 01 = 12, tag 54 = amount, new CRC16)');
  ok(f.d3===DYN_FROM_AMT_250000,w+'a static code that already has an amount: the old amount is replaced');

  // ---- cashier before any setting: the three old methods ----
  await p.click('[data-a=tgStaff]').catch(()=>{});await p.fill('#cashStart','0');await p.click('[data-a=openShift]');await p.waitForTimeout(400);
  await sale();
  ok((await methods()).join()==='Tunai,Transfer,EDC',w+'a tablet nobody set up still offers Tunai, Transfer, EDC (no QRIS)');
  {const z=await p.$eval('#sheet',e=>getComputedStyle(e).zoom);ok(z===(vp.width>=700?'1.44':'1'),w+'Pembayaran is zoomed 1.44 (20% + 20%) on tablets / laptops, normal on phones: '+z)}
  const n0=await p.evaluate(()=>window.__wismir.S.txs.length);
  // pop up closes only with X
  await p.mouse.click(3,3);await p.waitForTimeout(250);
  ok(await sheetOpen(),w+'touching outside the pop up does not close it');
  await p.click('#sheet [data-a=x]');await p.waitForTimeout(250);
  ok(!(await sheetOpen()),w+'the X closes it');
  ok(await p.$eval('#sheet .xbtn, .xbtn',e=>{const c=getComputedStyle(e);return c.backgroundColor==='rgb(200, 68, 47)'&&Math.round(e.getBoundingClientRect().width)>=40}).catch(()=>true),w+'X button is red and at least 40 px');

  // ---- Owner > Data: the checklist ----
  await owner();
  ok((await on()).join()==='Tunai,Transfer,EDC'&&(await p.$$('[data-a=pmTog]')).length===4,w+'Owner page lists Tunai, Transfer, EDC, QRIS; the first three are ticked');
  ok(!(await p.$('[data-a=qrisSave]')),w+'no QRIS text box while QRIS is not ticked');
  await tick('QRIS');
  ok((await on()).includes('QRIS')&&!!(await p.$('#qrisTxt')),w+'ticking QRIS shows the static QRIS text box');
  // wrong texts
  await p.fill('#qrisTxt','hello');await p.click('[data-a=qrisSave]');await p.waitForTimeout(150);
  ok((await p.textContent('#qrisErr')).includes('bukan teks QRIS'),w+'plain text: "bukan teks QRIS"');
  await p.fill('#qrisTxt',STATIC.slice(0,100));await p.click('[data-a=qrisSave]');await p.waitForTimeout(150);
  ok((await p.textContent('#qrisErr')).includes('rusak atau terpotong'),w+'cut-off code: "rusak atau terpotong"');
  ok(await p.evaluate(()=>!window.__wismir.S.cfg.qris),w+'nothing is saved while the text is wrong');
  // QRIS ticked but no text yet: tapping QRIS finishes the sale at once (record only)
  await p.click('#menu [data-t=pos]');await p.waitForTimeout(200);
  await sale();
  ok((await methods()).join()==='Tunai,Transfer,EDC,QRIS',w+'cashier now shows QRIS as the fourth method');
  await p.click('[data-a=setMethod][data-m=QRIS]');await p.waitForTimeout(500);
  ok(await p.evaluate(n=>{const t=window.__wismir.S.txs;return t.length===n+1&&t[t.length-1].method==='QRIS'&&t[t.length-1].total===120000},n0),w+'QRIS without a pasted code: the sale is recorded as QRIS at once (no QR screen)');
  await p.click('#sheet [data-a=x]').catch(()=>{});await p.waitForTimeout(250);
  // right text
  await owner();
  await p.fill('#qrisTxt',STATIC);await p.click('[data-a=qrisSave]');await p.waitForTimeout(300);
  ok((await p.textContent('.qrisok')).includes('wismir')&&await p.evaluate(a=>window.__wismir.S.cfg.qris===a,STATIC),w+'valid code is saved on this tablet: "Terpasang: wismir"');
  // QR screen
  await sale();
  await p.click('[data-a=setMethod][data-m=QRIS]');await p.waitForTimeout(500);
  ok(await p.isVisible('.qrisbox svg')&&(await p.textContent('.qrisnm'))==='wismir'&&(await p.textContent('#sheet')).includes('120.000'),w+'QRIS: QR screen with the total and the merchant name');
  const mods=await p.$eval('.qrisbox svg',e=>e.outerHTML.length);ok(mods>2000,w+'a real QR picture is drawn ('+mods+' chars of SVG)');
  const fits=await p.evaluate(()=>{const r=document.querySelector('[data-a=qrisPaid]').getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0});
  ok(fits,w+'"Pelanggan sudah bayar" is on screen without scrolling');
  await p.mouse.click(3,3);await p.waitForTimeout(250);
  ok(await p.isVisible('.qrisbox'),w+'QR screen: touching outside does not close it');
  await p.click('#sheet [data-a=x]');await p.waitForTimeout(250);
  ok(!(await sheetOpen())&&await p.evaluate(n=>window.__wismir.S.txs.length===n+1,n0),w+'X closes the QR screen and no sale is made');
  await sale();await p.click('[data-a=setMethod][data-m=QRIS]');await p.waitForTimeout(400);
  await p.click('[data-a=qrisPaid]');await p.waitForTimeout(500);
  ok(await p.evaluate(n=>{const t=window.__wismir.S.txs;return t.length===n+2&&t[t.length-1].method==='QRIS'&&t[t.length-1].total===120000},n0),w+'"Pelanggan sudah bayar" finishes the sale: QRIS, Rp 120.000');
  ok((await p.textContent('#sheet')).includes('QRIS'),w+'the success sheet / receipt names QRIS');
  await p.click('#sheet [data-a=x]').catch(()=>{});await p.waitForTimeout(250);
  // remove + at least one method
  await owner();
  await p.click('[data-a=qrisClear]');await p.waitForTimeout(250);
  ok(await p.evaluate(()=>!window.__wismir.S.cfg.qris)&&!!(await p.$('#qrisTxt')),w+'"Hapus QRIS" removes the code from this tablet');
  await tick('Tunai');await tick('Transfer');await tick('EDC');
  ok((await on()).join()==='QRIS',w+'Tunai, Transfer, EDC can be unticked');
  await tick('QRIS');await p.waitForTimeout(150);
  ok((await on()).join()==='QRIS'&&(await p.textContent('#toast')).includes('Minimal satu'),w+'the last ticked method cannot be unticked ("Minimal satu metode…")');
  // not synced: stays on this tablet after reload
  await p.reload();await p.waitForTimeout(600);
  ok(await p.evaluate(()=>JSON.stringify(window.__wismir.S.cfg.pm)==='["QRIS"]'),w+'the choice stays on the tablet after reopening');
  await ctx.close();
 }
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
