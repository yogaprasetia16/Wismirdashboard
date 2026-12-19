// Code.gs v28 (owner 2026-12-19): device keys + PIN lock. Needs the fake Sheets server (PIN 9999) and Playwright.
const {chromium}=require('playwright');
const B='http://localhost:8765',U=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(U,{method:'POST',body:JSON.stringify(b)}).then(r=>r.json());
const get=q=>fetch(U+'?'+q).then(r=>r.json());
const call=(fn,a)=>fetch(B+'/call?fn='+fn+(a!==undefined?'&a='+encodeURIComponent(a):'')).then(r=>r.text()).then(t=>t?JSON.parse(t):null);
const prop=(k,v)=>fetch(B+'/prop?k='+k+'&v='+encodeURIComponent(v));
const tg=()=>fetch(B+'/tg').then(r=>r.json());
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 await prop('TG_TOKEN','t');await prop('TG_CHAT','1');
 // ---- Code.gs ----
 let r=await post({action:'register',pin:'9999',name:'Tablet Uji'});
 ok(r.ok&&/^[0-9a-f]{96}$/.test(r.tok),'a correct PIN gives a long random key');
 const t1=r.tok;
 ok((await get('tok='+t1+'&pos=1')).ok,'the key reads data (GET)');
 ok((await post({tok:t1,action:'upsert',rows:{}})).ok,'the key writes data (POST)');
 ok((await get('pin=9999&pos=1')).ok,'the old PIN still works (apps not updated yet)');
 r=await get('tok=abc'+t1.slice(3)+'&pos=1');ok(!r.ok&&r.unreg===true,'a wrong key is refused as "unreg"');
 ok(!JSON.stringify(await call('devs')).includes(t1),'only a hash of the key is stored, not the key');
 // wrong PINs: 5 -> lock 15 min, registered devices unaffected
 for(let i=1;i<=4;i++){r=await get('pin=0000&pos=1');ok(!r.ok&&r.error==='PIN salah'&&!r.locked,'wrong PIN '+i+': "PIN salah"')}
 r=await get('pin=0000&pos=1');ok(!r.ok&&r.locked,'5th wrong PIN: locked');
 r=await post({action:'register',pin:'9999',name:'X'});ok(!r.ok&&r.locked,'while locked even the right PIN cannot register a device');
 r=await get('pin=9999&pos=1');ok(!r.ok&&r.locked,'while locked the old PIN path is closed too');
 ok((await get('tok='+t1+'&pos=1')).ok,'a registered device is NOT affected by the lock');
 ok((await post({tok:t1,action:'upsert',rows:{}})).ok,'a registered device still writes during the lock');
 ok((await tg()).length>=1,'Telegram notice sent on lock');
 await call('bukaKunci');
 r=await post({action:'register',pin:'9999',name:'Dashboard'});ok(r.ok&&r.tok,'after "Buka kunci" a device can register again');
 const t2=r.tok;
 // 15 minutes later the lock ends by itself
 for(let i=0;i<5;i++)await get('pin=0000&pos=1');
 await prop('lockUntil',String(Date.now()-1000));
 r=await post({action:'register',pin:'9999',name:'Dashboard 2'});ok(r.ok,'the lock ends by itself after its time');
 // revoke
 const l=await call('devList');ok(l.length===3,'3 devices listed: '+l.map(x=>x.n));
 ok(await call('devRevoke','1')===1,'revoke device 1');
 r=await get('tok='+t1+'&pos=1');ok(!r.ok&&r.unreg,'a revoked device is refused');
 ok((await get('tok='+t2+'&pos=1')).ok,'the other devices keep working');
 // PIN change does not touch devices
 await prop('PIN','newpin77');ok((await get('tok='+t2+'&pos=1')).ok,'changing the PIN does not log out registered devices');
 await prop('PIN','9999');
 // old PIN switched off
 await prop('pinOff','1');
 r=await get('pin=9999&pos=1');ok(!r.ok&&r.unreg,'with the old PIN switched off, PIN requests are refused');
 ok((await get('tok='+t2+'&pos=1')).ok,'... and keys still work');
 await prop('pinOff','0');
 ok(await call('devRevoke','semua')===2,'revoke all');
 // ---- browser: POS and dashboard register by themselves ----
 const br=await chromium.launch();
 const sent=[];
 const ctx=await br.newContext({viewport:{width:1100,height:800}});
 ctx.on('request',q=>{if(q.url().startsWith(U))sent.push({m:q.method(),u:q.url(),b:q.postData()||''})});
 const P=await ctx.newPage();const errs=[];P.on('pageerror',e=>errs.push(e.message));
 await P.goto(B+'/pos.html');
 await P.click('#ownBtn');await P.waitForTimeout(150);await P.fill('#gpin','1234');await P.click('[data-a=gateOk]');await P.waitForTimeout(200);
 await P.fill('#gsu',U);await P.fill('#gsp','9999');await P.click('[data-a=gsSave]');
 const t0=Date.now();let tok='';
 while(Date.now()-t0<10000){tok=await P.evaluate(()=>window.__wismir.S.cfg.tok||'');if(tok)break;await sleep(250)}
 ok(!!tok,'POS registers itself with the PIN and keeps a key');
 await sleep(1500);
 ok(await P.evaluate(()=>window.__wismir.S.cfg.spin===''),'POS forgets the PIN after registering');
 ok(await P.evaluate(()=>{const c=window.__wismir.S.cfg;return !!(c.url&&c.tok)}),'POS sync stays on with only the key');
 const after=sent.filter(x=>x.b.indexOf('"register"')<0);
 ok(after.length>0&&after.every(x=>!/pin=/.test(x.u)&&!/"pin":"9999"/.test(x.b)),'after registering no request carries the PIN');
 ok(after.some(x=>x.m==='GET'&&x.u.includes('tok=')),'data pulls use tok=');
 // revoke from the Sheet: the POS stops and says so
 await call('devRevoke','semua');
 await P.click('#lm');await sleep(3000);
 ok(await P.evaluate(()=>{const c=window.__wismir.S.cfg;return !c.tok&&c.revoked===1}),'a revoked POS clears its key and stops syncing');
 // dashboard
 const D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
 await D.goto(B+'/dashboard.html');
 await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 const t1_=Date.now();let dt='';while(Date.now()-t1_<10000){dt=await D.evaluate(()=>S.cfg.tok||'');if(dt&&await D.evaluate(()=>S.cfg.pulled===1))break;await sleep(250)}
 ok(!!dt&&await D.evaluate(()=>S.cfg.pulled===1),'dashboard registers and loads data with the key');
 await call('devRevoke','semua');
 await D.evaluate(()=>pullSheets());await sleep(2000);
 ok(await D.evaluate(()=>!S.cfg.tok&&S.cfg.revoked===1),'a revoked dashboard stops and does not re-register by itself');
 await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
 await sleep(2500);
 ok(await D.evaluate(()=>!!S.cfg.tok&&!S.cfg.revoked),'saving the PIN again registers it again');
 // a registered dashboard opens in a NEW tab without the PIN screen; a revoked one asks for the PIN again
 const D2=await ctx.newPage();await D2.goto(B+'/dashboard.html');await sleep(800);
 ok(!(await D2.isVisible('#lock')),'a registered dashboard opens in a new tab without the PIN screen');
 await call('devRevoke','semua');await D2.evaluate(()=>pullSheets());await sleep(2000);
 const D3=await ctx.newPage();await D3.goto(B+'/dashboard.html');await sleep(800);
 ok(await D3.isVisible('#lock'),'after revoking, the PIN screen is back');
 ok(!errs.length,'no page errors '+errs.join('|'));
 await br.close();
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
