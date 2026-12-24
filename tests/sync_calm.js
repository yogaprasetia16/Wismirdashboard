// Owner 2026-12-24: after a sync the page must stay still. (1) the slide-up of the tab switch is not replayed by later redraws,
// (2) a load that brings nothing new does not redraw the page (same DOM nodes), a load with a change does. Needs the fake server.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,l=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(200)}throw new Error('timeout '+l)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(URL_,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
(async()=>{
 await post({data:{Stok:[{id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active',cogs:100000}],Store:[{id:'s1',name:'Toko A',type:'Physical store'}],Keuangan:[{id:'e1',tanggal:'2026-12-01',jenis:'Expense',kategori:'Ads',jumlah:50000,catatan:'x'}]}});
 const br=await chromium.launch(),errs=[];
 const D=await (await br.newContext({viewport:{width:1280,height:850}})).newPage();D.on('pageerror',e=>errs.push(e.message));
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'first load');await sleep(500);
 // (1) tab switch: animation class is there, then gone
 await D.click('#top button[data-t=home]');
 ok(await D.evaluate(()=>$('#app').classList.contains('sw')),'tab switch plays the slide-up');
 await sleep(700);
 ok(await D.evaluate(()=>!$('#app').classList.contains('sw')),'slide-up class is removed afterwards, so a later redraw does not replay it');
 // (2) nothing new: same nodes
 await D.evaluate(()=>{window.__mark=$('#app').firstElementChild;window.__mark.dataset.keep='1'});
 let st=await D.evaluate(()=>S.cfg.stokAt);
 await D.evaluate(()=>pullSheets());await sleep(1500);
 ok(await D.evaluate(()=>!!$('#app').firstElementChild&&$('#app').firstElementChild===window.__mark),'a load without changes does not redraw the page');
 ok(await D.evaluate(()=>/Data loaded/.test(status)),'status still says data loaded');
 // (3) a change from the Sheet: the page is redrawn
 await post({data:{Keuangan:[{id:'e1',tanggal:'2026-12-01',jenis:'Expense',kategori:'Ads',jumlah:50000,catatan:'x'},{id:'e2',tanggal:'2026-12-02',jenis:'Expense',kategori:'Rent',jumlah:70000,catatan:'y'}]}});
 await D.evaluate(()=>{S.cfg.rid=S.cfg.rid||''});await D.evaluate(()=>pullSheets());
 await until(()=>D.evaluate(()=>S.tx.some(t=>t.id==='e2')),8000,'new row loaded');await sleep(300);
 ok(await D.evaluate(()=>$('#app').firstElementChild!==window.__mark),'a load with new data redraws the page');
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
