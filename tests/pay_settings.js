// Settings > Payment in the dashboard (owner 2026-12-23): payment types with details (bank accounts, EDC names, several QRIS codes,
// extra types), chosen per store, saved in the Sheet tab "Payment" and pulled by the cashier tablets (kept on the tablet).
// At the cashier: Transfer shows the store's accounts + "Sudah bayar", EDC asks for the machine when there are several, QRIS uses the
// store's own QRIS, an extra type is recorded and shows in the shift recap (POS Shift column "lain"). A store not set up keeps the old
// per-tablet settings. QRIS texts below are made up (valid check code), never a real one.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const dump=async()=>(await (await fetch(B+'/dump')).json()).o;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const rows=(o,tab)=>{const t=o[tab];if(!t||!t.v.length)return[];const h=t.v[0];return t.v.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
const crc=s=>{let c=0xFFFF;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=c&0x8000?((c<<1)^0x1021)&0xFFFF:(c<<1)&0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')};
const f=(t,v)=>t+String(v.length).padStart(2,'0')+v;
const mk=n=>{const b=f('00','01')+f('01','11')+f('26',f('00','ID.CO.EXAMPLE.WWW')+f('01','93600000000000000000')+f('02','0000000000')+f('03','UMI'))+f('52','5651')+f('53','360')+f('58','ID')+f('59',n)+f('60','JAKARTA')+f('61','10110')+'6304';return b+crc(b)};
const QA=mk('CONTOH TOKO A'),QB=mk('CONTOH TOKO B');
const nav=async(pg,t)=>{await pg.click(t==='home'?'#menuBtn':t==='owner'?'#ownBtn':'#menu [data-t='+t+']');await pg.waitForTimeout(200)};
(async()=>{
 const br=await chromium.launch();const errs=[];
 const D=await (await br.newContext({viewport:{width:1280,height:850}})).newPage();D.on('pageerror',e=>errs.push('dash: '+e.message));
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
 await D.evaluate(()=>{S.products.push({id:'pa',nama:'Gamis Alpha',sku:'AA01',min:3,aktif:'Active'});S.stores.push({id:'s1',name:'Toko A',type:'Physical store'},{id:'s2',name:'Toko B',type:'Physical store'});S.staff.push({id:'k1',name:'Rina',status:'Active'});save()});
 await until(async()=>{const o=await dump();return o.Store&&o.Store.v.length===3},10000,'master');
 ok(true,'dashboard connected, two stores in the Sheet');

 // ---- Settings > Payment ----
 await D.evaluate(()=>{tab='set';sv='pay';render()});
 let t=await D.textContent('#app');
 ok(/Cash/.test(t)&&/Transfer/.test(t)&&/EDC/.test(t)&&/QRIS/.test(t),'Payment tab shows Cash, Transfer, EDC and QRIS');
 ok(!(await D.$('#app select')),'no drop-downs in the Payment tab');
 await D.fill('#pb1','BCA');await D.fill('#pb2','1234567890');await D.fill('#pb3','WISMIR');await D.click('text=Add bank account');
 await D.fill('#pb1','Mandiri');await D.fill('#pb2','9876543210');await D.fill('#pb3','WISMIR');await D.click('text=Add bank account');
 await D.fill('#pe1','EDC BCA A');await D.click('text=Add EDC');await D.fill('#pe1','EDC BRI A');await D.click('text=Add EDC');
 await D.fill('#pty','Shopee');await D.click('button:has-text("Add"):right-of(#pty)');
 // QRIS: wrong text first, then the two good ones
 await D.evaluate(()=>{document.querySelector('details').open=true});await D.fill('#pqt','hello');await D.click('text=Check text');
 ok(/not a QRIS/.test(await D.textContent('#app')),'a text that is not QRIS is refused with a clear message');
 await D.evaluate(()=>{document.querySelector('details').open=true});
 await D.fill('#pqt',QA.slice(0,-1)+'0');await D.click('text=Check text');
 ok(/damaged|cut off/.test(await D.textContent('#app')),'a damaged QRIS text is refused');
 await D.evaluate(()=>{document.querySelector('details').open=true});await D.fill('#pqt',QA);await D.click('text=Check text');
 ok(/CONTOH TOKO A/.test(await D.textContent('#app')),'a good QRIS text shows its merchant name');
 await D.fill('#pqn','QRIS Toko A');await D.click('text=Save this QRIS');
 await D.evaluate(()=>{document.querySelector('details').open=true});await D.fill('#pqt',QB);await D.click('text=Check text');await D.fill('#pqn','QRIS Toko B');await D.click('text=Save this QRIS');
 ok(await D.evaluate(()=>payCfg().qris.length===2),'two QRIS codes saved (each store can have its own)');
 // image decoding through jsQR (Safari has no BarcodeDetector): render a QR from the POS' own generator page
 const qrOk=await D.evaluate(async txt=>{await new Promise((res,rej)=>{const s=document.createElement('script');s.src='jsqr.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)});return typeof window.jsQR==='function'},QA);
 ok(qrOk,'the QR reader file (jsqr.min.js) loads');
 // per store
 await D.evaluate(()=>{const p=payCfg();payTog('Toko A','QRIS');payTog('Toko A','Shopee');payPickQ('Toko A',p.qris[0].id);payTog('Toko B','EDC');payTog('Toko B','QRIS');payPickQ('Toko B',p.qris[1].id)});
 ok(await D.evaluate(()=>payOf('Toko B').m.join()==='Cash,Transfer,QRIS'),'Toko B: Cash, Transfer, QRIS (EDC switched off)');
 await until(async()=>{const o=await dump();return rows(o,'Payment').length===1},10000,'Payment tab in the Sheet');
 const row=rows(await dump(),'Payment')[0];const cfg=JSON.parse(row.data);
 ok(row.id==='cfg'&&cfg.banks.length===2&&cfg.edc.length===2&&cfg.qris.length===2&&cfg.custom.length===1,'the Sheet tab "Payment" holds the setup (2 accounts, 2 EDC, 2 QRIS, 1 extra type)');
 ok(cfg.stores['Toko A'].m.includes('Shopee')&&cfg.stores['Toko A'].q===cfg.qris[0].id,'Toko A has Shopee and its own QRIS');

 // receipt text (Settings › Receipt): one text for every store, stored in the same Payment row
 await D.click('button[aria-label=Receipt]');
 await D.evaluate(()=>{rcSet('','head','WISMIR Fashion');rcSet('','addr','Jl. Contoh 1\n  WA 0812 ');rcSet('','foot','Terima kasih\nSampai jumpa')});
 await until(async()=>{const c=JSON.parse(rows(await dump(),'Payment')[0].data);return c.receipt&&c.receipt.all&&c.receipt.all.foot},10000,'receipt text in the Sheet');
 ok(/WISMIR Fashion/.test(await D.textContent('.rcp')),'the receipt example shows the typed title');
 // ---- the tablet ----
 const A=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();A.on('pageerror',e=>errs.push('pos: '+e.message));
 await A.goto(B+'/pos.html');await nav(A,'owner');await A.fill('#gpin','1234');await A.click('[data-a=gateOk]');
 await A.fill('#gsu',URL_);await A.fill('#gsp','9999');await A.click('[data-a=gsSave]');
 await until(()=>A.evaluate(()=>window.__wismir.S.products.length===1&&!!window.__wismir.S.cfg.dpay),10000,'tablet pulled the setup');
 const S0=await A.evaluate(()=>{const c=window.__wismir.S.cfg;return {store:c.store,a:c.dpay['Toko A'],b:c.dpay['Toko B']}});
 ok(S0.store==='Toko A'&&S0.a.m.join()==='Tunai,Transfer,EDC,QRIS,Shopee'&&S0.a.banks.length===2&&S0.a.edc.length===2&&S0.a.qris.name==='QRIS Toko A','tablet keeps Toko A setup on the device (Cash = Tunai)');
 const rc=await A.evaluate(()=>{const c=window.__wismir.S.cfg;return {drc:c.drc,txt:window.__wismir.rcCfg?window.__wismir.rcCfg():null}});
 ok(rc.drc&&rc.drc.head==='WISMIR Fashion'&&rc.drc.addr==='Jl. Contoh 1\nWA 0812'&&rc.drc.foot==='Terima kasih\nSampai jumpa','tablet keeps the receipt text from the dashboard');
 await nav(A,'home');await A.click('[data-a=tgStaff]');await A.fill('#cashStart','0');await A.click('[data-a=openShift]');await A.waitForTimeout(300);
 const sale=async()=>{await A.evaluate(()=>{window.__wismir.S.cart=[]});await nav(A,'pos');await A.click('#grid .pc[data-id="pa"]');await A.fill('#pp','100000');await A.fill('#pq','1');await A.click('[data-a=addLine]');await A.click('[data-a=pay]');await A.waitForTimeout(300)};
 await sale();
 const ms=await A.$$eval('#mchips .mc',e=>e.map(x=>x.dataset.m));
 ok(ms.join()==='Tunai,Transfer,EDC,QRIS,Shopee','cashier at Toko A offers exactly the store\'s types: '+ms.join());
 await A.click('#mchips [data-m=Transfer]');await A.waitForTimeout(250);
 let st=await A.textContent('#sheet');
 ok(/1234567890/.test(st)&&/9876543210/.test(st)&&/Sudah bayar/.test(st),'Transfer shows both account numbers and "Sudah bayar"');
 ok(await A.evaluate(()=>window.__wismir.S.txs.length===0),'nothing is saved until "Sudah bayar" is tapped');
 await A.click('[data-a=trPaid]');await A.waitForTimeout(300);
 ok(await A.evaluate(()=>window.__wismir.S.txs.length===1&&window.__wismir.S.txs[0].method==='Transfer'),'"Sudah bayar" finishes the sale as Transfer');
 await A.click('#sheet [data-a=x]');await A.waitForTimeout(200);
 await sale();await A.click('#mchips [data-m=EDC]');await A.waitForTimeout(250);
 st=await A.textContent('#sheet');ok(/EDC BCA A/.test(st)&&/EDC BRI A/.test(st),'EDC asks which machine (two at this store)');
 await A.click('[data-a=edcPick][data-n="EDC BRI A"]');await A.waitForTimeout(300);
 ok(await A.evaluate(()=>{const t=window.__wismir.S.txs[1];return t.method==='EDC'&&t.pays[0].edc==='EDC BRI A'}),'the sale is EDC and remembers the machine name');
 await A.click('#sheet [data-a=x]');await A.waitForTimeout(200);
 await sale();await A.click('#mchips [data-m=QRIS]');await A.waitForTimeout(300);
 st=await A.textContent('#sheet');ok(/CONTOH TOKO A/.test(st)&&!/CONTOH TOKO B/.test(st),'QRIS shows the QR of Toko A (merchant CONTOH TOKO A)');
 await A.click('[data-a=qrisPaid]');await A.waitForTimeout(300);await A.click('#sheet [data-a=x]');await A.waitForTimeout(200);
 await sale();await A.click('#mchips [data-m=Shopee]');await A.waitForTimeout(300);
 ok(await A.evaluate(()=>{const t=window.__wismir.S.txs[3];return t&&t.method==='Shopee'&&t.total===100000}),'an extra type (Shopee) finishes the sale at once, method Shopee');
 await A.click('#sheet [data-a=x]');await A.waitForTimeout(200);
 // owner > data: no tablet checklist for a store managed from the dashboard
 await nav(A,'owner');await A.waitForTimeout(200);
 ok(!(await A.$('[data-a=pmTog]'))&&/dashboard/.test(await A.textContent('#app')),'Owner › Data no longer shows the payment checklist for a store set up in the dashboard');
 // close shift: recap shows the extra type, Sheet gets lain
 await nav(A,'home');await A.click('[data-a=closeSheet]');await A.waitForTimeout(200);
 const txt=await A.textContent('#sheet');ok(/Shopee/.test(txt),'shift recap lists Shopee');
 await A.click('[data-a=doClose]');
 await until(async()=>rows(await dump(),'POS Shift').length===1,10000,'shift closed');
 const sh=rows(await dump(),'POS Shift')[0];
 ok(JSON.parse(sh.lain).Shopee===100000&&+sh.transfer===100000&&+sh.edc===100000&&+sh.qris===100000,'POS Shift row: transfer, edc, qris and lain {"Shopee":100000}');
 ok(+sh.totalPenjualan===400000,'total sales still 400000 (the extra type is not lost)');
 // dashboard recap of that shift
 await D.evaluate(()=>pullSheets());await until(()=>D.evaluate(()=>P('shift').length===1),10000,'dash shift');
 const sp=await D.evaluate(()=>shiftPays(P('shift')[0]).map(x=>x.join(':')).join());
 ok(/Shopee:100000/.test(sp),'dashboard shift recap shows Shopee 100000: '+sp);
 // Toko B on the tablet
 await A.evaluate(()=>{window.__wismir.S.cfg.store='Toko B'});
 ok(await A.evaluate(()=>window.__wismir.S.cfg.dpay['Toko B'].m.join()==='Tunai,Transfer,QRIS'),'Toko B setup: Tunai, Transfer, QRIS');
 // a server without v32 (no Payment in the answer) keeps what the tablet has
 await A.route('**/exec**',async r=>{const u=r.request().url();if(/pos=1/.test(u)){const resp=await r.fetch();const j=await resp.json();delete j.data.Payment;await r.fulfill({response:resp,body:JSON.stringify(j)})}else r.continue()});
 await A.evaluate(()=>window.__wismir.pull());await A.waitForTimeout(800);
 ok(await A.evaluate(()=>!!window.__wismir.S.cfg.dpay&&!!window.__wismir.S.cfg.dpay['Toko A']),'an old Code.gs (no Payment) does not erase the tablet\'s setup');
 // reading a QR from a photo: make a QR picture of a made-up QRIS on the tablet page, give it to the dashboard as an uploaded photo
 const png=await A.evaluate(async txt=>{const q=qrcode(0,'M');q.addData(txt);q.make();const n=q.getModuleCount(),k=6,m=24,c=document.createElement('canvas');c.width=c.height=n*k+2*m;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(q.isDark(r,col))x.fillRect(m+col*k,m+r*k,k,k);return c.toDataURL('image/png')},mk('FOTO TOKO'));
 await D.evaluate(()=>{PAYUI.found=null;PAYUI.err='';render()});
 const got=await D.evaluate(async u=>{const b=await (await fetch(u)).blob();await payFile(new File([b],'q.png',{type:'image/png'}));return PAYUI.found&&PAYUI.found.name},png);
 ok(got==='FOTO TOKO','a QRIS photo is read by the dashboard (merchant FOTO TOKO), also without BarcodeDetector: '+got);
 ok(errs.length===0,'no script errors '+errs.join(' | '));
 await br.close();console.log(fail?'FAILED: '+fail:'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
