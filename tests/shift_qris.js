// POS (owner 2026-11-13): a sale is saved on the tablet first, then its receipt and its stock moves are sent to the Sheet
// in the background right away (no waiting for shift close), as one row per product per shift that is updated after every sale
// (so the Sheet does not grow per receipt). Cancelling a receipt also goes out at once. Closing the shift
// sends the shift summary and attendance and does not take the stock off a second time. Sample data is made up.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const dump=async()=>(await (await fetch(B+'/dump')).json()).o;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const nav=async(pg,t)=>{await pg.click(t==='home'?'#menuBtn':t==='owner'?'#ownBtn':'#menu [data-t='+t+']');await pg.waitForTimeout(200)};
const rows=(o,tab)=>{const t=o[tab];if(!t||!t.v.length)return[];const h=t.v[0];return t.v.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
(async()=>{
 const br=await chromium.launch();const errs=[];
 const D=await (await br.newContext({viewport:{width:1280,height:850}})).newPage();D.on('pageerror',e=>errs.push('dash: '+e.message));
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
 await D.evaluate(()=>{S.products.push({id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active'});S.stores.push({id:'s1',name:'Toko A',type:'Physical store'});S.staff.push({id:'k1',name:'Rina',status:'Active'});save()});
 await until(async()=>{const o=await dump();return o.Stok&&o.Stok.v.length===2},10000,'master');
 const A=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
 await A.goto(B+'/pos.html');await nav(A,'owner');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
 await A.fill('#gsu',URL_);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
 await until(()=>A.evaluate(()=>window.__wismir.S.products.length===1),10000,'tablet');
 const setQ=async want=>{await A.evaluate(w=>{const W=window.__wismir;W.S.cfg.pm=w?['Tunai','Transfer','EDC','QRIS']:['Tunai','Transfer','EDC']},want)};
 const sell=async(m,price)=>{await nav(A,'pos');await A.click('#grid .pc[data-id="pa"]');await A.fill('#pp',price);await A.fill('#pq','1');await A.click('[data-a=addLine]');await A.click('[data-a=pay]');await A.click('[data-a=setMethod][data-m='+m+']');await A.waitForTimeout(300);await A.click('#sheet [data-a=x]').catch(()=>{});await A.waitForTimeout(200)};
 const shift=async(qris,n)=>{await setQ(qris);await nav(A,'home');await A.click('[data-a=tgStaff]');await A.fill('#cashStart','0');await A.click('[data-a=openShift]');await A.waitForTimeout(200);
  if(qris)await sell('QRIS','150000');await sell('Transfer','100000');
  await nav(A,'home');await A.click('[data-a=closeSheet]');await A.waitForTimeout(200);
  const txt=await A.textContent('#sheet');await A.click('[data-a=doClose]');
  await until(async()=>rows(await dump(),'POS Shift').length===n,10000,'close '+n);return txt};
 // 1) QRIS active on this tablet
 const c1=await shift(true,1);
 ok(/QRIS\s*Rp\s?150\.000/.test(c1.replace(/\s+/g,' ')),'close sheet of a QRIS store shows QRIS Rp 150.000');
 let r=rows(await dump(),'POS Shift')[0];
 ok(+r.qris===150000&&+r.transfer===100000&&+r.totalPenjualan===250000,'POS Shift row: qris 150.000, transfer 100.000, total 250.000');
 ok(String(r.metode).split(',').includes('QRIS'),'POS Shift row: metode lists QRIS ('+r.metode+')');
 const id1=r.id;
 // 2) QRIS turned off on this tablet
 const c2=await shift(false,2);
 ok(!c2.includes('QRIS'),'close sheet of a store without QRIS has no QRIS line');
 const r2=rows(await dump(),'POS Shift').find(x=>x.id!==id1);
 ok(!String(r2.metode).includes('QRIS')&&!+r2.qris,'second shift row: metode without QRIS ('+r2.metode+'), qris 0');
 // POS shift detail (owner mode)
 const posDet=async id=>A.evaluate(id=>{window.__wismir.shift(id);const t=document.querySelector('#sheet').textContent;return t},id);
 const p1=await posDet(id1).catch(e=>'ERR '+e.message),p2=await posDet(r2.id).catch(e=>'ERR '+e.message);
 ok(p1.includes('QRIS')&&!p2.includes('QRIS'),'POS shift detail: QRIS only on the shift of the QRIS-on tablet');
 // dashboard
 await D.evaluate(()=>pullSheets());await until(()=>D.evaluate(()=>P('shift').length===2),10000,'dash shifts');
 const d=async id=>D.evaluate(id=>{posShift(id);const t=document.querySelector('#sheet').textContent;close();return t},id);
 const d1=await d(id1),d2=await d(r2.id);
 ok(d1.includes('QRIS')&&d1.includes('150.000'),'dashboard shift sheet: QRIS Rp 150.000 for the QRIS store');
 ok(!d2.includes('QRIS')&&d2.includes('Transfer')&&d2.includes('Cash'),'dashboard shift sheet: no QRIS when QRIS was not active (Cash, Transfer still shown)');
 const old=await D.evaluate(()=>[shiftPays({tunai:0,transfer:5,edc:0}).map(x=>x[0]).join(),shiftPays({tunai:0,transfer:0,edc:0,qris:7}).map(x=>x[0]).join(),shiftPays({metode:'Tunai,QRIS',tunai:1,qris:2,edc:0}).map(x=>x[0]).join()]);
 ok(old[0]==='Cash,Transfer,EDC'&&old[1]==='Cash,Transfer,EDC,QRIS'&&old[2]==='Cash,QRIS','rows from before Code.gs v23 (no metode): Cash/Transfer/EDC as before, QRIS only with an amount; with metode only active ones: '+old.join(' | '));
 ok(errs.length===0,'no page errors '+errs.join(';'));await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
