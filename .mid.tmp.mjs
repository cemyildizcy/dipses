import {chromium} from '@playwright/test';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});await p.goto('http://localhost:3210/');
await p.waitForSelector('[data-kind=live]');await p.waitForTimeout(1500);await p.screenshot({path:'data/look/mid.png'});await b.close();
