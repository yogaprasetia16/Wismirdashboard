// Owner 2026-12-03 (ui-edit-mode): New sale = Date + Store side by side, products ticked for the chosen store only, a Price column
// (price × qty fills the total, total ÷ qty fills the price); unpaid Production › Supplier months with a bill above 0 become
// reminders on the 1st of the next month (not stored; gone once paid). Sample data only.
const {chromium}=require('playwright');
const B='http://localhost:8765',URL_=B+'/exec';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=15000,label=''){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(250)}throw new Error('timeout '+label)}
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const br=await chromium.launch();const errs=[];
 for(const [n,vp] of [['laptop',{width:1366,height:900}],['phone',{width:360,height:780}]]){
  const D=await (await br.newContext({viewport:vp})).newPage();D.on('pageerror',e=>errs.push(n+': '+e.message));
  await D.goto(B+'/dashboard.html');await D.evaluate(()=>{tab='set';render()});await D.fill('#cu',URL_);await D.fill('#cp','9999');await D.evaluate(()=>saveCfg());
  await until(()=>D.evaluate(()=>S.cfg.pulled===1),10000,'dash');
  await D.evaluate(()=>{S.products=[{id:'pa',nama:'Gamis Alpha',sku:'AA01',cogs:50000,aktif:'Active',min:3},{id:'pb',nama:'Kulot Beta',sku:'BB02',cogs:30000,aktif:'Active',min:3},{id:'pc',nama:'Blus Gama',sku:'CC03',cogs:20000,aktif:'Active',min:3}];
   S.stores=[{id:'s1',name:'Toko A',type:'Physical store',produk:''},{id:'s2',name:'Shopee',type:'Online store',sumber:'Toko A',produk:JSON.stringify(['pb'])}];save();tab='home';render()});
  await D.click('#cta');await D.waitForSelector('#sheet #slines');
  const top=await D.evaluate(()=>[document.querySelector('#sdt').getBoundingClientRect().top,document.querySelector('#sst').getBoundingClientRect().top]);
  ok(Math.abs(top[0]-top[1])<2,n+': Date and Store side by side');
  const opts=()=>D.$$eval('#slines .sline:nth-child(1) [data-s=p] option',o=>o.map(x=>x.value).filter(Boolean).join());
  ok(await opts()==='pc,pa,pb','Toko A (every product ticked): all products: '+await opts());
  const L='#slines .sline:nth-child(1) ';
  await D.selectOption(L+'[data-s=p]','pa');await D.fill(L+'[data-s=q]','2');await D.fill(L+'[data-s=u]','150000');
  ok(await D.$eval(L+'[data-s=a]',e=>e.value)==='300.000','price × qty fills the total amount');
  await D.fill(L+'[data-s=q]','3');ok(await D.$eval(L+'[data-s=a]',e=>e.value)==='450.000','qty changes: the total follows the price typed last');
  await D.fill(L+'[data-s=a]','600000');ok(await D.$eval(L+'[data-s=u]',e=>e.value)==='200.000','total ÷ qty fills the price');
  await D.fill(L+'[data-s=q]','4');ok(await D.$eval(L+'[data-s=u]',e=>e.value)==='150.000','qty changes: the price follows the total typed last');
  ok((await D.textContent('#stot')).includes('600.000'),'running total');
  await D.selectOption('#sst','Shopee');
  ok(await opts()==='pb'&&await D.$eval(L+'[data-s=p]',e=>e.value)==='','store changed to Shopee: only its ticked product, the old choice is cleared');
  ok(await D.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+': the form fits the screen');
  await D.screenshot({path:'sale-price-'+n+'.png'});
  await D.evaluate(()=>close());
  if(n==='laptop'){
   // supplier bills: last month 10 × 50.000 unpaid -> reminder on the 1st of this month; two months ago bill 0 -> none
   const r=await D.evaluate(()=>{const mon=k=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-k);return ymd(d).slice(0,7)};
    S.pos.stok=[{id:'i1',pid:'pa',dari:'Supplier',ke:'Toko A',qty:10,status:'ok',tanggal:mon(1)+'-05',produk:'Gamis Alpha'},
     {id:'i2',pid:'pb',dari:'Supplier',ke:'Toko A',qty:2,status:'ok',tanggal:mon(2)+'-05',produk:'Kulot Beta'},{id:'i3',pid:'pb',dari:'Toko A',ke:'Supplier',qty:2,status:'ok',tanggal:mon(2)+'-20',produk:'Kulot Beta'},
     {id:'i4',pid:'pc',dari:'Supplier',ke:'Toko A',qty:5,status:'ok',tanggal:mon(0)+'-02',produk:'Blus Gama'}];
    return {t:suppTasks().map(t=>[t.judul,t.tempo,t.div]),first:ymd(new Date(new Date().getFullYear(),new Date().getMonth(),1)),last:mon(1)}});
   ok(r.t.length===1&&r.t[0][0].includes('500.000')&&r.t[0][1]===r.first&&r.t[0][2]==='Production','one reminder: last month Rp 500.000, due the 1st of this month, Production (bill 0 and the running month: none): '+JSON.stringify(r.t));
   await D.evaluate(()=>{tab='task';rd='Production';render()});
   ok((await D.textContent('.bcol.show')).includes('Pay supplier'),'shown in Reminders › Production');
   await D.click('.bcol.show .row .grow');await D.waitForSelector('#sheet');
   ok(await D.evaluate(()=>tab==='prod'&&pt==='supp'&&document.querySelector('#bg').classList.contains('open')),'tap = the Supplier recap of that month opens');
   const n2=await D.evaluate(m=>{S.supp.push({id:'sup-'+m,bulan:m,total:500000,paidOn:today()});close();return suppTasks().length},r.last);
   ok(n2===0,'marked as paid: the reminder is gone');
   ok(await D.evaluate(()=>S.tasks.every(t=>!String(t.id).startsWith('sp-'))),'nothing stored in the reminder list (tab Tugas)');
  }
 }
 ok(errs.length===0,'no page errors '+errs.join(';'));await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
