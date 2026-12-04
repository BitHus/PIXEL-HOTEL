import {chromium,ARGS,open,seed,enterRealm} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS); const s=await seed(b,W,H);
// arrival, skipped by tap
let a=await open(b,W,H,{seed:s}); let {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e&life=1&world=one&hour=12&stats'); await page.waitForTimeout(6000);
await page.evaluate(()=>localStorage.removeItem('pb_realm_arrival'));
await enterRealm(page);
for(const t of [400,900,1500,2000,2500]){await page.waitForTimeout(t); await shot('r1-arr-'+t); console.log('arr',JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e.arrival())));}
await touch('touchStart',[{x:W/2,y:H/2,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]); await page.waitForTimeout(600);
console.log('after tap',JSON.stringify(await page.evaluate(()=>window.__ph3d.realm.e2e.arrival())));
await shot('r1-after-tap');
console.log('ls',await page.evaluate(()=>localStorage.getItem('pb_realm_arrival')));
await page.waitForTimeout(3000); await shot('r1-arr-after');
console.log('log',log); await b.close();
