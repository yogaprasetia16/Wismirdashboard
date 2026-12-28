// POS: two windows on one tablet must not overwrite each other, and a receipt this tablet lost is taken back from the Sheet (owner 2026-12-28)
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

 const ctx=A.context();const W=await ctx.newPage();W.on('pageerror',e=>errs.push('W: '+e.message));
 await W.goto(B+'/pos.html');await W.waitForTimeout(1500);
 const txs=async p=>p.evaluate(()=>window.__wismir.S.txs.map(t=>t.total).sort((a,b)=>a-b));
 const sellW=async(pid,price,qty)=>{await W.bringToFront();await W.click('#menu [data-t=pos]');await W.waitForTimeout(300);await W.click('#grid .pc[data-id="'+pid+'"]');await W.fill('#pp',price);await W.fill('#pq',qty);await W.click('[data-a=addLine]');await W.click('[data-a=pay]');await W.click('[data-a=setMethod][data-m=Transfer]');await W.click('#sheet [data-a=x]');await W.waitForTimeout(300)};
 // 1) two windows on one tablet: nothing is lost
 await A.bringToFront();await sell('pa','200000','1');
 await until(async()=>rows(await dump(),'POS Kasir').length===1,10000,'r1 on sheet');
 await W.waitForTimeout(500);
 await sellW('pb','100000','1');
 await until(async()=>rows(await dump(),'POS Kasir').length===2,10000,'r2 on sheet');
 await A.bringToFront();await A.waitForTimeout(500);
 ok(JSON.stringify(await txs(A))==='[100000,200000]','window A has both receipts '+JSON.stringify(await txs(A)));
 ok(JSON.stringify(await txs(W))==='[100000,200000]','window W has both receipts');
 const st=await W.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/pos/.test(k)&&k.indexOf('cat')<0))).txs.length);
 ok(st===2,'tablet storage keeps both receipts ('+st+')');
 await W.close();
 // 2) a receipt lost on the tablet is taken back from the Sheet (running shift)
 const lost=await A.evaluate(()=>{const S=window.__wismir.S;const i=S.txs.findIndex(t=>t.total===200000);const id=S.txs[i].id;S.txs.splice(i,1);S.since=Date.now()-1000;__wismir.healNow();return id});
 await A.evaluate(()=>window.__wismir.pull());
 await until(()=>A.evaluate(()=>window.__wismir.S.txs.length===2),10000,'receipt back');
 ok(true,'lost receipt '+lost+' is back after a sync');
 await until(async()=>{const r=rows(await dump(),'POS Stok').filter(x=>x.ke==='Sale'&&x.produk==='Gamis Alpha')[0];return r&&+r.qty===1},10000,'stock row');
 ok(true,'sale stock row counts it again');
 // 3) a receipt cancelled on the tablet whose cancellation is not sent yet does not come back
 const t2=await A.evaluate(()=>{const S=window.__wismir.S;const t=S.txs.find(t=>t.total===100000);return t.id});
 await A.evaluate(id=>{const S=window.__wismir.S;const t=S.txs.find(x=>x.id===id);t.void=true;S.outbox.push({s:'POS Kasir',id:id,r:{id:id,status:'VOID'}});S.since=Date.now()-1000;__wismir.healNow();},t2);
 await A.evaluate(()=>window.__wismir.pull());await A.waitForTimeout(800);
 ok(await A.evaluate(id=>window.__wismir.S.txs.find(x=>x.id===id).void===true,t2),'a cancelled receipt stays cancelled');
 ok(await A.evaluate(()=>window.__wismir.S.txs.length)===2,'no duplicate receipt');
 ok(!errs.length,'no page errors '+errs.join('|'));
 await br.close();console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
