import {chromium,ARGS,open,seed,enterRealm} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS); const s=await seed(b,W,H);
let a=await open(b,W,H,{seed:s}); let {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e&life=1&world=one&hour=12'); await page.waitForTimeout(6000);
await page.evaluate(()=>localStorage.removeItem('pb_realm_arrival'));
await enterRealm(page); await page.waitForTimeout(1500);
console.log('glide start',await page.evaluate(()=>window.__ph3d.realm.e2e.arrival().gliding));
await touch('touchStart',[{x:W/2,y:H/2,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]); await page.waitForTimeout(500);
console.log('glide after tap',await page.evaluate(()=>window.__ph3d.realm.e2e.arrival().gliding));
await page.waitForTimeout(1500);
const R=page.evaluate.bind(page);
for(const h of [0,5.5,7,12,17.5,19,22]){
  await R(h=>window.__ph3d.realm.e2e.skyHour(h),h); await page.waitForTimeout(2500);
  const st=await R(()=>{const e=window.__ph3d.realm.e2e;return JSON.stringify({sky:e.sky(),life:e.life(),calls:window.__ph3d.realm.stats().calls,tris:window.__ph3d.realm.stats().triangles})});
  console.log('hour',h,st.slice(0,500)); await shot('r3-h'+String(h).replace('.','_'));
}
await R(()=>window.__ph3d.realm.e2e.skyHour(12));
for(const w of ['rain','drizzle','snow']){
  await R(w=>window.__ph3d.realm.e2e.skyWeather(w,1),w); await page.waitForTimeout(2500);
  console.log('weather',w,await R(()=>JSON.stringify({sky:window.__ph3d.realm.e2e.sky(),calls:window.__ph3d.realm.stats().calls,tris:window.__ph3d.realm.stats().triangles})).then(x=>x.slice(0,400))); await shot('r3-w-'+w);
}
await R(()=>window.__ph3d.realm.e2e.skyWeather(null)); await R(()=>window.__ph3d.realm.e2e.skyHour(12)); await page.waitForTimeout(1500);
const fr=await R(()=>new Promise(res=>{const t=[];let l=performance.now();let n=0;function f(now){t.push(now-l);l=now;if(++n<180)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);res({avg:t.reduce((a,b)=>a+b)/t.length,p95:t[Math.floor(t.length*.95)],max:t[t.length-1]});}}requestAnimationFrame(f);}));
console.log('frames',JSON.stringify(fr));
console.log('log',log); await b.close();
