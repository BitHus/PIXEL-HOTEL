import {chromium,ARGS,open,seed,enterRealm} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS); const s=await seed(b,W,H);
let a=await open(b,W,H,{seed:s}); let {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e&life=1&world=one&hour=12'); await page.waitForTimeout(6000);
await enterRealm(page); await page.waitForTimeout(1500);
await touch('touchStart',[{x:W/2,y:H/2,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]); await page.waitForTimeout(2500);
const R=page.evaluate.bind(page);
const feet=()=>R(()=>{const f=window.__ph3d.realm.e2e.feet;return [f.x,f.z]});
await page.waitForTimeout(6000); const map={};
await page.keyboard.down('s'); await page.waitForTimeout(1500); await page.keyboard.up('s'); for(const k of ['d','a','s','w']){const p=await feet(); await page.keyboard.down(k); await page.waitForTimeout(500); await page.keyboard.up(k); await page.waitForTimeout(300); const q=await feet(); map[k]=[Math.round((q[0]-p[0])*10)/10,Math.round((q[1]-p[1])*10)/10]; }
console.log('map',JSON.stringify(map));
// choose target: nearest find
const spots=await R(()=>window.__ph3d.realm.e2e.finds().spots);
console.log(JSON.stringify(spots));
const T=spots[0];
for(let i=0;i<120;i++){
  const [x,z]=await feet(); const dx=T.x+0.5-x, dz=T.z+0.5-z; if(Math.hypot(dx,dz)<5) break;
  // pick key whose map dir best aligns
  let best=null,bs=-9; for(const k in map){const m=map[k];const n=Math.hypot(...m)||1;const sc=(m[0]*dx+m[1]*dz)/n; if(sc>bs){bs=sc;best=k}}
  await page.keyboard.down(best); await page.waitForTimeout(400); await page.keyboard.up(best);
}
console.log('near',JSON.stringify(await feet()),'target',T.x,T.z);
await page.waitForTimeout(800); await shot('r5-near');
console.log('finds',JSON.stringify(await R(()=>{const f=window.__ph3d.realm.e2e.finds();return {...f,spots:undefined}})));
// screen position of the find: tap near
const sc=await R(t=>{const e=window.__ph3d.realm.e2e;return e.screenOf(t.x,t.y,t.z,[0,1,0],0.5)},T);
console.log('screen',JSON.stringify(sc));
const bef=await R(()=>JSON.stringify(window.__ph3d.realm.e2e.drops().length));
await touch('touchStart',[{x:sc.x,y:sc.y-20,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]);
for(let i=0;i<8;i++){await page.waitForTimeout(1500); await shot('r5-dig'+i); console.log('t',i,JSON.stringify(await feet()),'toast',await R(()=>[...document.querySelectorAll('[class*=toast]')].map(e=>e.innerText).join('|').slice(0,160)),'drops',await R(()=>window.__ph3d.realm.e2e.drops().length));}
console.log('finds after',JSON.stringify(await R(()=>{const f=window.__ph3d.realm.e2e.finds();return {...f,spots:f.spots}})));
console.log('quests where',await R(async()=>JSON.stringify((await window.__ph3d.api.getQuests?.())?.rows?.map(r=>r.where).filter(Boolean)).slice(0,300)));
console.log('log',log); await b.close();
