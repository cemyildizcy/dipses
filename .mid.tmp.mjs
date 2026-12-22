import {chromium} from '@playwright/test';
const b=await chromium.launch();
for(const [name,cpu,mbps,rtt] of [['fast phone',4,20,60],['slow phone, slow 4G',6,1.6,150]]){
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}),p=await c.newPage(),s=await c.newCDPSession(p);let bytes=0;
 await s.send('Network.enable');s.on('Network.loadingFinished',e=>bytes+=e.encodedDataLength);
 await s.send('Emulation.setCPUThrottlingRate',{rate:cpu});await s.send('Network.emulateNetworkConditions',{offline:false,latency:rtt,downloadThroughput:mbps*125000,uploadThroughput:mbps*60000});
 await p.addInitScript(()=>{window.cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.cls+=e.value}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>{window.lcp=l.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true})});
 const t=Date.now();await p.goto('http://localhost:3210/');const live=p.waitForSelector('[data-kind=live],[data-kind=slow]',{timeout:60000}).then(()=>Date.now()-t);
 const done=p.waitForFunction(()=>/Model bu dakikalara|Model \d/.test(document.querySelector('[role=status]').textContent),{timeout:90000}).then(()=>Date.now()-t);
 console.log(name,'recording',await live,'model finished',await done,'KB',Math.round(bytes/1024),await p.evaluate(()=>({cls:+window.cls.toFixed(4),lcp:Math.round(window.lcp)})),await p.locator('[role=status]').getAttribute('data-kind'));await c.close()}
await b.close();
