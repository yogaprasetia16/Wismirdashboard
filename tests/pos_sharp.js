// POS > Audit: sharp photos without lag (owner 2026-12-04, "kurang tajam, patah-patah" on the cashier tablet).
// The website's small pictures (480 px) are blurry when stretched, so: the big photo is not shown until the full picture is downloaded + decoded,
// the neighbours are prepared ahead (‹ › is sharp at once), cards wider than the small picture (device px) are swapped for the full one when seen,
// nothing of this runs with data saver, and the saved copy of full pictures (sw.js) is refreshed after 7 days (small ones 1 day).
// Pictures are made in the browser (canvas JPEG 480x643 and 1045x1400, like the website). Needs the fake Sheets server on http://localhost:8765.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS='1';
const {chromium}=require('playwright');
const B='http://localhost:8765';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const SAMPLE=require('./pos-sample')();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CAT={v:1,items:[{nama:'Kulot Contoh',kategori:'Bawahan',ukuran:'All size',foto:'a1.jpg|a2.jpg|a3.jpg|a4.jpg|a5.jpg|a6.jpg|a7.jpg'}]};
(async()=>{
 const br=await chromium.launch();const errs=[];
 // make the two JPEG sizes once
 const mk=await (await br.newContext()).newPage();
 const J=await mk.evaluate(()=>{const f=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#7a2f3a');gr.addColorStop(1,'#d9c6e0');g.fillStyle=gr;g.fillRect(0,0,w,h);return c.toDataURL('image/jpeg',.8).split(',')[1]};return {t:f(480,643),f:f(1045,1400)}});
 const T=Buffer.from(J.t,'base64'),F=Buffer.from(J.f,'base64');
 const run=async(label,opt)=>{
  const ctx=await br.newContext({viewport:{width:1280,height:800},deviceScaleFactor:opt.dpr});
  let full=0,thumb=0;
  await ctx.route('https://wismir.id/**',async r=>{const u=r.request().url();
   if(u.endsWith('katalog.json'))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(CAT)});
   const isT=u.indexOf('/foto/t/')>=0;isT?thumb++:full++;await sleep(isT?20:opt.fullDelay||80);
   return r.fulfill({status:200,contentType:'image/jpeg',headers:{'access-control-allow-origin':'*'},body:isT?T:F})});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(label+': '+e.message));
  await p.addInitScript(a=>{try{if(!localStorage.getItem('wismir_pos_v1'))localStorage.setItem('wismir_pos_v1',JSON.stringify(a.st))}catch(e){}window.__catUrl='https://wismir.id/katalog.json';
   if(a.saveData)Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true});
   window.__rec=[];document.addEventListener('DOMContentLoaded',()=>{const log=()=>{const im=document.querySelector('#aubig img');if(im)window.__rec.push({t:performance.now(),thumb:/\/foto\/t\//.test(im.currentSrc||im.src),op:+getComputedStyle(im).opacity})};new MutationObserver(log).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','style']})})},{st:SAMPLE,saveData:!!opt.saveData});
  await p.goto(B+'/pos.html');await p.waitForTimeout(600);
  await p.click('#menu [data-t=audit]');await p.waitForSelector('.au-card .au-pic img',{timeout:15000});
  return {p,ctx,counts:()=>({full,thumb})};
 };
 // ---- tablet at 2x: cards become sharp ----
 {const {p,ctx,counts}=await run('2x',{dpr:2});
  const nw=()=>p.$eval('.au-card .au-pic img',e=>e.naturalWidth);
  ok(await nw()>=400,'the card first shows the small picture at once (naturalWidth '+await nw()+')');
  await p.waitForFunction(()=>document.querySelector('.au-card .au-pic img').naturalWidth>=1000,null,{timeout:8000}).catch(()=>{});
  ok(await nw()>=1000,'2x screen: the card is swapped for the full picture (naturalWidth '+await nw()+')');
  // pop up: the blurry small picture is never visible while the full one is ready or coming
  await p.evaluate(()=>{window.__rec=[]});
  await p.click('.au-card .au-pic');await p.waitForSelector('#aubig img');await p.waitForTimeout(1200);
  const rec=await p.evaluate(()=>window.__rec);
  const blurSeen=rec.filter(x=>x.thumb&&x.op>0.5).length;
  ok(blurSeen===0,'pop up opens without ever showing the blurry small picture (small + visible samples: '+blurSeen+')');
  const last=await p.$eval('#aubig img',e=>({full:!/\/foto\/t\//.test(e.currentSrc),nw:e.naturalWidth,op:+getComputedStyle(e).opacity}));
  ok(last.full&&last.nw>=1000&&last.op===1,'pop up ends with the full picture, fully visible ('+JSON.stringify(last)+')');
  // neighbours were prepared ahead: ‹ › is sharp at once
  await p.waitForTimeout(1500);await p.evaluate(()=>{window.__rec=[]});
  await p.click('.au-nav.r');await p.waitForTimeout(700);
  const rec2=await p.evaluate(()=>window.__rec);
  ok(rec2.length>0&&rec2.every(x=>!(x.thumb&&x.op>0.5)),'next variation: never the blurry picture ('+rec2.length+' samples)');
  const l2=await p.$eval('#aubig img',e=>({full:!/\/foto\/t\//.test(e.currentSrc),nw:e.naturalWidth}));
  ok(l2.full&&l2.nw>=1000,'next variation shows the full picture');
  // a variation that was NOT prepared and a slow network: after ~0.35 s the small picture shows, then the full one replaces it
  await p.close();await ctx.close();}
 // ---- slow network: the small picture appears after 0.35 s, never a blank pop up for long ----
 {const {p,ctx}=await run('slow',{dpr:1,fullDelay:1500});
  await p.click('.au-card .au-pic');await p.waitForSelector('#aubig img');
  await p.waitForTimeout(150);const early=await p.$eval('#aubig img',e=>+getComputedStyle(e).opacity);
  await p.waitForTimeout(500);const mid=await p.$eval('#aubig img',e=>({thumb:/\/foto\/t\//.test(e.currentSrc),op:+getComputedStyle(e).opacity}));
  ok(early<0.5,'slow network: at first the photo is hidden (no blurry flash)');
  ok(mid.thumb&&mid.op>0.5,'slow network: after about 0.35 s the small picture shows, so the pop up is never empty for long');
  await p.waitForFunction(()=>!/\/foto\/t\//.test(document.querySelector('#aubig img').currentSrc),null,{timeout:6000}).catch(()=>{});
  ok(await p.$eval('#aubig img',e=>!/\/foto\/t\//.test(e.currentSrc)&&e.naturalWidth>=1000),'slow network: the full picture replaces it when it has loaded');
  await p.close();await ctx.close();}
 // ---- 1x screen: the small picture is wide enough, nothing extra is downloaded for the cards ----
 {const {p,ctx,counts}=await run('1x',{dpr:1});await p.waitForTimeout(2500);
  const nw=await p.$eval('.au-card .au-pic img',e=>e.naturalWidth);
  ok(nw>=400&&nw<=500&&counts().full===0,'1x screen: cards keep the small picture and no full picture is downloaded (naturalWidth '+nw+', full downloads '+counts().full+')');
  await p.close();await ctx.close();}
 // ---- data saver: nothing is swapped in the background ----
 {const {p,ctx,counts}=await run('saver',{dpr:2,saveData:true});await p.waitForTimeout(2500);
  const nw=await p.$eval('.au-card .au-pic img',e=>e.naturalWidth);
  ok(nw<=500&&counts().full===0,'data saver: the card keeps the small picture, nothing extra is downloaded (naturalWidth '+nw+', full downloads '+counts().full+')');
  await p.close();await ctx.close();}
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
