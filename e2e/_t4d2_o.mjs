import {chromium,ARGS,open,maker} from './_t4d2_lib.mjs';
import fs from 'fs';
const b=await chromium.launch(ARGS);
const a=await open(b,412,915); const {page}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(6000);
console.log(await page.evaluate(()=>Object.keys(localStorage).join()));const raw=await page.evaluate(()=>{const k=Object.keys(localStorage).find(k=>/save/.test(k)&&!/backup/.test(k));return localStorage.getItem(k)}); fs.writeFileSync('_t4d2_seed.json',raw);
const j=JSON.parse(raw); console.log(JSON.stringify(j.state.bag),JSON.stringify(j.state.hotbar),JSON.stringify(j.state.rooms.find(r=>r.kind==='farm')).slice(0,600)); console.log(Object.keys(j.state.player).join());
await b.close();
