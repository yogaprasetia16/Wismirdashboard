// POS: shift left open is closed by the tablet itself after 23:00 (owner 2026-12-27), recorded at 23:00, no extra screen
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
 await D.evaluate(()=>{S.products.push({id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active'},{id:'pb',nama:'Tunik Beta',sku:'BB02',min:3,aktif:'Active'});
  S.stores.push({id:'s1',name:'Toko A',type:'Physical store'});S.staff.push({id:'k1',name:'Rina',status:'Active'});save()});
 await until(async()=>{const o=await dump();return o.Store&&o.Store.v.length===2&&o.Stok&&o.Stok.v.length===3},10000,'master');
 await fetch(URL_,{method:'POST',body:JSON.stringify({pin:'9999',action:'upsert',rows:{'POS Stok':[
  {id:'m1',tanggal:'2026-11-01',jam:'09:00',produk:'Gamis Alpha',dari:'Supplier',ke:'Toko A',qty:10,oleh:'Toko A',catatan:'',status:'ok',jenis:'',ref:'',pid:'pa',t:String(Date.now())},
  {id:'m2',tanggal:'2026-11-01',jam:'09:00',produk:'Tunik Beta',dari:'Supplier',ke:'Toko A',qty:10,oleh:'Toko A',catatan:'',status:'ok',jenis:'',ref:'',pid:'pb',t:String(Date.now()+1)}]}})});
 const A=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
 await A.goto(B+'/pos.html');await nav(A,'owner');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
 await A.fill('#gsu',URL_);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
 await until(()=>A.evaluate(()=>window.__wismir.S.products.length===2&&window.__wismir.S.moves.length===2),10000,'tablet');
 await A.click('[data-a=ownerOff]').catch(()=>{});
 await nav(A,'home');await A.click('[data-a=tgStaff]');await A.fill('#cashStart','0');await A.click('[data-a=openShift]');await A.waitForTimeout(200);
 await until(async()=>rows(await dump(),'POS Absen').length>=1,10000,'attendance at open');ok(true,'who is present is on the Sheet as soon as the shift opens (before closing)');
 const sell=async(pid,price,qty)=>{await A.click('#grid .pc[data-id="'+pid+'"]');await A.fill('#pp',price);await A.fill('#pq',qty);await A.click('[data-a=addLine]');await A.click('[data-a=pay]');await A.click('[data-a=setMethod][data-m=Transfer]');await A.click('#sheet [data-a=x]');await A.waitForTimeout(100)};
  await sell('pa','100000','2');
 ok(await A.evaluate(()=>!!window.__wismir.S.shift),'shift is open before the cut-off');
 await A.evaluate(()=>__wismir.autoClose());
 ok(await A.evaluate(()=>!!window.__wismir.S.shift),'not closed while it is before 23:00');
 // pretend the shift was opened yesterday evening: its cut-off (23:00) has passed
 const cut=await A.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-1);d.setHours(18,0,0,0);window.__wismir.S.shift.openedAt=d.getTime();d.setHours(23,0,0,0);return d.getTime()});
 await A.evaluate(()=>__wismir.autoClose());
 const r=await A.evaluate(()=>{const S=window.__wismir.S;return{open:!!S.shift,n:S.shifts.length,at:S.shifts[0]&&S.shifts[0].closedAt,total:S.shifts[0]&&S.shifts[0].total}});
 ok(!r.open&&r.n===1,'shift closed by itself');
 ok(r.at===cut,'closing time recorded as 23:00');
 ok(r.total===200000,'shift total kept (200.000) '+JSON.stringify(r));
 await until(async()=>rows(await dump(),'POS Shift').length===1,10000,'shift on Sheet');
 const o=await dump();
 ok(+rows(o,'POS Shift')[0].totalPenjualan===200000,'shift summary reached the Sheet');
 ok(rows(o,'POS Stok').filter(x=>x.ke==='Sale').length===1,'no double sale stock row');
 await A.evaluate(()=>__wismir.autoClose());
 ok(await A.evaluate(()=>window.__wismir.S.shifts.length)===1,'no second close');
 ok(await A.evaluate(()=>/Buka shift/.test(document.body.innerText)),'Buka shift page shown');
 ok(!errs.length,'no page errors '+errs.join('|'));
 await br.close();console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
