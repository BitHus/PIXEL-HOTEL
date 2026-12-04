import {chromium,ARGS,open,seed,enterRealm} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS); const s=await seed(b,W,H);
let a=await open(b,W,H,{seed:s}); let {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e&life=1&world=one&hour=12'); await page.waitForTimeout(6000);
await page.evaluate(()=>localStorage.removeItem('pb_realm_arrival'));
await enterRealm(page); await page.waitForTimeout(1500);
await touch('touchStart',[{x:W/2,y:H/2,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]); await page.waitForTimeout(2500);
const R=page.evaluate.bind(page);
for(const h of [0,5.5,7,12,17.5,19,22]){
  await R(h=>window.__ph3d.realm.e2e.skyHour(h),h); await page.waitForTimeout(2000);
  console.log('hour',h,await R(()=>{const e=window.__ph3d.realm.e2e;const l=e.life();const s=window.__ph3d.realm.stats();return `life b${l.butterflies} d${l.dragonflies} f${l.fireflies} shown${l.shown} lcalls${l.calls} | calls ${s.calls} tris ${s.triangles}`}));
}
await R(()=>window.__ph3d.realm.e2e.skyHour(12)); await page.waitForTimeout(1500);
const f=await R(()=>JSON.stringify(window.__ph3d.realm.e2e.finds()).slice(0,1200)); console.log('finds',f);
console.log('feet',await R(()=>JSON.stringify(window.__ph3d.realm.e2e.feet)));
for(const [n,hr] of [['rain',12],['snow',12]]){}
console.log('log',log); await b.close();
