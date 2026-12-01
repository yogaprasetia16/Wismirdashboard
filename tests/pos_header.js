// POS header + Shift page + Request page (owner 2026-11-29): menu bar beside the logo, round Request / sync / store / owner buttons,
// 4 cards on the Shift page, Request photos zoom + "Baru" tag, Owner page has only the Data settings.
// Needs the fake Sheets server (node fake_sheets_server.js) for the app to run on http://localhost:8765.
const {chromium}=require('playwright');
const B='http://localhost:8765';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const CAT={v:1,items:[{nama:'Gamis Contoh',kategori:'Gamis',ukuran:'S, M, L',foto:'a1.jpg|a2.jpg'}]};
const SAMPLE=require('./pos-sample')();
const PIX='<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40"><rect width="30" height="40" fill="#c9a"/></svg>';
(async()=>{
 const br=await chromium.launch();const errs=[];
 for(const vp of [{width:1280,height:800},{width:390,height:800}]){
  const ctx=await br.newContext({viewport:vp});
  await ctx.route('https://wismir.id/**',r=>r.request().url().endsWith('katalog.json')?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(CAT)}):r.fulfill({status:200,contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:PIX}));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(st=>{try{if(!localStorage.getItem('wismir_pos_v1'))localStorage.setItem('wismir_pos_v1',JSON.stringify(st))}catch(e){}},SAMPLE);
  await p.goto(B+'/pos.html');await p.waitForTimeout(500);
  const w=vp.width+' px: ';
  // header: logo icon = sync, store name beside "wismir", menu always visible as plain text, no eye, no sales figures
  const o=await p.evaluate(()=>{const g=q=>document.querySelector(q).getBoundingClientRect();return {lm:g('#lm').left,title:g('.lt1').left,st:g('#stlbl').left,menu:innerWidth>860?g('#menu').left:g('#stlbl').right+1,menuTop:g('#menu').top,stBottom:g('#stlbl').bottom,wide:innerWidth>860,menuV:getComputedStyle(document.querySelector('#menu')).display,bg:getComputedStyle(document.querySelector('#menu')).backgroundColor}});
  ok(o.title>o.lm&&o.st>o.title&&o.menu>o.st&&(o.wide||o.menuTop>o.stBottom)&&o.menuV==='flex',w+'header order: logo icon, wismir + store name, menu (always visible)');
  ok(await p.evaluate(()=>{const l=document.querySelector('#ownBtn').getBoundingClientRect(),g=document.querySelector('#menuBtn').getBoundingClientRect();return innerWidth-l.right<30&&Math.abs((l.top+l.height/2)-(g.top+g.height/2))<30}),w+'Owner lock icon: far right, same row as the logo');
  ok(o.bg==='rgba(0, 0, 0, 0)',w+'menu has no black block behind it');
  ok(!(await p.$('#eye'))&&!(await p.$('#syncBtn'))&&!(await p.$('#rqBtn'))&&await p.$eval('#kpis',e=>getComputedStyle(e).display==='none'),w+'no eye / sync / Request buttons in the header, no sales figures');
  ok((await p.$$eval('#menu .mi',b=>b.map(x=>x.dataset.t))).join()==='pos,rc,stock,audit,rq'&&(await p.$$eval('#menu .mi svg',b=>b.every(x=>getComputedStyle(x).display==='none'))),w+'menu: Kasir, Struk, Stok, Audit, Request as text only (Shift = the word wismir, Owner = the round lock at the far right)');
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+'header fits, the page does not scroll sideways');
  // Owner in the menu: PIN, again = leave owner mode
  await p.click('#ownBtn');await p.fill('#gpin','1234');await p.click('[data-a=gateOk]');await p.waitForTimeout(300);
  ok(await p.$eval('#ownBtn',b=>b.classList.contains('act')&&b.classList.contains('on')),w+'lock shows owner mode is on');
  ok((await p.$$('[data-a=osub]')).length===0&&!!(await p.$('#gsu')),w+'Owner page: no Laporan, only the Data settings');
  ok(!!(await p.$('[data-a=storeSwitch]'))&&!!(await p.$('#fs')),w+'Owner page has Ganti toko and Layar penuh');
  await p.click('#ownBtn');await p.waitForTimeout(300);
  ok(!(await p.$eval('#ownBtn',b=>b.classList.contains('act')))&&(await p.textContent('#menuBtn')).includes('Shift'),w+'lock tapped again on Owner: leaves owner mode, back to Shift');
  // logo icon = sync button (no Sheet connected)
  await p.click('#lm');await p.waitForTimeout(200);
  ok(!(await p.evaluate(()=>document.querySelector('#menu').classList.contains('open')))&&!!(await p.$('#toast, .toast')),w+'logo icon: sync button, says it is not connected, does not change page');
  // Shift page: 4 cards in one row
  await p.click('[data-a=tgStaff]').catch(()=>{});await p.fill('#cashStart','0');await p.click('[data-a=openShift]');await p.waitForTimeout(500);
  await p.click('#menuBtn');await p.waitForTimeout(300);
  const cards=await p.$$eval('.shb button',b=>b.map(x=>x.textContent.trim()));
  ok(cards.join()==='Ke kasir,Tambah kas,Kurangi kas,Tutup shift',w+'Shift page: 4 cards: '+cards.join(', '));
  ok(await p.evaluate(()=>{const t=[...document.querySelectorAll('.shb button')].map(c=>Math.round(c.getBoundingClientRect().top));return t.every(v=>v===t[0])&&document.documentElement.scrollWidth<=innerWidth}),w+'the 4 cards sit in one row and the page does not scroll sideways');
  await p.click('.shb .in');await p.waitForTimeout(200);ok((await p.textContent('.sheet h3')).includes('Tambah kas'),w+'Tambah kas card opens its sheet');await p.click('#sheet [data-a=x]');await p.waitForTimeout(250);
  await p.click('.shb .go');await p.waitForTimeout(200);ok((await p.textContent('#menuBtn')).includes('Kasir'),w+'Ke kasir card opens Kasir');
  // Request page: badge, Baru, zoom, two-tap delete
  await p.evaluate(()=>{const S=window.__wismir.S,n=Date.now();S.audit.push({id:'Toko A|a1.jpg',store:'Toko A',prod:'Gamis Contoh',foto:'a1.jpg',z:{'q:L':n,'q:S':n-1e3},by:'x',t:n})});
  await p.click('#menu [data-t=stock]');await p.waitForTimeout(300);
  ok((await p.textContent('#lbd')).trim()==='2'&&(await p.textContent('#menu [data-t=rq]')).includes('2'),w+'Request shows how many requests there are (menu item and logo)');
  await p.click('#menu [data-t=rq]');await p.waitForSelector('.rq-c');
  ok((await p.$$eval('.rq-chip',b=>b.map(x=>x.textContent.trim()))).join()==='S,L'&&!!(await p.$('.rq-new')),w+'sizes in order, stacked on the photo; new request is marked Baru');
  await p.click('.rq-ph img',{position:{x:40,y:120}});await p.waitForSelector('#rqzoom:not([hidden])');
  ok((await p.textContent('.rq-zt')).includes('Gamis Contoh'),w+'tap a photo: big view with its name');await p.click('#rqzoom .rq-zx');
  await p.click('.rq-chip');ok((await p.textContent('.rq-chip')).includes('Batalkan'),w+'size chip: first tap asks "Batalkan?"');await p.click('.rq-chip');await p.waitForTimeout(200);
  ok((await p.$$('.rq-chip')).length===1,w+'second tap cancels that size only');
  await p.click('.rq-del');ok((await p.textContent('.rq-del')).includes('Hapus?'),w+'red X: first tap asks "Hapus?"');await p.click('.rq-del');await p.waitForTimeout(200);
  ok(!!(await p.$('.au-empty')),w+'second tap removes the photo\'s requests');
  await p.click('#menuBtn');await p.waitForTimeout(200);await p.click('#menu [data-t=pos]');await p.click('#menu [data-t=rq]');await p.waitForSelector('.au-empty');
  ok(!(await p.$('.rq-new')),w+'a request already shown is no longer marked Baru');
  await ctx.close();
 }
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
