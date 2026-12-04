// Service worker: product photos of wismir.id are kept on the tablet (owner 2026-11-29), so Audit / Request open at once,
// also when the internet is slow or off. Needs the fake Sheets server (it serves sw.js on http://localhost:8765).
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS='1'; // lets the test answer requests made by the service worker
const {chromium}=require('playwright');
const B='http://localhost:8765';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const PIX='<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40"><rect width="30" height="40" fill="#c9a"/></svg>';
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext();let hits=0;
 await ctx.route('https://wismir.id/**',r=>{const u=r.request().url();
  if(u.endsWith('katalog.json'))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"v":1,"items":[]}'});
  hits++;return r.fulfill({status:200,contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:PIX})});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B+'/pos.html');await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await p.waitForTimeout(800);await p.reload();await p.waitForTimeout(800);
 ok(await p.evaluate(()=>!!navigator.serviceWorker.controller),'service worker controls the page');
 const get=u=>p.evaluate(async u=>{const r=await fetch(u,{mode:'no-cors',cache:'no-store'});return r.type+':'+r.status},u);
 const U='https://wismir.id/foto/t/a1.jpg';
 ok((await get(U))==='cors:200'&&hits===1,'first photo request goes to the network once (a small CORS copy, not an opaque one)');
 await p.waitForTimeout(400);
 ok((await get(U))==='cors:200'&&hits===1,'second request comes from the tablet, not the network (network hits: '+hits+')');
 ok(await p.evaluate(async u=>{const c=await caches.open('wismir-img-v1');return !!(await c.match(u))},U),'the photo is in the cache wismir-img-v1');
 await ctx.setOffline(true);
 ok((await get(U))==='cors:200','offline: the saved photo still opens');
 await ctx.setOffline(false);
 ok((await p.evaluate(async()=>(await caches.keys()).join()))==='wismir-v2,wismir-img-v1','app cache and photo cache both kept after the worker started');
 const other=await p.evaluate(async()=>{try{const r=await fetch('https://wismir.id/katalog.json',{cache:'no-store'});return r.status}catch(e){return 'err'}});
 ok(other===200&&!(await p.evaluate(async()=>!!(await (await caches.open('wismir-img-v1')).match('https://wismir.id/katalog.json')))),'catalog (katalog.json) is not saved by the photo cache');
 // freshness: a saved copy 2 days old is refreshed in the background for a small picture (1 day) but not for a full picture (7 days); 8 days old: refreshed
 const old=async(u,days)=>{await p.evaluate(async a=>{const c=await caches.open('wismir-img-v1');await c.put(a[0],new Response('<svg xmlns="http://www.w3.org/2000/svg"/>',{headers:{'content-type':'image/svg+xml','date':new Date(Date.now()-a[1]*864e5).toUTCString()}}))},[u,days])};
 const T2='https://wismir.id/foto/t/old.jpg',F2='https://wismir.id/foto/old.jpeg',F3='https://wismir.id/foto/older.jpeg';
 await old(T2,2);await old(F2,2);await old(F3,8);let h0=hits;
 await get(F2);await p.waitForTimeout(500);ok(hits===h0,'a full picture saved 2 days ago is not fetched again (7-day rule)');
 await get(T2);await p.waitForTimeout(500);ok(hits===h0+1,'a small picture saved 2 days ago is refreshed in the background (1-day rule)');
 await get(F3);await p.waitForTimeout(500);ok(hits===h0+2,'a full picture saved 8 days ago is refreshed in the background');
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
