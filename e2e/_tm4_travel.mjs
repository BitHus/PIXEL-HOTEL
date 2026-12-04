import {chromium,ARGS,open,newGame,overlaps} from './_tm4_lib.mjs';
const W=+process.argv[2],H=+process.argv[3],tag=process.argv[4]||'before',late=process.argv[5]==='late';
const b=await chromium.launch(ARGS); const a=await open(b,W,H); const {page,shot,tapB,log}=a;
await newGame(page);
if(late){ await page.evaluate(()=>{const s=window.__ph3d.api.state; s.player.level=12; s.player.gold=500; s.player.gems=5000; }); }
await tapB('^Worlds'); await page.waitForTimeout(1500);
await shot(`${tag}-${late?'late':'fresh'}-town`);
console.log('town ovl',JSON.stringify(await overlaps(page,'.town-map')));
await page.evaluate(()=>[...document.querySelectorAll('.tw-travel')].find(b=>b.getBoundingClientRect().width>0)?.click());
await page.waitForTimeout(1500);
await shot(`${tag}-${late?'late':'fresh'}-travel`);
console.log('travel ovl',JSON.stringify(await overlaps(page,'.travel-map')));
await page.evaluate(()=>{const b=document.querySelector('.travel-map .panel-body'); if(b) b.scrollTop=9999;});
await page.waitForTimeout(300);
await shot(`${tag}-${late?'late':'fresh'}-travel-list`);
console.log(log.slice(0,5).join('\n')); await b.close();
