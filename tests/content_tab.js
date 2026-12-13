// Marketing › Content (owner 2026-12-13): content ideas with photos from the catalog, Gemini prompt + text, caption, week filter;
// Staff › Store (several stores) and the POS shift list that follows it. Needs the fake Sheets server (node fake_sheets_server.js).
const {chromium}=require('playwright');
const fs=require('fs');
const B='http://localhost:8765',URL_=B+'/exec';
const dump=async()=>(await (await fetch(B+'/dump')).json()).o;
const rowsOf=(o,tab)=>{const t=o[tab];if(!t||!t.v.length)return[];const h=t.v[0];return t.v.slice(1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=10000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const PIX=n=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80"><rect width="60" height="80" fill="#cdb"/><text x="8" y="44" font-size="14">'+n+'</text></svg>');
const SAMPLE=require('./pos-sample')();
(async()=>{
 const br=await chromium.launch();const errs=[];
 for(const vp of [{width:1280,height:900},{width:360,height:780}]){
  const w=vp.width+' px: ';
  const ctx=await br.newContext({viewport:vp,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  await ctx.addInitScript(()=>{window.__auImg=v=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80"><rect width="60" height="80" fill="#cdb"/><text x="6" y="44" font-size="12">'+String(v).replace(/\..*/,'')+'</text></svg>');
    window.__auCatData={v:1,items:[{nama:'Gamis bordir',kategori:'Gamis',ukuran:'M, L',foto:'g1.jpg|g2.jpg|g3.jpg'},{nama:'Kulot motif',kategori:'Bawahan',ukuran:'All size',foto:'k1.jpg|k2.jpg'}]}});
  const D=await ctx.newPage();D.on('pageerror',e=>errs.push(e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
  await D.evaluate(()=>{S.kon=[];save()});await until(async()=>rowsOf(await dump(),'Konten').length===0,10000,'clean Konten');
  // 1. tab order + page title
  await D.evaluate(()=>{tab='mkt';mk='camp';render()});
  ok((await D.$$eval('#app .seg.ico:first-child button',b=>b.map(x=>x.title))).join()==='Content,Website,Campaigns',w+'Marketing icon tabs from the left: Content, Website, Campaigns');
  await D.click('#app .seg.ico:first-child button[title=Content]');
  ok((await D.textContent('h1 .h1s'))==='Content',w+'page title says Content');
  // 2. add content: form fields, saved to the Sheet tab Konten
  await D.evaluate(()=>konEdit(null));
  const labels=await D.$$eval('#sheet .f > label',l=>l.map(x=>x.textContent));
  ok(labels.join('|')==='Title|Content type|Date|Status|Reference note|Photos (from the wismir.id catalog)|Gemini prompt|Text on the photo / video (added to the Gemini prompt)|Caption',w+'form fields: '+labels.join(', '));
  ok((await D.$$eval('#sheet [data-k=jenis] option',o=>o.map(x=>x.textContent))).join()==='Reels,TikTok,Carousel,Photo,Story',w+'content types: Reels, TikTok, Carousel, Photo, Story');
  await D.fill('#sheet [data-k=judul]','Detail kain');
  await D.fill('#sheet [data-k=prompt]','8-second vertical video of the hem. Keep the product identical. No people, no text.');
  await D.fill('#sheet [data-k=teks]','Dibordir halus\nGamis Bordir\nwismir.id');
  await D.fill('#sheet [data-k=caption]','Lihat dekat detailnya 🌿');
  await D.click('#sheet .kpi:nth-of-type(1)');await D.click('#sheet .kpi:nth-of-type(2)');
  ok((await D.textContent('#sheet .kfn')).trim()==='2 selected',w+'photo picker counts the chosen photos');
  await D.click('#ok');
  const c1=await D.evaluate(()=>S.kon[0]);
  ok(c1&&c1.judul==='Detail kain'&&c1.jenis==='Reels'&&c1.status==='Idea'&&c1.tanggal===await D.evaluate(()=>today())&&c1.foto.split('|').length===2,w+'saved on the device: Reels, Idea, date today, 2 photos');
  await until(async()=>rowsOf(await dump(),'Konten').some(r=>r.judul==='Detail kain'),10000,'Konten in Sheet');
  const kr=rowsOf(await dump(),'Konten').find(r=>r.judul==='Detail kain');
  ok(kr&&kr.judul==='Detail kain'&&kr.jenis==='Reels'&&kr.foto.split('|').length===2&&kr.teks.includes('wismir.id')&&kr.caption.startsWith('Lihat'),w+'row written to the Sheet tab Konten with every column (Code.gs HEADERS)');
  // 3. card: week filter, no Text button, thumbnails, prompt copy includes the text
  ok((await D.$$eval('.kc .t',a=>a.map(x=>x.textContent))).includes('Detail kain'),w+'this week shows the content dated today');
  ok((await D.$$eval('.kc .kp .kcp',b=>b.map(x=>x.textContent.trim()))).join()==='Photos,Prompt,Caption',w+'card buttons: Photos, Prompt, Caption (no Text button)');
  ok(await D.$$eval('.kc .kt .th2',a=>a.length)===2,w+'card shows the chosen photos');
  await D.click('.kc .kp .kcp:nth-child(2)');await sleep(200);
  const clip=await D.evaluate(()=>navigator.clipboard.readText());
  ok(clip.includes('8-second vertical video of the hem.')&&!/no text/i.test(clip)&&clip.includes('"Dibordir halus"')&&clip.includes('"Gamis Bordir"')&&clip.includes('"wismir.id"')&&/overlay on the video/.test(clip),w+'Prompt copy = prompt + the text to show; "no text" removed');
  // week dropdown
  await D.evaluate(()=>S.kon.push({id:'x2',judul:'Next one',jenis:'Photo',status:'Ready',tanggal:kwAdd(weekStart(),9),foto:'',prompt:'p',teks:'',caption:'c'},{id:'x3',judul:'No date one',jenis:'Story',status:'Idea',tanggal:'',foto:'',prompt:'',teks:'',caption:''}));
  await D.evaluate(()=>render());
  const opts=await D.$$eval('#konWk option',a=>a.map(x=>x.textContent));
  ok(/^All weeks$/.test(opts[0])&&opts.some(x=>x.startsWith('This week'))&&opts.some(x=>x.startsWith('Next week'))&&opts.includes('No date'),w+'week dropdown: All weeks, This week, Next week, No date ('+opts.join(' / ')+')');
  ok(!(await D.$$eval('.kc .t',a=>a.map(x=>x.textContent))).includes('Next one'),w+'default = this week only (next week content hidden)');
  await D.selectOption('#konWk','all');ok((await D.$$eval('.kc .t',a=>a.map(x=>x.textContent))).includes('Next one'),w+'All weeks shows all');
  await D.selectOption('#konWk','none');ok((await D.$$eval('.kc .t',a=>a.map(x=>x.textContent))).join()==='No date one',w+'No date filter');
  await D.evaluate(()=>{kw='';render()});
  // 4. photo viewer, copy photo, save all (zip)
  await D.click('.kc .kt .th2');
  ok(!!(await D.$('#klb img')),w+'tapping a photo opens it big');
  await D.click('#klbc');await sleep(700);
  ok(/image\/png/.test(await D.evaluate(async()=>{try{return (await navigator.clipboard.read())[0].types.join()}catch(e){return 'err'}})),w+'Copy photo puts the picture on the clipboard');
  await D.keyboard.press('Escape');ok(!(await D.$('#klb')),w+'viewer closes with Escape');
  const [dl]=await Promise.all([D.waitForEvent('download'),D.click('.kc .kp .kcp:nth-child(1)')]);
  const zp=await dl.path();const zb=fs.readFileSync(zp);
  ok(/\.zip$/.test(dl.suggestedFilename())&&zb.slice(0,2).toString()==='PK'&&zb.toString('latin1').split('PK\x03\x04').length-1===2,w+'Photos button: one zip with both photos ('+dl.suggestedFilename()+')');
  // 5. detail sheet
  await D.click('.kc .t');
  const spans=await D.$$eval('#sheet .kbk .kl span',a=>a.map(x=>x.textContent));
  ok(spans.join('|')==='Gemini prompt (includes the text)|Text only (for Canva / CapCut)|Caption',w+'detail sheet blocks: '+spans.join(', '));
  await D.click('#no');
  // 6. edit + delete (two taps)
  await D.evaluate(()=>konEdit(S.kon[0].id));await D.fill('#sheet [data-k=judul]','Detail kain 2');await D.click('#ok');
  ok(await D.evaluate(()=>S.kon[0].judul)==='Detail kain 2',w+'edit saves');
  await D.evaluate(()=>konEdit('x2'));await D.click('#rm');await D.click('#rm');
  ok(await D.evaluate(()=>!S.kon.some(x=>x.id==='x2')),w+'delete (two taps)');
  // 7. another device gets it from the Sheet
  await until(async()=>rowsOf(await dump(),'Konten').some(r=>r.judul==='Detail kain 2'),10000,'edited row in Sheet');
  const D2=await ctx.newPage();D2.on('pageerror',e=>errs.push(e.message));await D2.goto(B+'/dashboard.html');await D2.evaluate(()=>{localStorage.removeItem('wismir_v1')}).catch(()=>{});await D2.reload();await D2.evaluate(()=>{tab='set';render()});await D2.fill('#cu',URL_);await D2.fill('#cp','9999');await D2.evaluate(()=>saveCfg());
  await until(()=>D2.evaluate(()=>S.cfg.pulled===1&&S.kon.length>=1),10000,'second device');
  ok(await D2.evaluate(()=>S.kon.some(x=>x.judul==='Detail kain 2'&&x.foto.split('|').length===2)),w+'a second device reads the content (with photos) back from the Sheet');
  await D2.close();
  // 8. Staff › Store checklist (several stores) saved to the Sheet column toko
  await D.evaluate(()=>{S.stores=[{id:'o1',name:'Toko A',type:'Physical store'},{id:'o2',name:'Toko B',type:'Physical store'},{id:'o3',name:'Gudang',type:'Warehouse'}];S.staff=[{id:'st1',joined:'2025-01-01',name:'Rina',aktif:'Active'}];tab='ops';ops='staff';save();render()});
  await D.evaluate(()=>editStaff('st1'));
  const sl=await D.$$eval('#sheet .f > label',l=>l.map(x=>x.textContent));
  ok(sl.join('|')==='Join date|Name|Store|Status',w+'staff form has a Store field: '+sl.join(', '));
  ok(await D.$$eval('#sheet .stc input',a=>a.length)===3,w+'Store checklist lists every store');
  await D.check('#sheet .stc input[value="Toko A"]');await D.check('#sheet .stc input[value="Toko B"]');await D.click('#ok');
  ok(await D.evaluate(()=>S.staff[0].toko)==='Toko A, Toko B',w+'several stores can be ticked ("Toko A, Toko B")');
  ok((await D.textContent('.sc2')).includes('Toko A, Toko B'),w+'staff card shows the stores');
  await until(async()=>rowsOf(await dump(),'Staff').some(x=>x.toko==='Toko A, Toko B'),10000,'toko in Sheet');
  ok(true,w+'column toko reaches the Staff tab in the Sheet');
  await ctx.close();
 }
 // 9. POS: only the staff of this tablet's store (no store ticked = every store)
 {
  const ctx=await br.newContext({viewport:{width:1280,height:800}});const P=await ctx.newPage();P.on('pageerror',e=>errs.push(e.message));
  const st=JSON.parse(JSON.stringify(SAMPLE));st.staff[0].toko='Toko B';st.staff[1].toko='Toko A, Toko B';st.staff[2].toko='';st.staff[3].toko='Toko A';
  await P.addInitScript(s=>localStorage.setItem('wismir_pos_v1',JSON.stringify(s)),st);
  await P.goto(B+'/pos.html');await sleep(600);
  const names=await P.$$eval('.stg .t',a=>a.map(x=>x.textContent).sort());
  ok(names.join()==='Andi,Budi,Sari',"POS open shift at Toko A: only Budi (A+B), Sari (no store) and Andi (A), not Rina (B): "+names.join(', '));
  await P.click('[data-a=tgStaff][data-id="KS3"]');await P.fill('#cashStart','0');await P.click('[data-a=openShift]');await sleep(500);
  await P.click('#menuBtn');await sleep(400);await P.click('[data-a=attEdit]');await sleep(300);
  const n2=await P.$$eval('#sheet .stc .t',a=>a.map(x=>x.textContent).sort());
  ok(n2.join()==='Andi,Budi,Sari',"'Ubah karyawan hadir' also follows the store: "+n2.join(', '));
  await ctx.close();
 }
 await br.close();
 ok(errs.length===0,'no page errors'+(errs.length?': '+errs[0]:''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
