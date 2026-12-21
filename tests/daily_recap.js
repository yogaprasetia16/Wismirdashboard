// Rekap penjualan harian ke Telegram (Code.gs rekapBuat / rekapKirim). Needs the fake server (node fake_sheets_server.js). Sample data is made up.
const B='http://localhost:8765',URL_=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=b=>fetch(URL_,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))}).then(r=>r.json());
const call=(fn,a)=>fetch(B+'/call?fn='+fn+(a?'&a='+a:'')).then(r=>r.text()).then(t=>t?JSON.parse(t):null);
const T='2026-12-21',Y='2026-12-20';
const rc=(id,d,toko,sh,total,items,o={})=>Object.assign({id,tanggal:d,jam:'12:00',toko,shiftId:sh,metode:'Tunai',total,dibayar:total,kembalian:0,rincian:'',status:'OK',items:JSON.stringify(items),pays:'[]',t:String(Date.parse(d+'T12:00:00+07:00'))},o);
const mv=(id,d,pid,nm,dari,ke,qty,o={})=>Object.assign({id,tanggal:d,jam:'10:00',produk:nm,dari,ke,qty,oleh:'x',catatan:'',status:'ok',jenis:'manual',ref:'',pid,t:String(Date.parse(d+'T10:00:00+07:00'))},o);
(async()=>{
 await post({data:{Stok:[{id:'pa',nama:'Gamis Bordir',aktif:'Active'},{id:'pb',nama:'Kulot Polos',aktif:'Active'}],
  Store:[{id:'s0',name:'Toko Sepi',type:'Physical store'},{id:'s1',name:'Toko A',type:'Physical store'},{id:'s2',name:'Toko B',type:'Physical store'},{id:'s3',name:'Gudang',type:'Warehouse'}],
  Staff:[{id:'k1',name:'Rina',aktif:'Active',toko:'Toko A'},{id:'k2',name:'Dewi',aktif:'Active',toko:'Toko B'},{id:'k3',name:'Lama',aktif:'Inactive',toko:'Toko B'}]}});
 await post({action:'upsert',rows:{
  'POS Kasir':[
   rc('r1',T,'Toko A','shA',2000000,[{pid:'pa',name:'Gamis Bordir',qty:4,price:500000}]),
   rc('r2',T,'Toko A','shA',2250000,[{pid:'pa',name:'Gamis Bordir',qty:2,price:500000},{pid:'pb',name:'Kulot Polos',qty:5,price:250000}]),
   rc('r3',T,'Toko B','shB',3100000,[{pid:'pb',name:'Kulot Polos',qty:1,price:3100000}]),
   rc('r4',T,'Toko B','shB',999000,[{pid:'pa',name:'Gamis Bordir',qty:9,price:111000}],{status:'VOID'}),
   rc('r5',Y,'Toko A','shA0',6000000,[{pid:'pa',name:'Gamis Bordir',qty:1,price:1}])],
  'POS Shift':[{id:'shA',tanggal:T,toko:'Toko A',tutup:'21:00'},{id:'shA0',tanggal:Y,toko:'Toko A',tutup:'21:00'}],
  'POS Absen':[{id:'a1',tanggal:T,jam:'09:00',toko:'Toko A',nama:'Rina',shiftId:'shA',staffId:'k1'},{id:'a2',tanggal:'-',jam:'09:00',toko:'Toko B',nama:'',shiftId:'shB',staffId:''}],
  'POS Stok':[mv('m1',T,'pa','Gamis Bordir','Supplier','Gudang',10),mv('m2',T,'pa','Gamis Bordir','Gudang','Toko A',4),mv('m3',T,'pb','Kulot Polos','Toko A','Gudang',2),
   mv('m4',T,'pa','Gamis Bordir','Toko A','Sale',6,{jenis:'sale'}),mv('m5',T,'pb','Kulot Polos','Supplier','Gudang',50,{status:'void'}),mv('m6',Y,'pb','Kulot Polos','Supplier','Gudang',7)]}});
 const t=await call('rekapBuat',T);console.log(t);
 ok(/Sales Recap · Senin 21 Des/.test(t),'header: weekday + date');
 ok(/Toko A:\n   1\. Omset : Rp 4\.250\.000 · 2 struk/.test(t),'Toko A omzet + struk');
 ok(/Toko B:\n   1\. Omset : Rp 3\.100\.000 · 1 struk/.test(t),'Toko B omzet, cancelled receipt left out');
 ok(/Total: Rp 7\.350\.000 · 3 struk/.test(t),'total');
 ok(/vs kemarin: \+23%/.test(t),'vs yesterday (7.35M vs 6M)');
 ok(/Terlaris:\n- Kulot Polos \(6\)\n- Gamis Bordir \(6\)/.test(t)||/Terlaris:\n- Gamis Bordir \(6\)\n- Kulot Polos \(6\)/.test(t),'best sellers, VOID and yesterday not counted');
 ok(/Toko A:[\s\S]*Stok :\n\s+- Gamis Bordir \(4\)\n\s+- Kulot Polos \(-2\)/.test(t),'Toko A stock net (sale move left out)');
 ok(/Gudang:\n\s+Stok :\n\s+- Gamis Bordir \(6\)\n\s+- Kulot Polos \(2\)/.test(t),'warehouse stock net, void + yesterday left out');
 ok(/Shift belum ditutup: Toko B\n/.test(t),'open shift = Toko B');
 ok(/Staff libur: Dewi \(Toko B\)$/.test(t),'absent staff, inactive left out, emptied attendance rows ignored');
 ok(!/Toko Sepi/.test(t),'a store with no sales and no stock moves is left out');
 await fetch(B+'/prop?k=TG_CHAT&v=1');await fetch(B+'/prop?k=TG_TOKEN&v=1:abc');await call('rekapKirim');
 const tg=await (await fetch(B+'/tg')).json();
 ok(tg.length>=1&&/Sales Recap/.test(tg[tg.length-1].p||''),'sent to Telegram');
 console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
