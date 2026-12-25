// POS › Request › Kirim foto (owner 2026-12-25, Code.gs v33): a photo is shrunk on the tablet, stored in Drive by Code.gs (fotoUp), the Sheet tab
// 'POS Foto' keeps only the note; every other store sees it (marked Baru), loads the picture (fotoGet), anyone can delete it, and fotoBersih
// removes yesterday's photos from Drive and the tab. Also: an old Code.gs (< 33) gets no photo request (it would read it as a dashboard save).
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const dump=async()=>(await (await fetch(B+'/dump')).json()).o;
const drive=async(q='')=>(await (await fetch(B+'/drive?op=list'+q)).json());
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=15000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const rows=(o,tab)=>{const t=o[tab];if(!t||!t.v.length)return[];const h=t.v[0];return t.v.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAEUlEQVR42mP8z8Dwn4EIwEgBABfuAQHzqBdWAAAAAElFTkSuQmCC','base64');
const errs=[];
async function tablet(br,store){
 const ctx=await br.newContext({viewport:{width:1280,height:800}});
 await ctx.route('https://wismir.id/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({v:1,items:[]})}));
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(store+': '+e.message));
 await p.goto(B+'/pos.html');
 await p.click('#ownBtn');await p.fill('#gpin','1234');await p.click('[data-a=gateOk]');
 await p.fill('#gsu',URL_);await p.fill('#gsp','9999');await p.click('[data-a=gsSave]');
 await until(()=>p.evaluate(()=>!!(window.__wismir.S.locs&&window.__wismir.S.locs.stores.length===2)),10000,'stores '+store);
 if(store!=='Toko A'){await p.click('#menu [data-t=rc]');await p.click('#ownBtn');await p.waitForTimeout(200);await p.click('[data-a=storeSwitch]');await p.click('[data-a=setStore][data-s="'+store+'"]');await p.waitForTimeout(200)}
 else await p.click('[data-a=ownerOff]');
 return p;
}
(async()=>{
 const br=await chromium.launch();
 const D=await (await br.newContext({viewport:{width:1280,height:800}})).newPage();D.on('pageerror',e=>errs.push('dash: '+e.message));
 await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
 await D.evaluate(()=>{S.stores.push({id:'s1',name:'Toko A',type:'Physical store'},{id:'s2',name:'Toko B',type:'Physical store'});save()});
 await until(async()=>{const o=await dump();return o.Store&&o.Store.v.length===3},10000,'stores');

 const A=await tablet(br,'Toko A'),P=await tablet(br,'Toko B');
 await A.click('#menu [data-t=rq]');
 await A.waitForSelector('[data-a=phNew]');ok(await A.isVisible('[data-a=phNew]'),'Request page has the Kirim foto button');
 ok(await A.$('.ph-c')===null&&(await A.textContent('.au-empty')).includes('Belum ada request'),'no photos yet: the usual empty text');

 // tablet A: take a photo, write a note, send to all stores
 await A.click('[data-a=phNew]');
 ok(!(await A.textContent('#sheet')).includes('Kirim ke ')&&(await A.textContent('#sheet')).includes('semua toko'),'no store choice: it goes to all stores');
 ok(await A.$eval('[data-a=phSend]',e=>e.disabled),'Kirim is off until there is a photo');
 await A.setInputFiles('#phCam',{name:'a.png',mimeType:'image/png',buffer:PNG});
 await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'preview');
 await A.fill('#phNote','Kulot coklat ada stok L?');
 await A.click('[data-a=phSend]');
 await A.waitForSelector('.ph-c');
 const id=await A.evaluate(()=>window.__wismir.S.xph[0].id);
 ok((await A.textContent('.ph-c')).includes('Toko A')&&(await A.textContent('.ph-c')).includes('Kulot coklat ada stok L?'),'own card shows store + note');
 await until(async()=>rows(await dump(),'POS Foto').some(r=>r.id===id&&r.fid),15000,'row in Sheet');
 const r1=rows(await dump(),'POS Foto').find(x=>x.id===id);
 ok(r1.dari==='Toko A'&&r1.catatan==='Kulot coklat ada stok L?'&&!r1.status,'Sheet row has store, note, no status: '+JSON.stringify(r1));
 ok(JSON.stringify(r1).length<45500&&(r1.mini||'').startsWith('data:image/jpeg;base64,')&&r1.mini.length<=45000,'the Sheet row holds the note, the Drive id and a small preview (under the 50,000-character cell limit), not the picture');
 const files=(await drive()).filter(f=>f.name===id+'.jpg'&&!f.trashed);
 ok(files.length===1,'the photo file is in the Drive folder');
 ok((await A.evaluate(()=>window.__wismir.S.phq.length))===0,'upload finished: nothing left waiting on the tablet');

 // tablet B: sees it after a pull, marked Baru, with the picture
 await P.evaluate(()=>window.__wismir.pull&&window.__wismir.pull());
 await until(()=>P.evaluate(()=>window.__wismir.S.xph&&window.__wismir.S.xph.length===1),20000,'B pulled');
 ok((await P.textContent('#menu [data-t=rq]')).includes('1'),'Request menu shows the new photo as a number on B');
 await P.click('#menu [data-t=rq]');
 await P.waitForSelector('.ph-c.fresh');
 ok(!!(await P.$('.ph-c .rq-new')),'B: the card is marked Baru');
 await until(()=>P.$eval('.ph-c img',e=>e.src.startsWith('data:image/jpeg')),10000,'picture loaded');
 ok(true,'B: the picture was fetched from Drive through Code.gs');
 ok(!(await P.textContent('#menu [data-t=rq]')).match(/\d/),'number is gone once B has looked at it');
 await P.click('.ph-c .rq-ph');
 ok(await P.isVisible('.rq-zc img')&&(await P.textContent('.rq-zt')).includes('Toko A'),'tap the photo: big view with the sender');
 await P.click('[data-a=rqZoomClose]');

 // v34: tablets check for photos every 8 s without waiting for the 1-minute sync (lockless `?fotos=1`), and fetch the picture in the background
 const fl=await (await fetch(URL_+'?pin=9999&fotos=1')).json();
 ok(fl.ok&&fl.rows.some(r=>r.id===id),'v34: ?fotos=1 lists the photo rows (no script lock, only the small tab)');
 // fotoGet cannot read an arbitrary Drive file
 const bad=await (await fetch(URL_+'?pin=9999&foto=ss-main')).json();
 ok(bad.ok===false&&bad.gone,'a photo id that is not in the tab gives nothing');

 // B deletes it (two taps): row DEL, file trashed, A drops it
 await P.click('.ph-c .rq-del');await P.click('.ph-c .rq-del');
 await until(async()=>rows(await dump(),'POS Foto').some(r=>r.id===id&&r.status==='DEL'),15000,'DEL');
 ok((await drive()).filter(f=>f.name===id+'.jpg'&&!f.trashed).length===0,'delete: the Drive file is in the trash');
 await A.evaluate(()=>window.__wismir.pull&&window.__wismir.pull());
 await until(()=>A.evaluate(()=>window.__wismir.S.xph.length===0),20000,'A dropped');
 ok(true,'A: the photo is gone after the next pull');

 // nightly clean up: yesterday's photo and its row disappear, today's stays
 await A.click('[data-a=phNew]');await A.setInputFiles('#phGal',{name:'b.png',mimeType:'image/png',buffer:PNG});await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'prev2');await A.click('[data-a=phSend]');
 await until(async()=>rows(await dump(),'POS Foto').filter(r=>!r.status).length===1,15000,'second row');
 const id2=rows(await dump(),'POS Foto').find(r=>!r.status).id;
 // a photo from "yesterday"
 await A.click('[data-a=phNew]');await A.setInputFiles('#phGal',{name:'c.png',mimeType:'image/png',buffer:PNG});await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'prev3');await A.click('[data-a=phSend]');
 await until(async()=>rows(await dump(),'POS Foto').filter(r=>!r.status).length===2,15000,'third row');
 const old=rows(await dump(),'POS Foto').find(r=>!r.status&&r.id!==id2),dd=await dump(),ri=dd['POS Foto'].v.findIndex(r=>r[0]===old.id)+1;
 const fo=(await drive()).find(f=>f.name===old.id+'.jpg');
 await fetch(B+'/drive?op=edit&sheet=POS%20Foto&r='+ri+'&c=4&val='+(Date.now()-2*864e5));await fetch(B+'/drive?op=age&id='+fo.id+'&at='+(Date.now()-2*864e5));
 const n=await (await fetch(B+'/call?fn=fotoBersih')).json();
 ok(n===1,'fotoBersih trashed exactly the old photo: '+n);
 const left=rows(await dump(),'POS Foto').filter(r=>r.status!=='DEL');
 ok(left.length===1&&left[0].id===id2,'the old row is gone from the tab, today\'s stays');
 ok((await (await fetch(B+'/triggers')).json()).some(t=>t.fn==='fotoBersih'&&t.hour===0),'the nightly clean-up trigger exists (about midnight)');

 // v34 speed: B sits on another page; A sends; B gets the metadata AND the picture by itself within ~20 s (poll every 8 s), no manual pull
 await P.click('#menu [data-t=rc]');const n0=await P.evaluate(()=>window.__wismir.phImgs());
 await A.click('[data-a=phNew]');await A.setInputFiles('#phGal',{name:'d.png',mimeType:'image/png',buffer:PNG});await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'prev4');await A.click('[data-a=phSend]');
 const t0=Date.now();
 await until(()=>P.evaluate(n=>window.__wismir.phImgs()>n,n0),25000,'B background photo');
 ok(true,'B got the new photo and its picture in the background, without opening Request: '+Math.round((Date.now()-t0)/1000)+' s');
 // v35: the file goes to Drive while the cashier is still typing; nobody sees it until Kirim; cancelling throws it away
 const before=(await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length;
 const rows0=rows(await dump(),'POS Foto').filter(r=>!r.status).length;
 await A.click('[data-a=phNew]');await A.setInputFiles('#phGal',{name:'f.png',mimeType:'image/png',buffer:PNG});await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'prev6');
 await until(async()=>(await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length===before+1,10000,'early upload');
 ok(true,'early upload: the picture is in Drive before Kirim is pressed');
 ok(rows0===rows(await dump(),'POS Foto').filter(r=>!r.status).length,'no Sheet row yet, so other stores cannot see it');
 await A.click('#sheet .xbtn');
 await until(async()=>(await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length===before,10000,'cancel');
 ok(true,'cancelled (X): the early file is deleted from Drive and no row appeared');
 await A.click('[data-a=phNew]');await A.setInputFiles('#phGal',{name:'g.png',mimeType:'image/png',buffer:PNG});await until(()=>A.$eval('.ph-box img',e=>!!e.src),5000,'prev7');
 await until(async()=>(await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length===before+1,10000,'early upload 2');
 await A.setInputFiles('#phGal',{name:'h.png',mimeType:'image/png',buffer:PNG});
 await until(async()=>{const l=(await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length;return l===before+1},10000,'retake');
 ok(true,'retake: the first early file is replaced by the second (only one extra file)');
 await A.fill('#phNote','pre');await A.click('[data-a=phSend]');
 await until(async()=>rows(await dump(),'POS Foto').some(r=>r.catatan==='pre'&&r.fid&&r.mini),10000,'row after Kirim');
 ok((await drive()).filter(f=>f.name.endsWith('.jpg')&&!f.trashed).length===before+1,'Kirim after an early upload writes the row without a second file');
 // an old Code.gs (< 33): the photo waits on the tablet and nothing is sent
 await A.evaluate(()=>{window.__wismir.S.codeV=32});
 await A.evaluate(()=>{window.__wismir.S.phq.push({id:'Fwait1',op:'up',from:'Toko A',note:'',t:Date.now(),img:'data:image/jpeg;base64,AAAA'})});
 await A.evaluate(()=>window.__wismir.flush&&window.__wismir.flush());await sleep(1500);
 ok((await A.evaluate(()=>window.__wismir.S.phq.length))===1&&!rows(await dump(),'POS Foto').some(r=>r.id==='Fwait1'),'with Code.gs v32 the photo stays on the tablet, nothing is sent');

 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
 await br.close();
 console.log(fail?'FAILED: '+fail:'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.log('ERROR',e.message);process.exit(1)});
