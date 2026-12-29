// Foto bukti input stok (owner 2026-12-29, Code.gs v36): the tablet sends the picture to Drive (mvFotoUp), another tablet reads it back
// (?mvfoto=), mvFotoBersih removes pictures older than 3 days. No picture data ever lands in the Sheet.
const B='http://localhost:8765',U=B+'/exec';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const post=async b=>(await (await fetch(U,{method:'POST',body:JSON.stringify(Object.assign({pin:'9999'},b))})).json());
const get=async q=>(await (await fetch(U+'?pin=9999&'+q)).json());
(async()=>{
 const data=Buffer.from('fakejpeg-bytes').toString('base64');
 let j=await post({action:'mvFotoUp',id:'M123abc',data});ok(j.ok,'mvFotoUp stores the picture');
 j=await post({action:'mvFotoUp',id:'M123abc',data});ok(j.ok,'sending again is harmless');
 j=await post({action:'mvFotoUp',id:'../x',data});ok(!j.ok,'bad id refused');
 j=await post({action:'mvFotoUp',id:'M9',data:''});ok(!j.ok,'empty picture refused');
 j=await get('mvfoto=M123abc');ok(j.ok&&Buffer.from(j.data,'base64').toString()==='fakejpeg-bytes','another tablet reads the same picture back');
 j=await get('mvfoto=Mnone');ok(!j.ok&&j.gone,'unknown id = gone');
 j=await (await fetch(U+'?pin=0000&mvfoto=M123abc')).json();ok(!j.ok&&!j.data,'wrong PIN gets no picture');
 j=await post({action:'mvFotoUp',id:'M123abc',data:Buffer.from('NEWPICTURE').toString('base64'),re:1});ok(j.ok,'Foto ulang (re:1) is accepted');
 j=await get('mvfoto=M123abc');ok(j.ok&&Buffer.from(j.data,'base64').toString()==='NEWPICTURE','Foto ulang replaces the old picture for everyone');
 const l0=await (await fetch(B+'/drive?op=list')).json();ok(l0.filter(f=>f.name==='M123abc.jpg'&&!f.trashed).length===1,'only one picture file stays (old one trashed)');
 j=await post({action:'mvFotoUp',id:'M123abc',data:Buffer.from('OTHER').toString('base64')});j=await get('mvfoto=M123abc');ok(Buffer.from(j.data,'base64').toString()==='NEWPICTURE','without re:1 an existing picture is not replaced');
 const n0=await (await fetch(B+'/call?fn=mvFotoBersih')).json();ok(n0===0,'new picture is kept by the cleanup: '+n0);
 const l=await (await fetch(B+'/drive?op=list')).json(),f=l.find(x=>x.name==='M123abc.jpg'&&!x.trashed);
 await fetch(B+'/drive?op=age&id='+f.id+'&at='+(Date.now()-4*86400000));
 const n1=await (await fetch(B+'/call?fn=mvFotoBersih')).json();ok(n1===1,'a picture older than 3 days is removed: '+n1);
 j=await get('mvfoto=M123abc');ok(!j.ok&&j.gone,'then the picture is gone for everyone');
 const dump=(await (await fetch(B+'/dump')).json()).o;ok(!JSON.stringify(dump).includes('fakejpeg')&&!JSON.stringify(dump).includes(data),'no picture data in the Sheet');
 console.log(fail?'FAILED':'ALL PASSED');process.exit(fail?1:0)})();
