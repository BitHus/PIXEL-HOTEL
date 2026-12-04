import {chromium,ARGS,open,maker} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(8000);
const guide=()=>page.evaluate(()=>[...document.querySelectorAll('[class*=guide],[class*=firststeps]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.className+': '+e.innerText.replace(/\n/g,' ').slice(0,120)).slice(0,5));
console.log('g0',await guide());
await page.mouse; 
// tap walk
for(const [x,y] of [[0.5,0.55],[0.4,0.5],[0.6,0.6]]){await touch('touchStart',[{x:W*x,y:H*y,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]);await page.waitForTimeout(2500);}
await shot('b01-walked'); console.log('g1',await guide());
// hold walk
await touch('touchStart',[{x:W*0.3,y:H*0.45,id:1}]); await page.waitForTimeout(1500); await shot('b02-hold'); await touch('touchEnd',[]); await page.waitForTimeout(1000);
console.log('g2',await guide()); await shot('b03');
console.log('places',await page.evaluate(()=>{const p=window.__ph3d.places; return Object.keys(p).join(',')}));
console.log('log',log); await b.close();
