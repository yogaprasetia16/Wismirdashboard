// Printer list did not show on a new tablet (owner 2026-12-22): Chrome with Web Serial lists only printers already paired in Android;
// the POS now can switch to Bluetooth LE ("Cara sambung") and explains "no printer / Bluetooth off / permission" instead of staying silent.
const {chromium,devices}=require('playwright');
const SAMPLE=require('./pos-sample')();
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=6000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true}catch(e){}await sleep(150)}return false}
const INIT=st=>{
 try{if(!localStorage.getItem('wismir_pos_v1'))localStorage.setItem('wismir_pos_v1',JSON.stringify(st))}catch(e){}
 window.__log=[];window.__bleErr=null;
 const ch={properties:{writeWithoutResponse:true},writeValueWithoutResponse:async b=>{}};
 const dev=new EventTarget();dev.id='dev1';dev.name='BT-P3200';
 dev.gatt={connected:false,connect:async()=>{dev.gatt.connected=true;return dev.gatt},disconnect(){dev.gatt.connected=false},
  getPrimaryService:async u=>{if(u==='000018f0-0000-1000-8000-00805f9b34fb')return{getCharacteristics:async()=>[ch]};throw new Error('NotFound')}};
 Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async o=>{window.__log.push('ble');if(window.__bleErr)throw Object.assign(new Error(window.__bleErr[1]),{name:window.__bleErr[0]});return dev}},configurable:true});
 Object.defineProperty(navigator,'serial',{value:{getPorts:async()=>[],requestPort:async()=>{window.__log.push('serial');throw Object.assign(new Error('No port selected by the user.'),{name:'NotFoundError'})}},configurable:true});
};
const toast=p=>p.evaluate(()=>document.querySelector('#toast').textContent);
(async()=>{
 const br=await chromium.launch();const errs=[];
 const ctx=await br.newContext({...devices['Galaxy Tab S4 landscape']});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(INIT,SAMPLE);
 await p.goto('http://localhost:8765/pos.html');await sleep(300);
 await p.tap('#ownBtn');await p.fill('#gpin','1234');await p.click('[data-a=gateOk]');
 await p.click('[data-a=prMode][data-v=bt]');
 ok(await p.evaluate(()=>!!document.querySelector('[data-a=prWay]')),'Chrome with Web Serial + LE: "Cara sambung" choice is shown');
 await p.click('[data-a=prConnect]');await sleep(300);
 ok((await p.evaluate(()=>window.__log.join()))==='serial','automatic = classic Bluetooth list (serial)');
 ok(/Printer tidak ditemukan/.test(await toast(p)),'empty list: the cashier is told what to do instead of nothing: '+(await toast(p)).slice(0,50));
 await p.click('[data-a=prWay][data-v=ble]');
 await p.click('[data-a=prConnect]');await sleep(300);
 ok((await p.evaluate(()=>window.__log.join()))==='serial,ble','Bluetooth LE chosen: the LE list opens');
 ok(await until(async()=>await p.evaluate(()=>{const b=document.querySelector('#prChip');return b&&b.classList.contains('on')})),'… and the printer connects');
 await p.evaluate(()=>{window.__bleErr=['NotFoundError','Bluetooth adapter not available.']});
 await p.click('[data-a=prConnect]');await sleep(300);
 ok(/Bluetooth tablet ini mati/.test(await toast(p)),'Bluetooth off: clear message');
 await p.evaluate(()=>{window.__bleErr=['NotAllowedError','Bluetooth permission has been blocked.']});
 await p.click('[data-a=prConnect]');await sleep(300);
 ok(/tidak diizinkan memakai Bluetooth/.test(await toast(p)),'permission blocked: clear message');
 await p.evaluate(()=>{document.querySelector('#toast').textContent='';window.__bleErr=['NotFoundError','User cancelled the requestDevice() chooser.']});
 await p.click('[data-a=prConnect]');await sleep(300);
 ok((await toast(p))==='','user cancels the list: no error message');
 await ctx.close();
 // ---- Web Serial only (classic Bluetooth): the link drops, the old port keeps its streams; reconnecting must close it first ----
 const c2=await br.newContext({...devices['Galaxy Tab S4 landscape']});const q=await c2.newPage();q.on('pageerror',e=>errs.push(e.message));
 await c2.addInitScript(st=>{
  try{if(!localStorage.getItem('wismir_pos_v1'))localStorage.setItem('wismir_pos_v1',JSON.stringify(st))}catch(e){}
  window.__ser={opens:0,closes:0,printerOn:true,writes:0};
  const port=new EventTarget();port.readable=null;port.writable=null;
  port.open=async()=>{window.__ser.opens++;if(port.readable)throw Object.assign(new Error('Failed to open serial port.'),{name:'InvalidStateError'});if(!window.__ser.printerOn)throw Object.assign(new Error('Failed to open serial port.'),{name:'NetworkError'});port.readable={};port.writable={getWriter:()=>({write:async()=>{window.__ser.writes++},releaseLock(){}})}};
  port.close=async()=>{window.__ser.closes++;port.readable=null;port.writable=null};
  window.__port=port;let known=false;
  Object.defineProperty(navigator,'bluetooth',{value:undefined,configurable:true});
  Object.defineProperty(navigator,'serial',{value:Object.assign(new EventTarget(),{getPorts:async()=>known?[port]:[],requestPort:async()=>{known=true;return port}}),configurable:true});
  window.__prRetryMs=400;
 },SAMPLE);
 await q.goto('http://localhost:8765/pos.html');await sleep(300);
 await q.tap('#ownBtn');await q.fill('#gpin','1234');await q.click('[data-a=gateOk]');
 await q.click('[data-a=prMode][data-v=bt]');await q.click('[data-a=prConnect]');
 const chip2=()=>q.evaluate(()=>{const b=document.querySelector('#prChip');return b&&b.classList.contains('on')});
 ok(await until(chip2),'serial: connected');
 // link drops: the writable side is gone but the port still holds its readable stream
 await q.evaluate(()=>{window.__port.writable=null;window.__ser.opens=0;navigator.serial.dispatchEvent(new Event('disconnect'))});
 ok(await until(async()=>!(await chip2()),3000),'serial: link dropped, button not green');
 ok(await until(chip2,8000),'serial: reconnected by itself (old port closed first, no "Failed to open serial port")');
 ok((await q.evaluate(()=>window.__ser.closes))>=1,'… the old port was closed before opening again');
 await q.evaluate(()=>{window.__ser.printerOn=false;window.__port.readable=null;window.__port.writable=null;navigator.serial.dispatchEvent(new Event('disconnect'))});
 await q.click('[data-a=prTest]');await sleep(5500);
 ok(/Tidak bisa membuka printer lewat Bluetooth klasik/.test(await toast(q)),'serial printer off: friendly message instead of "Failed to open serial port": '+(await toast(q)).slice(0,50));
 ok(errs.length===0,'no page errors '+errs.join(';'));
 await br.close();console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error('ERROR',e.message);process.exit(1)});
