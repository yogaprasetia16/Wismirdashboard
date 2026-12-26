// Operational › Stock › History: tap a manual move to edit it (product + quantity / counted stock); sales are not editable.
const {chromium}=require('playwright');const B='http://localhost:8765';let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const post=async b=>(await fetch(B+'/exec',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({pin:'9999'},b))})).json();
 const T=new Date(),ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=ymd(T);
 const mk=(id,dari,ke,qty,jenis,extra)=>Object.assign({id,tanggal:today,jam:'10:00',produk:'Gamis A',dari,ke,qty,oleh:'Tablet',catatan:'',status:'ok',jenis:jenis||'',ref:'',pid:'p1',t:String(Date.now())},extra||{});
 const br=await chromium.launch();const p=await br.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(B+'/dashboard.html');
 await p.evaluate(()=>{tab='set';render()});await p.fill('#cu',B+'/exec');await p.fill('#cp','9999');await p.evaluate(()=>saveCfg());await p.waitForTimeout(1500);
 await p.evaluate(()=>{S.products=[{id:'p1',nama:'Gamis A',sku:'GA',aktif:'Active'},{id:'p2',nama:'Gamis B',sku:'GB',aktif:'Active'}];S.stores=[{id:'s1',name:'Toko A',type:'Physical store'}];save(true)});await p.waitForTimeout(1500);
 const r=await post({action:'upsert',rows:{'POS Stok':[mk('m1','Supplier','Toko A',10),mk('s1x','Toko A','Sale',2,'sale',{id:'S-sh1-p1'}),mk('m2','Toko A','Gudang',3)]}});ok(r.ok,'seeded');
 await p.evaluate(async()=>{await pullSheets();tab='ops';ops='stock';stv='hist';HF.per='today';HF.type='all';render()});await p.waitForTimeout(500);
 const rows=await p.evaluate(()=>[...document.querySelectorAll('#hlist .row')].map(r=>({click:!!r.getAttribute('onclick'),t:r.textContent.slice(0,40)})));
 ok(rows.length===3,'3 rows '+rows.length);ok(rows.filter(r=>r.click).length===2,'sale row not editable, 2 manual rows editable');
 ok(await p.evaluate(()=>{const o=[...document.querySelectorAll('.hfil select')].map(s=>[...s.options].map(x=>x.value).join());return o[0]==='today,7d,month,pick,custom'&&o[2].startsWith('all,nosale')}),'Period = today/7d/month/pick/custom, Type has Without sales');
 ok(await p.evaluate(()=>{const f={per:'7d',type:'nosale'};return Object.keys(f).every(k=>HF[k]!==undefined)}),'filters exist');
 await p.evaluate(()=>{HF.type='nosale';updH()});const nos=await p.evaluate(()=>document.querySelectorAll('#hlist .row').length);ok(nos===2,'Without sales hides the sale row: '+nos);
 await p.evaluate(()=>{setHF('per','pick');HF.mon='2020-01';updH()});ok(await p.evaluate(()=>!document.querySelectorAll('#hlist .row').length),'Choose month: another month = nothing');
 await p.evaluate(()=>{setHF('per','today');HF.type='all';updH()});
 ok(await p.evaluate(()=>document.querySelectorAll('#hlist .dsep').length===1),'one day divider with the move count');
 await p.evaluate(()=>histEdit('m1'));await p.waitForTimeout(300);
 ok(await p.evaluate(()=>$('#heq').value)==='10','form shows the quantity');
 await p.fill('#heq','7');await p.selectOption('#hep','p2');await p.click('#hego');await p.waitForTimeout(2500);
 const d=await (await fetch(B+'/dump')).json();const st=d.o['POS Stok'].v.slice(1);const row=st.find(x=>String(x[0])==='m1');
 console.log(JSON.stringify(row));
 ok(row&&row.includes(7)&&row.includes('p2')&&row.includes('Gamis B'),'row m1 rewritten in place: qty 7, product B');
 ok(st.filter(x=>String(x[0])==='m1').length===1,'no duplicate row');
 ok(row.some(v=>/edited/.test(String(v))),'note has edited stamp');
 // opname
 await post({action:'upsert',rows:{'POS Stok':[mk('op1','Koreksi opname','Toko A',4,'',{catatan:'Opname: system 0, counted 4'})]}});
 await p.evaluate(async()=>{await pullSheets();render()});await p.waitForTimeout(500);
 await p.evaluate(()=>histEdit('op1'));await p.waitForTimeout(300);
 const hint=await p.evaluate(()=>$('#hehint').textContent);ok(/Difference/.test(hint),'opname shows system + difference: '+hint);
 await p.fill('#heq','-5');await p.click('#hego');await p.waitForTimeout(2500);
 const st2=(await (await fetch(B+'/dump')).json()).o['POS Stok'].v.slice(1);const o2=st2.find(x=>String(x[0])==='op1');
 ok(o2&&o2.includes('void'),'opname counted = system -> row voided');
 // closed month refused
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})().catch(e=>{console.log('ERR',e);process.exit(1)});
