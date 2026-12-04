import { chromium } from 'playwright'; import {open,newGame,boosted} from './_t4dec_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
const seed=await boosted(b,W,H);
const {page,log,touch,shot}=await open(b,W,H,seed); await newGame(page);
console.log('level',await page.evaluate(()=>window.__ph3d.api.getPlayer().then(p=>p.level+' xp'+p.xp)));
await page.evaluate(()=>{void window.__ph3d.mine.askEnter();}); await page.waitForTimeout(1200); await shot('41-mine-ask');
const ent=page.getByRole('button',{name:/Enter|Go|Descend/}).first(); if(await ent.count()) await ent.tap(); await page.waitForTimeout(4000); await shot('42-mine');
console.log('mine active',await page.evaluate(()=>window.__ph3d.mine.active));
console.log(await page.evaluate(()=>window.__ph3d.api.getRun().then(r=>Object.keys(r.run).join(',')+' ROCKS '+JSON.stringify((r.run.rocks||r.run.ores||[]).slice(0,2)))));
console.log(JSON.stringify(await page.evaluate(()=>window.__ph3d.api.getRun().then(r=>r?{p:r.run.player,keys:Object.keys(r.run).join(',')}:null))).slice(0,300));
const T=async(x,y,hold)=>{await touch('touchStart',[{x,y,id:5}]);await page.waitForTimeout(hold||60);await touch('touchEnd',[]);await page.waitForTimeout(250);};
const bag=()=>page.evaluate(()=>window.__ph3d.api.getRun().then(r=>r.run.bag.length+'|'+JSON.stringify(r.run.dig||'').slice(0,80)));
const tx0=()=>page.evaluate(()=>[...document.querySelectorAll('div,span')].filter(e=>e.children.length===0&&/Too far/i.test(e.textContent)).map(e=>e.textContent).join());


const nodes=await page.evaluate(()=>window.__ph3d.api.getRun().then(r=>{const d=r.run.dig,c=r.run.map.cols,p=r.run.player;const V=window.__ph3d.rig.camera.position.constructor;const out=[];const kinds=new Set(d.kinds);d.kinds.forEach((k,i)=>{if(k==='bedrock'||k==='floor'||k==='open'||k===null||k==='air'||k==='ladder_floor')return;const cx=i%c,cy=Math.floor(i/c);const dist=Math.hypot((cx+.5)*32-p.x,(cy+.5)*32-p.y);if(dist<200){const sc=window.__ph3d.rig.toScreen(new V(cx+.5,0.3,cy+.5));out.push({k,i,dist:Math.round(dist),x:Math.round(sc.x),y:Math.round(sc.y)})}});return {kinds:[...kinds].join(','),out:out.sort((a,b)=>a.dist-b.dist).slice(0,8)}}));console.log(JSON.stringify(nodes));
globalThis.NODES=nodes.out;

for(const n of NODES.slice(0,4)){await T(n.x,n.y,700);console.log('tap',JSON.stringify(n),'toofar?',await tx0(),'bag',await bag());await shot('48-node-'+n.dist);}
console.log('LOG',JSON.stringify(log)); await b.close();
