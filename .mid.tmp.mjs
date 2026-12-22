import {chromium} from '@playwright/test';
const b=await chromium.launch();const p=await b.newPage();p.on('console',m=>console.log('C',m.text()));p.on('worker',w=>{console.log('W',w.url().slice(0,400));w.on('console',m=>console.log('WC',m.text()))});
await p.goto('http://localhost:3210/');await p.waitForTimeout(4000);const u=p.workers()[0].url();
console.log(await p.evaluate(u=>new Promise(r=>{const w=new Worker(u,{type:'module'});w.onerror=e=>r('onerror '+e.message);w.onmessage=e=>r('msg '+JSON.stringify(Object.keys(e.data))+(e.data.error||''));const n=3072;w.postMessage({id:1,rec:{n,z:new Float32Array(n),h1:new Float32Array(n),h2:new Float32Array(n),ok:new Uint8Array(n).fill(1)}});setTimeout(()=>r('nothing'),5000)}),u));await b.close();
