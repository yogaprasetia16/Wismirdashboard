// Owner 2026-12-21: the tablet drops history older than RIWAYAT_BULAN (3) months, only what is surely on the Sheet; stock stays the same.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const dump=async()=>(await (await fetch(B+'/dump')).json()).o;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=15000,l=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+l)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const br=await chromium.launch();const errs=[];
 const D=await (await br.newContext({viewport:{width:1280,height:850}})).newPage();D.on('pageerror',e=>errs.push('dash: '+e.message));
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
 await D.evaluate(()=>{S.products.push({id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active'});S.stores.push({id:'s1',name:'Toko A',type:'Physical store'});save()});
 await until(async()=>{const o=await dump();return o.Stok&&o.Stok.v.length===2},10000,'master');
 const A=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
 await A.goto(B+'/pos.html');await A.click('#ownBtn');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
 await A.fill('#gsu',URL_);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
 await until(()=>A.evaluate(()=>window.__wismir.S.products.length===1&&window.__wismir.S.lastSync>0),10000,'tablet');
 const r=await A.evaluate(()=>{const S=window.__wismir.S,d=m=>Date.now()-m*31*864e5;
  const mk=(id,m,from,to,qty)=>({id,t:d(m),pid:'pa',from,to,qty,by:'x',note:'',status:'ok',kind:'manual'});
  S.moves.push(mk('o1',6,'Supplier','Toko A',10),mk('o2',5,'Toko A','Sale',3),mk('o3',0,'Supplier','Toko A',4),mk('o4',7,'Supplier','Toko A',5));
  S.txs.push({id:'r-old',shiftId:'sh-old',store:'Toko A',t:d(6),total:1,items:[]},{id:'r-new',shiftId:'sh-new',store:'Toko A',t:d(0),total:1,items:[]});
  S.shifts.push({id:'sh-old',store:'Toko A',openedAt:d(6),closedAt:d(6)},{id:'sh-new',store:'Toko A',openedAt:d(0),closedAt:d(0)});
  S.outbox.push({s:'POS Stok',id:'o4',r:{}}); // not sent yet: must stay
  const before=window.__wismir.stock('Toko A').pa;window.__wismir.prune();
  return {before,after:window.__wismir.stock('Toko A').pa,ids:S.moves.map(m=>m.id).sort().join(),tx:S.txs.map(t=>t.id).join(),sh:S.shifts.map(t=>t.id).join(),cut:S.cut}});
 ok(r.before===16&&r.after===16,'stock is the same before/after: '+r.before+' → '+r.after);
 ok(r.ids==='o3,o4','old synced moves dropped, recent and unsent kept: '+r.ids);
 ok(r.tx==='r-new'&&r.sh==='sh-new','old receipts and shifts dropped, recent kept: '+r.tx+' / '+r.sh);
 await A.evaluate(()=>{window.__wismir.S.outbox=[];window.__wismir.S.since=0});await A.evaluate(()=>window.__wismir.pull());
 ok(await A.evaluate(()=>window.__wismir.stock('Toko A').pa)===16,'a full pull does not bring old rows back or change stock');
 ok(errs.length===0,'no page errors '+errs.join(';'));await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
