// Settings > Data: time of the daily Telegram recap (Code.gs v31 rekapGet / rekapSet / rekapTest). Needs the fake server (PIN 9999) + Playwright.
const {chromium}=require('playwright');
const B='http://localhost:8765',U=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(U,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
const trig=()=>fetch(B+'/triggers').then(r=>r.json()).then(l=>l.filter(t=>t.fn==='rekapKirim'));
(async()=>{
 let r=await post({action:'rekapGet'});ok(r.ok&&r.hour===-1&&r.v===32,'starts off, version 32');
 r=await post({action:'rekapSet',hour:18});ok(r.ok&&r.hour===18,'set 18');
 let t=await trig();ok(t.length===1&&t[0].hour===18,'one trigger at 18');
 r=await post({action:'rekapSet',hour:20});t=await trig();ok(r.hour===20&&t.length===1&&t[0].hour===20,'changing replaces the trigger (no double sends)');
 r=await post({action:'rekapSet',hour:25});ok(!r.ok,'hour 25 refused');
 r=await post({action:'rekapGet'});ok(r.hour===20,'hour kept');
 const br=await chromium.launch(),errs=[];
 for(const [w,h] of [[1280,900],[360,740]]){
  const tag=w+'px: ';
  const ctx=await br.newContext({viewport:{width:w,height:h}}),D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});
  await D.fill('#cu',U);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await D.waitForFunction(()=>S.cfg.pulled===1&&S.cfg.tok,null,{timeout:15000});
  await D.evaluate(()=>{tab='set';sv='data';render()});
  await D.waitForFunction(()=>{const s=document.querySelector('#rkh');return s&&s.value==='20'},null,{timeout:10000});
  ok(true,tag+'dropdown shows the saved hour 20:00');
  await D.selectOption('#rkh','7');await D.waitForFunction(()=>/7|07/.test(document.querySelector('#rkCard').textContent)&&/Saved/.test(document.querySelector('#rkCard').textContent),null,{timeout:8000});
  t=await trig();ok(t.length===1&&t[0].hour===7,tag+'picking 07:00 sets the trigger');
  ok(await D.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tag+'no sideways scroll');
  await D.selectOption('#rkh','');await D.waitForFunction(()=>/off/.test(document.querySelector('#rkCard').textContent),null,{timeout:8000});
  t=await trig();ok(t.length===0,tag+'Off removes the trigger');
  await fetch(B+'/prop?k=TG_TOKEN&v=1:abc');await fetch(B+'/prop?k=TG_CHAT&v=1');
  const n0=(await (await fetch(B+'/tg')).json()).length;
  await D.click('#rkCard .btn');await D.waitForFunction(()=>/Sent to Telegram/.test(document.querySelector('#rkCard').textContent),null,{timeout:8000});
  ok((await (await fetch(B+'/tg')).json()).length>n0,tag+'"Send now" posts to Telegram');
  await post({action:'rekapSet',hour:20});await ctx.close();
 }
 ok(!errs.length,'no page errors '+errs.join('|'));
 await br.close();console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
