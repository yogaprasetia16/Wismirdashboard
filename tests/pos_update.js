// POS: an app left open for days loads the new version by itself when it is idle (owner 2026-12-25: a new photo only showed after many refreshes).
const {chromium}=require('playwright');
const B='http://localhost:8765';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();
 let changed=false,navs=0;
 await ctx.route('**/pos.html?tok=*',async r=>{const res=await r.fetch();let t=await res.text();if(changed)t=t.replace('</script>\n</body>','//new\n</script>\n</body>').replace(/const ymd=/,'const ymd0=0;const ymd=');await r.fulfill({response:res,body:t})});
 p.on('framenavigated',f=>{if(f===p.mainFrame())navs++});
 await p.goto(B+'/pos.html');await p.waitForTimeout(800);
 const n0=navs;
 ok(await p.evaluate(()=>window.__wismir.updCheck(true))===false,'same version on the network: nothing happens');
 changed=true;
 await p.evaluate(()=>{window.sessionStorage.removeItem('wismir_upd')});
 await p.click('#menu [data-t=pos]');await p.evaluate(()=>{window.__wismir.S.cart.push({id:'x',pid:'x',qty:1,price:1000,name:'x'})});
 ok(await p.evaluate(()=>window.__wismir.updCheck())===false&&navs===n0,'new version but a sale is in progress (cart not empty): no reload');
 await p.evaluate(()=>{window.__wismir.S.cart.length=0});
 await p.evaluate(()=>{window.__lastActOld=1});
 // idle needs 30 s without touching: force-check path still respects pop ups
 await p.evaluate(()=>{document.querySelector('#bg').classList.add('open')});
 ok(await p.evaluate(()=>window.__wismir.updCheck())===false&&navs===n0,'new version but a pop up is open: no reload');
 await p.evaluate(()=>{document.querySelector('#bg').classList.remove('open')});
 const r=p.waitForNavigation({timeout:8000}).catch(()=>null);
 const res=await p.evaluate(()=>window.__wismir.updCheck(true));
 await r;await p.waitForTimeout(500);
 ok(res===true&&navs>n0,'new version and the app is free: it reloads by itself');
 // a stale copy served again must not loop: the second try within 10 minutes is skipped
 ok(await p.evaluate(()=>window.__wismir.updCheck(true))===false,'no reload loop: a second attempt within 10 minutes is skipped');
 await br.close();console.log(fail?'FAILED: '+fail:'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.log('ERROR',e.message);process.exit(1)});
